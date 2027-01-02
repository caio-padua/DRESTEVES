// Pintura por IA levada à arcada 3D fora do odontograma: cada pixel pintado vota no triângulo do STL que a mesma câmera viu ali.
import { fitBox, PAINT_SIZE } from "./paint-frame";
import { GINGIVA } from "./scan-marking";
import { classifyPixel, shadeSaturation, TISSUE, votesToMarks } from "./tissue-projection";
import type { ViewCamera } from "./tissue-projection";

export type PaintJaw = "upper" | "lower";
/** One scanned arch in original STL coordinates with the engine's tooth per triangle (0 = gum). */
export type PaintInput = { positions: Float32Array; auto: Uint8Array };
/** One saved painted view: RGBA at the AI frame size and the camera it was captured with. */
export type PaintView = { pixels: Uint8ClampedArray; camera: ViewCamera };
export type JawPaint = { marks: Uint8Array; faces: number; voted: number; unvoted: number; gum: number; tooth: number; cervical: number };
export type ToothDoubt = { tooth: number; paintOnlyMm2: number; geometryOnlyMm2: number };
export type PaintDoubt = { uncertain: Uint8Array; faces: number; areaMm2: number; teeth: Array<ToothDoubt> };

const LOWER_BIT = 1 << 23;
/** Uncertain surface a tooth needs before it counts as a disagreement at its cervical line. */
export const DOUBT_MIN_MM2 = 0.5;

// One triangle in picture coordinates: every pixel centre inside it keeps the id when it is the nearest surface so far.
function drawFace(s: Float64Array, id: number, ids: Uint32Array, depth: Float32Array, width: number, height: number): void {
  const x0 = s[0] ?? 0; const y0 = s[1] ?? 0; const z0 = s[2] ?? 0; const x1 = s[3] ?? 0; const y1 = s[4] ?? 0; const z1 = s[5] ?? 0; const x2 = s[6] ?? 0; const y2 = s[7] ?? 0; const z2 = s[8] ?? 0;
  const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (Math.abs(area) < 1e-12) { return; }
  const left = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const right = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
  const top = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));
  for (let py = top; py <= bottom; py += 1) {
    for (let px = left; px <= right; px += 1) {
      const cx = px + 0.5; const cy = py + 0.5;
      const a = ((x1 - cx) * (y2 - cy) - (x2 - cx) * (y1 - cy)) / area;
      const b = ((x2 - cx) * (y0 - cy) - (x0 - cx) * (y2 - cy)) / area;
      const z = a * z0 + b * z1 + (1 - a - b) * z2;
      const q = py * width + px;
      if (a >= 0 && b >= 0 && a + b <= 1 && z >= -1 && z <= 1 && z < (depth[q] ?? Infinity)) { depth[q] = z; ids[q] = id; }
    }
  }
}

/**
 * Draws which triangle each pixel sees, as the saved camera saw it: nearest surface wins, both arches in one picture.
 * @param jaws Arches to draw, each with its own model-view-projection matrix and id offset.
 * @param width Picture width.
 * @param height Picture height.
 * @returns One id per pixel, rows from the top; offset + triangle + 1, zero where nothing was seen.
 */
export function rasterFaceIds(jaws: ReadonlyArray<{ positions: Float32Array; mvp: ArrayLike<number>; offset: number }>, width: number, height: number): Uint32Array {
  const ids = new Uint32Array(width * height);
  const depth = new Float32Array(width * height).fill(Infinity);
  const s = new Float64Array(9);
  for (const jaw of jaws) {
    const m = jaw.mvp;
    const p = jaw.positions;
    for (let face = 0; face * 9 < p.length; face += 1) {
      let behind = false;
      for (let k = 0; k < 3; k += 1) {
        const x = p[face * 9 + k * 3] ?? 0; const y = p[face * 9 + k * 3 + 1] ?? 0; const z = p[face * 9 + k * 3 + 2] ?? 0;
        const w = (m[3] ?? 0) * x + (m[7] ?? 0) * y + (m[11] ?? 0) * z + (m[15] ?? 0);
        if (w <= 1e-9) { behind = true; break; }
        s[k * 3] = ((((m[0] ?? 0) * x + (m[4] ?? 0) * y + (m[8] ?? 0) * z + (m[12] ?? 0)) / w) * 0.5 + 0.5) * width;
        s[k * 3 + 1] = (0.5 - (((m[1] ?? 0) * x + (m[5] ?? 0) * y + (m[9] ?? 0) * z + (m[13] ?? 0)) / w) * 0.5) * height;
        s[k * 3 + 2] = ((m[2] ?? 0) * x + (m[6] ?? 0) * y + (m[10] ?? 0) * z + (m[14] ?? 0)) / w;
      }
      if (!behind) { drawFace(s, jaw.offset + face + 1, ids, depth, width, height); }
    }
  }
  return ids;
}

function centroids(positions: Float32Array): Float32Array {
  const out = new Float32Array(positions.length / 3);
  for (let f = 0; f * 9 < positions.length; f += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      out[f * 3 + axis] = ((positions[f * 9 + axis] ?? 0) + (positions[f * 9 + 3 + axis] ?? 0) + (positions[f * 9 + 6 + axis] ?? 0)) / 3;
    }
  }
  return out;
}

/**
 * Takes the saved painted views back to the triangles: the same vote and majority rules the odontogram uses.
 * @param jaws Scanned arches with the engine's tooth per triangle.
 * @param views Saved painted views with their cameras.
 * @param toothColor Enamel shade of the painted set, #rrggbb.
 * @returns Per arch, the tissue marks in original triangle order and how many triangles received a vote.
 */
export function projectPaint(jaws: Readonly<Partial<Record<PaintJaw, PaintInput>>>, views: ReadonlyArray<PaintView>, toothColor: string): Partial<Record<PaintJaw, JawPaint>> {
  const names: ReadonlyArray<PaintJaw> = ["upper", "lower"];
  const votes: Partial<Record<PaintJaw, Uint16Array>> = {};
  for (const name of names) {
    const jaw = jaws[name];
    if (jaw !== undefined) { votes[name] = new Uint16Array(jaw.auto.length * 3); }
  }
  const enamelSat = shadeSaturation(toothColor);
  for (const view of views) {
    const box = fitBox(view.camera.width, view.camera.height);
    const drawn = names.flatMap((name) => {
      const jaw = jaws[name];
      const mvp = view.camera[name];
      return jaw === undefined || mvp === undefined ? [] : [{ positions: jaw.positions, mvp, offset: name === "lower" ? LOWER_BIT : 0 }];
    });
    if (drawn.length === 0) { continue; }
    const ids = rasterFaceIds(drawn, box.width, box.height);
    for (let q = 0; q < ids.length; q += 1) {
      const id = ids[q] ?? 0;
      if (id === 0) { continue; }
      const src = ((box.y + Math.floor(q / box.width)) * PAINT_SIZE.width + box.x + (q % box.width)) * 4;
      const tissue = classifyPixel(view.pixels[src] ?? 0, view.pixels[src + 1] ?? 0, view.pixels[src + 2] ?? 0, enamelSat);
      if (tissue === TISSUE.none) { continue; }
      const counter = votes[(id & LOWER_BIT) === 0 ? "upper" : "lower"];
      const slot = ((id & (LOWER_BIT - 1)) - 1) * 3 + tissue - 1;
      if (counter !== undefined && slot < counter.length && (counter[slot] ?? 0) < 65_535) { counter[slot] = (counter[slot] ?? 0) + 1; }
    }
  }
  const out: Partial<Record<PaintJaw, JawPaint>> = {};
  for (const name of names) {
    const jaw = jaws[name];
    const counter = votes[name];
    if (jaw === undefined || counter === undefined) { continue; }
    let voted = 0;
    for (let f = 0; f < jaw.auto.length; f += 1) {
      if ((counter[f * 3] ?? 0) + (counter[f * 3 + 1] ?? 0) + (counter[f * 3 + 2] ?? 0) > 0) { voted += 1; }
    }
    const result = votesToMarks(counter, jaw.auto, centroids(jaw.positions));
    out[name] = { marks: result.marks, faces: jaw.auto.length, voted, unvoted: jaw.auto.length - voted, gum: result.gum, tooth: result.tooth, cervical: result.cervical };
  }
  return out;
}

function faceArea(p: Float32Array, o: number): number {
  const ux = (p[o + 3] ?? 0) - (p[o] ?? 0); const uy = (p[o + 4] ?? 0) - (p[o + 1] ?? 0); const uz = (p[o + 5] ?? 0) - (p[o + 2] ?? 0);
  const vx = (p[o + 6] ?? 0) - (p[o] ?? 0); const vy = (p[o + 7] ?? 0) - (p[o + 1] ?? 0); const vz = (p[o + 8] ?? 0) - (p[o + 2] ?? 0);
  return 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

/**
 * Where the painting and the geometry disagree about gum against tooth: the band shown as INCERTO.
 * @param positions Nine numbers per original triangle.
 * @param auto Engine's tooth per triangle (0 = gum).
 * @param marks Painted tissue per triangle (0 = no clear vote).
 * @returns Uncertain triangles, their area and, per tooth, the surface only the painting or only the geometry calls tooth.
 */
export function paintDoubt(positions: Float32Array, auto: Uint8Array, marks: Uint8Array): PaintDoubt {
  const uncertain = new Uint8Array(auto.length);
  const rows = new Map<number, ToothDoubt>();
  const row = (tooth: number): ToothDoubt => {
    const found = rows.get(tooth);
    if (found !== undefined) { return found; }
    const created: ToothDoubt = { tooth, paintOnlyMm2: 0, geometryOnlyMm2: 0 };
    rows.set(tooth, created);
    return created;
  };
  let faces = 0;
  let areaMm2 = 0;
  for (let f = 0; f < auto.length; f += 1) {
    const mark = marks[f] ?? 0;
    const engine = auto[f] ?? 0;
    if (mark === 0) { continue; }
    const painted = mark === GINGIVA ? 0 : mark > 100 ? mark - 100 : mark;
    if ((painted === 0) === (engine === 0)) { continue; }
    const area = faceArea(positions, f * 9);
    uncertain[f] = 1;
    faces += 1;
    areaMm2 += area;
    if (painted === 0) { row(engine).geometryOnlyMm2 += area; } else { row(painted).paintOnlyMm2 += area; }
  }
  return { uncertain, faces, areaMm2, teeth: [...rows.values()].toSorted((a, b) => a.tooth - b.tooth) };
}

/**
 * Teeth whose uncertain band is large enough to count as a disagreement at the cervical line.
 * @param doubt Result of paintDoubt.
 * @returns FDI numbers.
 */
export function doubtfulTeeth(doubt: PaintDoubt): Array<number> {
  return doubt.teeth.flatMap((t) => (t.paintOnlyMm2 + t.geometryOnlyMm2 >= DOUBT_MIN_MM2 ? [t.tooth] : []));
}

// The tissue two corners agree on; otherwise the first corner that has one.
function agreed(a: number, b: number, c: number): number {
  if (a > 0 && (a === b || a === c)) { return a; }
  if (b > 0 && b === c) { return b; }
  return [a, b, c].find((mark) => mark > 0) ?? 0;
}

/**
 * Gives a triangle that no painted pixel reached the tissue of the painted triangles touching it, a few rings deep.
 * Small triangles between pixels inherit the painting around them; whole unseen regions stay without a vote.
 * @param positions Nine numbers per triangle.
 * @param marks Painted tissue per triangle (0 = no vote); changed in place.
 * @param rings How many triangles deep the painting spreads.
 * @returns How many triangles were filled.
 */
export function fillUnvoted(positions: Float32Array, marks: Uint8Array, rings = 2): number {
  const corner = new Uint32Array(marks.length * 3);
  const known = new Map<string, number>();
  for (let v = 0; v < corner.length; v += 1) {
    const key = `${String(positions[v * 3] ?? 0)},${String(positions[v * 3 + 1] ?? 0)},${String(positions[v * 3 + 2] ?? 0)}`;
    const id = known.get(key) ?? known.size;
    if (id === known.size) { known.set(key, id); }
    corner[v] = id;
  }
  let filled = 0;
  for (let ring = 0; ring < rings; ring += 1) {
    const atVertex = new Uint8Array(known.size);
    for (let f = 0; f < marks.length; f += 1) {
      const mark = marks[f] ?? 0;
      if (mark === 0) { continue; }
      for (let k = 0; k < 3; k += 1) {
        const v = corner[f * 3 + k] ?? 0;
        // Gingiva yields to hard tissue at a shared corner, so a crown is never eaten from its edge.
        if ((atVertex[v] ?? 0) <= GINGIVA) { atVertex[v] = mark; }
      }
    }
    let changed = 0;
    for (let f = 0; f < marks.length; f += 1) {
      if ((marks[f] ?? 0) !== 0) { continue; }
      const a = atVertex[corner[f * 3] ?? 0] ?? 0; const b = atVertex[corner[f * 3 + 1] ?? 0] ?? 0; const c = atVertex[corner[f * 3 + 2] ?? 0] ?? 0;
      const pick = agreed(a, b, c);
      if (pick !== 0) { marks[f] = pick; changed += 1; }
    }
    filled += changed;
    if (changed === 0) { break; }
  }
  return filled;
}

/** A saved painted set as its storage folder names it. */
export type PaintSet = { gum: string; tooth: string; gumColor: string; toothColor: string; missing: string };

// Corner ids shared by coincident vertices, and for every triangle its three neighbours across an edge (-1 at an open border).
function neighbours(positions: Float32Array, faces: number): Int32Array {
  const corner = new Uint32Array(faces * 3);
  const known = new Map<string, number>();
  for (let v = 0; v < corner.length; v += 1) {
    const key = `${String(positions[v * 3] ?? 0)},${String(positions[v * 3 + 1] ?? 0)},${String(positions[v * 3 + 2] ?? 0)}`;
    const id = known.get(key) ?? known.size;
    if (id === known.size) { known.set(key, id); }
    corner[v] = id;
  }
  const across = new Int32Array(faces * 3).fill(-1);
  const open = new Map<number, number>();
  const size = known.size;
  for (let f = 0; f < faces; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      const a = corner[f * 3 + k] ?? 0; const b = corner[f * 3 + ((k + 1) % 3)] ?? 0;
      const key = a < b ? a * size + b : b * size + a;
      const other = open.get(key);
      if (other === undefined) { open.set(key, f * 3 + k); continue; }
      across[f * 3 + k] = Math.floor(other / 3);
      across[other] = f;
      open.delete(key);
    }
  }
  return across;
}

const tissueOf = (mark: number): number => (mark === 0 ? 0 : mark === GINGIVA ? 1 : 2);

/**
 * Settles islands after the painting refined the engine's crowns: tooth that touches no engine crown goes back to gum, and a small patch of gum closed inside a crown becomes tooth.
 * @param positions Nine numbers per triangle.
 * @param marks Tissue per triangle, GINGIVA or a tooth; changed in place.
 * @param crown Per triangle, 1 where the engine itself says crown.
 * @param holeMm2 Largest patch of gum closed inside tooth that becomes tooth.
 * @returns How many triangles changed tissue.
 */
export function settleIslands(positions: Float32Array, marks: Uint8Array, crown: Uint8Array, holeMm2: number): number {
  const faces = marks.length;
  const across = neighbours(positions, faces);
  const seen = new Uint8Array(faces);
  let changed = 0;
  for (let start = 0; start < faces; start += 1) {
    if (seen[start] === 1) { continue; }
    const gum = (marks[start] ?? 0) === GINGIVA;
    const patch = [start];
    seen[start] = 1;
    let area = 0;
    let anchored = false;
    let open = false;
    for (let at = 0; at < patch.length; at += 1) {
      const f = patch[at] ?? 0;
      area += faceArea(positions, f * 9);
      if (crown[f] === 1) { anchored = true; }
      for (let k = 0; k < 3; k += 1) {
        const n = across[f * 3 + k] ?? -1;
        if (n < 0) { open = true; continue; }
        if (((marks[n] ?? 0) === GINGIVA) === gum && seen[n] === 0) { seen[n] = 1; patch.push(n); }
      }
    }
    if (gum ? area < holeMm2 && !open : !anchored) {
      for (const f of patch) { marks[f] = gum ? 11 : GINGIVA; }
      changed += patch.length;
    }
  }
  return changed;
}

const code = (x: number, y: number, z: number): string => `${String(x)},${String(y)},${String(z)}`;

/**
 * Keeps the exposed cervical only where it is one: beside the gum and among other cervical triangles. A loose cervical triangle in the middle of a crown is enamel in shadow.
 * @param positions Nine numbers per triangle.
 * @param marks Painted tissue per triangle; changed in place.
 * @param reach How far, in millimetres, a cervical triangle looks for gum and for its neighbours.
 * @returns How many cervical triangles went back to enamel.
 */
export function settleCervical(positions: Float32Array, marks: Uint8Array, reach: number): number {
  const centre = centroids(positions);
  const cell = (f: number): [number, number, number] => [Math.floor((centre[f * 3] ?? 0) / reach), Math.floor((centre[f * 3 + 1] ?? 0) / reach), Math.floor((centre[f * 3 + 2] ?? 0) / reach)];
  const grid = new Map<string, Array<number>>();
  for (let f = 0; f < marks.length; f += 1) {
    if ((marks[f] ?? 0) === 0) { continue; }
    const [x, y, z] = cell(f);
    const list = grid.get(code(x, y, z)) ?? [];
    list.push(f);
    grid.set(code(x, y, z), list);
  }
  const around = [-1, 0, 1].flatMap((dx): Array<[number, number, number]> => [-1, 0, 1].flatMap((dy): Array<[number, number, number]> => [-1, 0, 1].map((dz): [number, number, number] => [dx, dy, dz])));
  const apart = (a: number, b: number): number => Math.hypot((centre[a * 3] ?? 0) - (centre[b * 3] ?? 0), (centre[a * 3 + 1] ?? 0) - (centre[b * 3 + 1] ?? 0), (centre[a * 3 + 2] ?? 0) - (centre[b * 3 + 2] ?? 0));
  const back: Array<number> = [];
  for (let f = 0; f < marks.length; f += 1) {
    if ((marks[f] ?? 0) <= 100) { continue; }
    const [x, y, z] = cell(f);
    const near = around.flatMap(([dx, dy, dz]): Array<number> => (grid.get(code(x + dx, y + dy, z + dz)) ?? []).filter((n): boolean => apart(n, f) <= reach));
    const gum = near.filter((n): boolean => (marks[n] ?? 0) === GINGIVA).length;
    const cervical = near.filter((n): boolean => (marks[n] ?? 0) > 100).length;
    if (gum === 0 || cervical < near.length - gum - cervical) { back.push(f); }
  }
  for (const f of back) { marks[f] = (marks[f] ?? 0) - 100; }
  return back.length;
}

/** Smallest patch of gum inside tooth, or of tooth inside gum, that the painting is trusted on; smaller ones are paint speckle. */
export const SPECKLE_MM2 = 1.5;

/**
 * Refines the painted border without moving it: a patch of one tissue smaller than SPECKLE_MM2 and enclosed by the other tissue takes the tissue around it.
 * The painting still decides which side is gum and which is tooth; only paint speckle is removed, so the border becomes one line instead of hundreds of islands.
 * @param positions Nine numbers per triangle.
 * @param marks Painted tissue per triangle; changed in place.
 * @returns How many triangles changed tissue.
 */
export function cleanSpeckle(positions: Float32Array, marks: Uint8Array): number {
  const faces = marks.length;
  const across = neighbours(positions, faces);
  const seen = new Uint8Array(faces);
  let changed = 0;
  for (let start = 0; start < faces; start += 1) {
    const tissue = tissueOf(marks[start] ?? 0);
    if (seen[start] === 1 || tissue === 0) { continue; }
    const patch = [start];
    seen[start] = 1;
    let area = 0;
    let border: number | null = null;
    let mixed = false;
    for (let at = 0; at < patch.length; at += 1) {
      const f = patch[at] ?? 0;
      area += faceArea(positions, f * 9);
      for (let k = 0; k < 3; k += 1) {
        const n = across[f * 3 + k] ?? -1;
        const mark = n < 0 ? -1 : marks[n] ?? 0;
        const same = mark >= 0 && tissueOf(mark) === tissue;
        if (same && seen[n] === 0) { seen[n] = 1; patch.push(n); }
        if (mark === 0) { mixed = true; }
        if (mark > 0 && !same) { border ??= mark; }
      }
    }
    if (area < SPECKLE_MM2 && !mixed && border !== null) {
      for (const f of patch) { marks[f] = border; }
      changed += patch.length;
    }
  }
  return changed;
}
