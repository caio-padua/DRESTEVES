// Lente assentada no dente escaneado, com espaço para o cimento.
// A ideia vem da versão R8 do Claude 3D Build (descer uma esfera do tamanho da folga pelo eixo de entrada); aqui ela foi reescrita sobre a separação do nosso motor.
// 1) toma como eixo de entrada a direção média para onde a face de fora do dente olha, limitada a 20 graus; 2) olha o dente por esse eixo e marca, numa grade, o que é face do próprio dente;
// 3) desce uma esfera do tamanho da folga até encostar: onde ela para é a face interna; 4) a face externa é a mesma descida com a esfera maior, pela espessura da receita.
// As duas faces são alturas sobre a mesma grade, então não se cruzam nem prendem ao entrar. Onde o escaneamento tem um furo, uma esfera maior faz a ponte e o ponto é contado.
// Folga, faixa da borda, recuos e receita são parâmetros do laboratório e do dentista. Nada aqui é tolerância clínica.
import { firstHit, nearest, surfaceTree } from "./mesh-query";
import type { SurfaceTree } from "./mesh-query";
import type { SolidMesh, ToothFrame } from "./tooth-reconstruction";

type Point = [number, number, number];

/** Thickness asked by the dentist at the cervical edge, the middle and the incisal edge, in millimetres. */
export type LensRecipe = { cervicalMm: number; middleMm: number; incisalMm: number };
/** Cement space in the core, cement space at the edge and width of the band where one turns into the other. */
export type SeatProfile = { cementMm: number; edgeCementMm: number; edgeBandMm: number };
/** Grid step, setbacks from gum and neighbour, how far the face may turn from the axis, how far the axis may tilt, and how much of that tilt is used (0 keeps the arch radius, 1 follows the face). */
export type SeatOptions = { stepMm: number; gumSetbackMm: number; neighbourSetbackMm: number; facingMin: number; tiltMaxDeg: number; tiltShare: number };
/** Surfaces around one tooth: the tooth alone, the tooth with a rim of what touches it, and everything near with its tooth number per face. */
export type ToothSurfaces = { tooth: SurfaceTree; support: SurfaceTree; around: SurfaceTree; owner: Uint8Array; number: number };
/** A built lens in scan millimetres. Vertices: inner face first, outer face after. Faces: outer, inner, edge wall. */
export type SeatedLens = {
  tooth: number;
  mesh: SolidMesh;
  outerFaces: number;
  innerFaces: number;
  axis: Point;
  towardsGum: Point;
  tiltDeg: number;
  bridged: number;
  retreated: number;
  lifted: number;
  areaMm2: number;
  border: Float64Array;
};
/** A lens, or the reason it could not be built. */
export type SeatResult = { ok: true; lens: SeatedLens } | { ok: false; reason: string };

/** Bench defaults: 0.13 mm grid, 0.2 mm from the gum, 0.3 mm from the neighbour. */
export const seatDefaults: SeatOptions = { stepMm: 0.13, gumSetbackMm: 0.2, neighbourSetbackMm: 0.3, facingMin: 0.25, tiltMaxDeg: 20, tiltShare: 1 };

const NEAR_MM = 14;
const RIM_MM = 0.5;
const CLOSE_MM = 1;
const BRIDGES: ReadonlyArray<number> = [0, 0.15, 0.4, 1];
const SNAP = 0.08;
const LIFT_ROUNDS = 12;
const LIFT_MAX_MM = 0.3;

const dot = (a: Readonly<Point>, b: Readonly<Point>): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Readonly<Point>, b: Readonly<Point>): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Readonly<Point>): Point => {
  const length = Math.hypot(a[0], a[1], a[2]);
  return length > 0 ? [a[0] / length, a[1] / length, a[2] / length] : [0, 0, 0];
};
const mix = (a: Readonly<Point>, b: Readonly<Point>, k: number): Point => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/**
 * Gathers the scanned surfaces a lens for one tooth is seated on and checked against.
 * @param positions - Scan triangles, nine numbers per face, in millimetres.
 * @param faceTooth - Tooth number of each face; zero where the face is not a tooth.
 * @param tooth - FDI number.
 * @returns The surfaces, or null when the tooth has too few faces.
 */
export function toothSurfaces(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number): ToothSurfaces | null {
  const own: Array<number> = [];
  const centre: Point = [0, 0, 0];
  const centroid = (f: number, axis: number): number =>
    ((positions[f * 9 + axis] ?? 0) + (positions[f * 9 + 3 + axis] ?? 0) + (positions[f * 9 + 6 + axis] ?? 0)) / 3;
  for (let f = 0; f < faceTooth.length; f += 1) {
    if (faceTooth[f] === tooth) {
      own.push(f);
      for (let axis = 0; axis < 3; axis += 1) { centre[axis] = (centre[axis] ?? 0) + centroid(f, axis); }
    }
  }
  if (own.length < 20) { return null; }
  for (let axis = 0; axis < 3; axis += 1) { centre[axis] = (centre[axis] ?? 0) / own.length; }
  const soup = (faces: ReadonlyArray<number>): Float64Array => {
    const out = new Float64Array(faces.length * 9);
    faces.forEach((f, i): void => {
      for (let k = 0; k < 9; k += 1) { out[i * 9 + k] = positions[f * 9 + k] ?? 0; }
    });
    return out;
  };
  const toothTree = surfaceTree(soup(own));
  const near: Array<number> = [];
  const support = [...own];
  for (let f = 0; f < faceTooth.length; f += 1) {
    const x = centroid(f, 0), y = centroid(f, 1), z = centroid(f, 2);
    if (Math.hypot(x - centre[0], y - centre[1], z - centre[2]) > NEAR_MM) { continue; }
    near.push(f);
    if (faceTooth[f] !== tooth && nearest(toothTree, x, y, z).distance <= RIM_MM) { support.push(f); }
  }
  return {
    tooth: toothTree,
    support: surfaceTree(soup(support)),
    around: surfaceTree(soup(near)),
    owner: Uint8Array.from(near, (f): number => faceTooth[f] ?? 0),
    number: tooth,
  };
}

// Way in: the average direction the facial side of the tooth looks at, held within the allowed tilt from the arch radius.
function insertionAxis(tree: SurfaceTree, facial: Point, options: SeatOptions): Point {
  const sum: Point = [0, 0, 0];
  for (let f = 0; f < tree.areas.length; f += 1) {
    const n: Point = [tree.normals[f * 3] ?? 0, tree.normals[f * 3 + 1] ?? 0, tree.normals[f * 3 + 2] ?? 0];
    if (dot(n, facial) >= options.facingMin) {
      for (let k = 0; k < 3; k += 1) { sum[k] = (sum[k] ?? 0) + (n[k] ?? 0) * (tree.areas[f] ?? 0); }
    }
  }
  const mean = unit(mix(facial, mix(unit(sum), facial, -1), Math.min(1, Math.max(0, options.tiltShare))));
  const cosine = dot(mean, facial);
  const limit = Math.cos((options.tiltMaxDeg * Math.PI) / 180);
  if (cosine <= 0) { return facial; }
  if (cosine >= limit) { return mean; }
  // Beyond the limit: keep the direction of the tilt and stop at the limit.
  const sideways = unit(mix(mean, facial, -cosine));
  return unit(mix(mix([0, 0, 0], facial, limit), sideways, Math.sin((options.tiltMaxDeg * Math.PI) / 180)));
}

type Sheet = { uv: Float64Array; anchor: Float64Array; faces: Uint32Array; edge: Float64Array; rim: Array<[number, number]> };

// Triangles of the region where the field is above one half, cut exactly on the half line.
function marchField(field: Float32Array, width: number, height: number, x0: number, y0: number, step: number): Array<number> & { uv: Array<number>; anchor: Array<number> } {
  const uv: Array<number> = [];
  // Where each vertex can retreat to: the grid node inside the face it was cut from.
  const anchor: Array<number> = [];
  const ids = new Map<number, number>();
  const nodes = width * height;
  // A node almost on the half line is moved onto it, so no sliver is cut; it must have a neighbour clearly outside.
  const levels = new Float32Array(nodes);
  for (let i = 0; i < nodes; i += 1) {
    const s = (field[i] ?? 0) - 0.5;
    if (Math.abs(s) >= SNAP) {
      levels[i] = s;
      continue;
    }
    let open = false;
    for (const n of [i - 1, i + 1, i - width, i + width, i - width - 1, i - width + 1, i + width - 1, i + width + 1]) {
      open = open || (field[n] ?? 0) - 0.5 <= -SNAP;
    }
    levels[i] = open ? 0 : s >= 0 ? SNAP : s;
  }
  const value = (i: number): number => levels[i] ?? 0;
  const place = (i: number): [number, number] => [x0 + (i % width) * step, y0 + Math.floor(i / width) * step];
  const vertex = (key: number, x: number, y: number, inside: readonly [number, number]): number => {
    const found = ids.get(key);
    if (found !== undefined) { return found; }
    const id = uv.length / 2;
    ids.set(key, id);
    uv.push(x, y);
    anchor.push(...inside);
    return id;
  };
  const cut = (a: number, b: number): number => {
    const low = Math.min(a, b);
    const high = Math.max(a, b);
    const kind = high - low === 1 ? 0 : high - low === width ? 1 : high - low === width + 1 ? 2 : 3;
    const w = value(a) / (value(a) - value(b));
    const [ax, ay] = place(a);
    const [bx, by] = place(b);
    return vertex(nodes + low * 4 + kind, ax + (bx - ax) * w, ay + (by - ay) * w, value(a) > 0 ? [ax, ay] : [bx, by]);
  };
  const out: Array<number> = [];
  const clip = (corners: ReadonlyArray<number>): void => {
    if (!corners.some((i): boolean => value(i) > 0)) { return; }
    const ring: Array<number> = [];
    corners.forEach((a, k): void => {
      const b = corners[(k + 1) % corners.length] ?? a;
      if (value(a) >= 0) { ring.push(vertex(a, ...place(a), place(a))); }
      if (value(a) * value(b) < 0) { ring.push(cut(a, b)); }
    });
    for (let k = 1; k + 1 < ring.length; k += 1) {
      const a = ring[0] ?? 0, b = ring[k] ?? 0, c = ring[k + 1] ?? 0;
      if (a !== b && b !== c && a !== c) { out.push(a, b, c); }
    }
  };
  for (let j = 0; j + 1 < height; j += 1) {
    for (let i = 0; i + 1 < width; i += 1) {
      const a = j * width + i, b = a + 1, d = a + width, e = d + 1;
      if ((i + j) % 2 === 1) {
        clip([a, b, e]);
        clip([a, e, d]);
      } else {
        clip([a, b, d]);
        clip([b, e, d]);
      }
    }
  }
  return Object.assign(out, { uv, anchor });
}

// Directed edges that only one triangle uses: the rim of the sheet.
function rimEdges(faces: ReadonlyArray<number>, vertices: number): Array<[number, number]> {
  const seen = new Set<number>();
  for (let f = 0; f < faces.length; f += 3) {
    for (let k = 0; k < 3; k += 1) { seen.add((faces[f + k] ?? 0) * vertices + (faces[f + ((k + 1) % 3)] ?? 0)); }
  }
  const rim: Array<[number, number]> = [];
  for (const key of seen) {
    const a = Math.floor(key / vertices);
    const b = key % vertices;
    if (!seen.has(b * vertices + a)) { rim.push([a, b]); }
  }
  return rim;
}

// One edge-connected sheet with a single rim that never touches itself at a point.
function cleanSheet(raw: ReadonlyArray<number>, rawUv: ReadonlyArray<number>, rawAnchor: ReadonlyArray<number>): Sheet | null {
  const vertices = rawUv.length / 2;
  let faces = [...raw];
  for (let round = 0; round < 12; round += 1) {
    const touches = new Map<number, number>();
    for (const [a] of rimEdges(faces, vertices)) { touches.set(a, (touches.get(a) ?? 0) + 1); }
    const pinched = new Set<number>();
    for (const [vertex, count] of touches) {
      if (count > 1) { pinched.add(vertex); }
    }
    // Largest edge-connected piece.
    const parent = new Map<number, number>();
    const root = (i: number): number => {
      let r = i;
      while ((parent.get(r) ?? r) !== r) { r = parent.get(r) ?? r; }
      parent.set(i, r);
      return r;
    };
    const owner = new Map<number, number>();
    for (let f = 0; f < faces.length; f += 3) {
      for (let k = 0; k < 3; k += 1) {
        const a = faces[f + k] ?? 0, b = faces[f + ((k + 1) % 3)] ?? 0;
        const other = owner.get(b * vertices + a);
        if (other === undefined) { owner.set(a * vertices + b, f); } else { parent.set(root(f), root(other)); }
      }
    }
    const sizes = new Map<number, number>();
    for (let f = 0; f < faces.length; f += 3) { sizes.set(root(f), (sizes.get(root(f)) ?? 0) + 1); }
    let keep = -1;
    let most = 0;
    for (const [r, size] of sizes) {
      if (size > most) {
        most = size;
        keep = r;
      }
    }
    const next: Array<number> = [];
    for (let f = 0; f < faces.length; f += 3) {
      const a = faces[f] ?? 0, b = faces[f + 1] ?? 0, c = faces[f + 2] ?? 0;
      if (root(f) === keep && !pinched.has(a) && !pinched.has(b) && !pinched.has(c)) { next.push(a, b, c); }
    }
    if (next.length === faces.length) { break; }
    faces = next;
  }
  if (faces.length < 30) { return null; }
  const remap = new Map<number, number>();
  const uv: Array<number> = [];
  const anchor: Array<number> = [];
  const packed = faces.map((i): number => {
    const found = remap.get(i);
    if (found !== undefined) { return found; }
    const id = uv.length / 2;
    remap.set(i, id);
    uv.push(rawUv[i * 2] ?? 0, rawUv[i * 2 + 1] ?? 0);
    anchor.push(rawAnchor[i * 2] ?? 0, rawAnchor[i * 2 + 1] ?? 0);
    return id;
  });
  const rim = rimEdges(packed, uv.length / 2);
  // A single closed rim: following it from any edge returns after visiting every edge.
  const forward = new Map<number, number>(rim);
  let steps = 0;
  let at = rim[0]?.[0] ?? -1;
  const start = at;
  do {
    at = forward.get(at) ?? -1;
    steps += 1;
  } while (at !== start && at >= 0 && steps <= rim.length);
  if (at !== start || steps !== rim.length) { return null; }
  const edge = new Float64Array(uv.length / 2);
  for (let i = 0; i < edge.length; i += 1) {
    let best = Infinity;
    for (const [a] of rim) { best = Math.min(best, ((uv[i * 2] ?? 0) - (uv[a * 2] ?? 0)) ** 2 + ((uv[i * 2 + 1] ?? 0) - (uv[a * 2 + 1] ?? 0)) ** 2); }
    edge[i] = Math.sqrt(best);
  }
  return { uv: Float64Array.from(uv), anchor: Float64Array.from(anchor), faces: Uint32Array.from(packed), edge, rim };
}

function thicknessAt(recipe: LensRecipe, level: number): number {
  return level <= 0.5
    ? recipe.cervicalMm + (recipe.middleMm - recipe.cervicalMm) * level * 2
    : recipe.middleMm + (recipe.incisalMm - recipe.middleMm) * (level - 0.5) * 2;
}

// How much cement space is missing at the worst of four points of one facet.
function shortfall(support: SurfaceTree, corners: ReadonlyArray<Point>, want: number): number {
  let short = -Infinity;
  for (const weights of [[1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]] as const) {
    const p: Point = [0, 0, 0];
    corners.forEach((corner, k): void => {
      for (let axis = 0; axis < 3; axis += 1) { p[axis] = (p[axis] ?? 0) + (corner[axis] ?? 0) * (weights[k] ?? 0); }
    });
    short = Math.max(short, want - nearest(support, p[0], p[1], p[2]).signed);
  }
  return short;
}

function refusal(profile: SeatProfile, recipe: LensRecipe): string | null {
  const values = [profile.cementMm, profile.edgeCementMm, profile.edgeBandMm];
  if (values.some((value): boolean => !Number.isFinite(value) || value < 0)) { return "Informar a folga, a folga da borda e a faixa da borda em milímetros."; }
  if (profile.cementMm <= 0 || profile.cementMm > 0.5 || profile.edgeCementMm > profile.cementMm) { return "A folga precisa ser maior que zero, até 0,5 mm, e a da borda não pode passar da do miolo."; }
  if ([recipe.cervicalMm, recipe.middleMm, recipe.incisalMm].some((value): boolean => !(value >= 0.2 && value <= 1.2))) { return "Espessura fora de 0,2 a 1,2 mm."; }
  return null;
}

/**
 * Builds one lens seated on the scanned tooth with room for cement.
 * @param surfaces - Scanned surfaces from toothSurfaces.
 * @param frame - Tooth frame: y points out of the arch, z to the biting edge.
 * @param profile - Cement space of the laboratory.
 * @param recipe - Thickness asked by the dentist.
 * @param options - Grid step, setbacks and tilt limit.
 * @returns The closed lens in scan millimetres, or the reason it was not built.
 */
export function seatLens(surfaces: ToothSurfaces, frame: ToothFrame, profile: SeatProfile, recipe: LensRecipe, options: SeatOptions = seatDefaults): SeatResult {
  const refused = refusal(profile, recipe);
  if (refused !== null) { return { ok: false, reason: refused }; }
  const gum: Point = [-frame.z[0], -frame.z[1], -frame.z[2]];
  const facial = unit(frame.y);
  const axis = insertionAxis(surfaces.tooth, facial, options);
  const u = unit(cross(gum, axis));
  const v = cross(axis, u);
  const step = options.stepMm;
  const { tooth, support, around } = surfaces;

  // Extent of the facing part of the tooth, seen along the axis.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let f = 0; f < tooth.areas.length; f += 1) {
    if ((tooth.normals[f * 3] ?? 0) * axis[0] + (tooth.normals[f * 3 + 1] ?? 0) * axis[1] + (tooth.normals[f * 3 + 2] ?? 0) * axis[2] < options.facingMin) { continue; }
    for (let k = 0; k < 9; k += 3) {
      const p: Point = [tooth.triangles[f * 9 + k] ?? 0, tooth.triangles[f * 9 + k + 1] ?? 0, tooth.triangles[f * 9 + k + 2] ?? 0];
      x0 = Math.min(x0, dot(p, u));
      x1 = Math.max(x1, dot(p, u));
      y0 = Math.min(y0, dot(p, v));
      y1 = Math.max(y1, dot(p, v));
    }
  }
  if (!(x1 > x0) || !(y1 > y0)) { return { ok: false, reason: "O dente não tem face voltada para fora neste eixo." }; }
  x0 -= 2 * step;
  y0 -= 2 * step;
  const width = Math.ceil((x1 - x0) / step) + 3;
  const height = Math.ceil((y1 - y0) / step) + 3;
  let top = -Infinity;
  for (let i = 0; i < around.triangles.length; i += 3) {
    top = Math.max(top, (around.triangles[i] ?? 0) * axis[0] + (around.triangles[i + 1] ?? 0) * axis[1] + (around.triangles[i + 2] ?? 0) * axis[2]);
  }
  top += 4;
  const at = (x: number, y: number, a: number): Point => [u[0] * x + v[0] * y + axis[0] * a, u[1] * x + v[1] * y + axis[1] * a, u[2] * x + v[2] * y + axis[2] * a];
  const down: Point = [-axis[0], -axis[1], -axis[2]];

  // What the eye sees at each grid node: this tooth facing out, or something that pushes the lens back.
  const field = new Float32Array(width * height);
  const depth = new Float32Array(width * height).fill(Number.NaN);
  const pushGum: Array<number> = [];
  const pushNeighbour: Array<number> = [];
  for (let i = 0; i < field.length; i += 1) {
    const origin = at(x0 + (i % width) * step, y0 + Math.floor(i / width) * step, top);
    const hit = firstHit(around, origin, down);
    if (hit === null) { continue; }
    const owner = surfaces.owner[hit.face] ?? 0;
    const facing = (around.normals[hit.face * 3] ?? 0) * axis[0] + (around.normals[hit.face * 3 + 1] ?? 0) * axis[1] + (around.normals[hit.face * 3 + 2] ?? 0) * axis[2];
    if (owner === surfaces.number) {
      field[i] = facing >= options.facingMin ? 1 : 0;
      depth[i] = hit.t;
      continue;
    }
    const where = mix(origin, down, hit.t);
    if (nearest(tooth, where[0], where[1], where[2]).distance <= CLOSE_MM) { (owner === 0 ? pushGum : pushNeighbour).push(i); }
  }
  const setBack = (nodes: ReadonlyArray<number>, distance: number): void => {
    const reach = Math.ceil(distance / step);
    for (const i of nodes) {
      const cx = i % width, cy = Math.floor(i / width);
      for (let dy = -reach; dy <= reach; dy += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          const x = cx + dx, y = cy + dy;
          if (x >= 0 && y >= 0 && x < width && y < height && Math.hypot(dx, dy) * step <= distance) { field[y * width + x] = 0; }
        }
      }
    }
  };
  // A step between two neighbouring nodes steeper than the face is allowed to be is a wall along the way in: the lens stops there.
  const wall = (step * Math.sqrt(1 - options.facingMin ** 2)) / options.facingMin;
  const walls: Array<number> = [];
  for (let i = 0; i < field.length; i += 1) {
    for (const n of [i + 1, i + width]) {
      if (n < field.length && (i + 1) % width !== 0 && Math.abs((depth[i] ?? Number.NaN) - (depth[n] ?? Number.NaN)) > wall) { walls.push(i, n); }
    }
  }
  for (const i of walls) { field[i] = 0; }
  setBack(pushGum, options.gumSetbackMm);
  setBack(pushNeighbour, options.neighbourSetbackMm);

  // Smooth the outline so the edge does not follow the saw teeth of the scan triangles.
  for (let pass = 0; pass < 2; pass += 1) {
    const copy = Float32Array.from(field);
    for (let y = 1; y + 1 < height; y += 1) {
      for (let x = 1; x + 1 < width; x += 1) {
        const i = y * width + x;
        field[i] =
          ((copy[i] ?? 0) * 4 + ((copy[i - 1] ?? 0) + (copy[i + 1] ?? 0) + (copy[i - width] ?? 0) + (copy[i + width] ?? 0)) * 2 +
            (copy[i - width - 1] ?? 0) + (copy[i - width + 1] ?? 0) + (copy[i + width - 1] ?? 0) + (copy[i + width + 1] ?? 0)) / 16;
      }
    }
  }
  // Close what is fully surrounded: a pit or a scan hole inside the face stays under the lens.
  const outside = new Uint8Array(field.length);
  const queue: Array<number> = [0];
  outside[0] = 1;
  while (queue.length > 0) {
    const i = queue.pop() ?? 0;
    const x = i % width, y = Math.floor(i / width);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      const n = ny * width + nx;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && outside[n] === 0 && (field[n] ?? 0) < 0.5) {
        outside[n] = 1;
        queue.push(n);
      }
    }
  }
  for (let i = 0; i < field.length; i += 1) {
    if (outside[i] === 0 && (field[i] ?? 0) < 0.5) { field[i] = 1; }
  }

  const raw = marchField(field, width, height, x0, y0, step);
  const sheet = cleanSheet(raw, raw.uv, raw.anchor);
  if (sheet === null) { return { ok: false, reason: "A face do dente vista pelo eixo de entrada é pequena demais ou não fecha um contorno único." }; }

  // Lower a sphere of the asked radius until it touches; a larger sphere bridges a scan hole and the point is counted.
  let bridged = 0;
  const span = 60;
  const lower = (x: number, y: number, radius: number, bridges: ReadonlyArray<number>): number => {
    const origin = at(x, y, top);
    for (const extra of bridges) {
      let a = 0;
      for (let k = 0; k < 600 && a <= span; k += 1) {
        const gap = nearest(support, origin[0] - axis[0] * a, origin[1] - axis[1] * a, origin[2] - axis[2] * a).distance - radius - extra;
        if (gap < 2e-4) { break; }
        a += gap;
      }
      if (a <= span) {
        if (extra > 0) { bridged += 1; }
        return top - a + extra;
      }
    }
    return Number.NaN;
  };
  const count = sheet.edge.length;
  const cement = (i: number): number => {
    const k = profile.edgeBandMm > 0 ? Math.min(1, (sheet.edge[i] ?? 0) / profile.edgeBandMm) : 1;
    return profile.edgeCementMm + (profile.cementMm - profile.edgeCementMm) * k * k * (3 - 2 * k);
  };
  // An edge vertex with no scan under it retreats towards the face until the scan holds it: the edge never hangs over a gap.
  let retreated = 0;
  for (const [i] of sheet.rim) {
    const x = sheet.uv[i * 2] ?? 0, y = sheet.uv[i * 2 + 1] ?? 0;
    const ax = sheet.anchor[i * 2] ?? 0, ay = sheet.anchor[i * 2 + 1] ?? 0;
    if (!Number.isNaN(lower(x, y, cement(i), [0])) || Number.isNaN(lower(ax, ay, cement(i), [0]))) { continue; }
    let held = 0;
    let loose = 1;
    for (let k = 0; k < 10; k += 1) {
      const mid = (held + loose) / 2;
      if (Number.isNaN(lower(ax + (x - ax) * mid, ay + (y - ay) * mid, cement(i), [0]))) { loose = mid; } else { held = mid; }
    }
    sheet.uv[i * 2] = ax + (x - ax) * held;
    sheet.uv[i * 2 + 1] = ay + (y - ay) * held;
    retreated += 1;
  }
  const inner = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    inner[i] = lower(sheet.uv[i * 2] ?? 0, sheet.uv[i * 2 + 1] ?? 0, cement(i), BRIDGES);
    if (Number.isNaN(inner[i] ?? 0)) { return { ok: false, reason: "O escaneamento não tem superfície sob parte da face: o furo é maior do que a ponte de 1 mm." }; }
  }
  const point = (i: number, a: number): Point => at(sheet.uv[i * 2] ?? 0, sheet.uv[i * 2 + 1] ?? 0, a);
  let low = Infinity;
  let high = -Infinity;
  const levels = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    levels[i] = dot(point(i, inner[i] ?? 0), frame.z);
    low = Math.min(low, levels[i] ?? 0);
    high = Math.max(high, levels[i] ?? 0);
  }
  const outer = new Float64Array(count);
  const bridgedInner = bridged;
  for (let i = 0; i < count; i += 1) {
    const thickness = thicknessAt(recipe, high > low ? ((levels[i] ?? 0) - low) / (high - low) : 0.5);
    const seated = lower(sheet.uv[i * 2] ?? 0, sheet.uv[i * 2 + 1] ?? 0, cement(i) + thickness, BRIDGES);
    outer[i] = Math.max(Number.isNaN(seated) ? -Infinity : seated, (inner[i] ?? 0) + thickness);
  }
  bridged = bridgedInner;

  // Between two nodes the face is flat and the tooth is not: raise only where the cement space came out smaller than asked.
  let lifted = 0;
  const raised = new Float64Array(count);
  for (let round = 0; round < LIFT_ROUNDS; round += 1) {
    const raise = new Map<number, number>();
    for (let f = 0; f < sheet.faces.length; f += 3) {
      const ids = [sheet.faces[f] ?? 0, sheet.faces[f + 1] ?? 0, sheet.faces[f + 2] ?? 0];
      const corners = ids.map((i): Point => point(i, inner[i] ?? 0));
      const want = ids.reduce((sum, i): number => sum + cement(i), 0) / 3;
      const short = shortfall(support, corners, want);
      if (short > 0.002) {
        for (const i of ids) { raise.set(i, Math.max(raise.get(i) ?? 0, short * 1.2)); }
      }
    }
    // A wall parallel to the way in cannot be cleared by raising: stop at the cap and let the proof report it.
    let moved = 0;
    for (const [i, amount] of raise) {
      const more = Math.min(amount, LIFT_MAX_MM - (raised[i] ?? 0));
      if (more <= 0) { continue; }
      if ((raised[i] ?? 0) === 0) { lifted += 1; }
      raised[i] = (raised[i] ?? 0) + more;
      inner[i] = (inner[i] ?? 0) + more;
      outer[i] = (outer[i] ?? 0) + more;
      moved += 1;
    }
    if (moved === 0) { break; }
  }

  const positions = new Float32Array(count * 6);
  for (let i = 0; i < count; i += 1) {
    positions.set(point(i, inner[i] ?? 0), i * 3);
    positions.set(point(i, outer[i] ?? 0), (count + i) * 3);
  }
  const faces = sheet.faces.length / 3;
  const index = new Uint32Array(sheet.faces.length * 2 + sheet.rim.length * 6);
  let areaMm2 = 0;
  for (let f = 0; f < sheet.faces.length; f += 3) {
    const a = sheet.faces[f] ?? 0, b = sheet.faces[f + 1] ?? 0, c = sheet.faces[f + 2] ?? 0;
    index.set([a + count, b + count, c + count], f);
    index.set([a, c, b], sheet.faces.length + f);
    const pa = point(a, inner[a] ?? 0), pb = point(b, inner[b] ?? 0), pc = point(c, inner[c] ?? 0);
    const n = cross([pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]]);
    areaMm2 += Math.hypot(n[0], n[1], n[2]) / 2;
  }
  const border = new Float64Array(sheet.rim.length * 3);
  sheet.rim.forEach(([a, b], k): void => {
    index.set([b + count, a + count, a, b + count, a, b], sheet.faces.length * 2 + k * 6);
    border.set(point(a, inner[a] ?? 0), k * 3);
  });
  return {
    ok: true,
    lens: {
      tooth: surfaces.number,
      mesh: { positions, index },
      outerFaces: faces,
      innerFaces: faces,
      axis,
      towardsGum: gum,
      tiltDeg: (Math.acos(Math.min(1, dot(axis, facial))) * 180) / Math.PI,
      bridged,
      retreated,
      lifted,
      areaMm2,
      border,
    },
  };
}
