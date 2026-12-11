import { crownSize } from "@/lib/implants";

/** Closed triangle mesh in the tooth's own frame (millimetres). */
export type SolidMesh = { positions: Float32Array; index: Uint32Array };

/** Tooth frame: origin at the cervical centre, x mesiodistal, y buccal, z towards the biting surface. */
export type ToothFrame = { origin: [number, number, number]; x: [number, number, number]; y: [number, number, number]; z: [number, number, number] };

/** One reconstructed tooth: crown filled like plaster in its mould, fitted root and pulp. */
export type ToothSolid = {
  tooth: number;
  frame: ToothFrame;
  full: SolidMesh;
  crown: SolidMesh;
  pulp: SolidMesh;
  rootModel: "fino" | "grosso";
  rootScale: number;
  rootLength: number;
  crownHeight: number;
  cervicalRadius: number;
};

export const SEGMENTS = 48;
const CROWN_ROWS = 24;
const ROOT_ROWS = 20;
const DOME_ROWS = 4;

type Row = { z: number; r: Float64Array };

/**
 * Builds the tooth frame from its cervical site.
 * @param origin - Cervical centre in scan millimetres.
 * @param theta - Arch angle of the tooth around the arch centre.
 * @param upper - Upper teeth point down the scan z axis.
 * @returns Right-handed frame with z towards the biting surface.
 */
export function toothFrame(origin: [number, number, number], theta: number, upper: boolean): ToothFrame {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return upper
    ? { origin, x: [-s, c, 0], y: [c, s, 0], z: [0, 0, -1] }
    : { origin, x: [s, -c, 0], y: [c, s, 0], z: [0, 0, 1] };
}

/**
 * Typical number of roots by FDI tooth.
 * @param tooth - FDI number.
 * @returns One, two or three.
 */
export function rootCount(tooth: number): number {
  const position = tooth % 10;
  const upper = Math.floor(tooth / 10) <= 2;
  if (position >= 6) { return upper ? 3 : 2; }
  if (upper && position === 4) { return 2; }
  return 1;
}

/**
 * Typical root length in millimetres by FDI tooth.
 * @param tooth - FDI number.
 * @returns Root length before proportional scaling.
 */
export function typicalRootLength(tooth: number): number {
  const upper = Math.floor(tooth / 10) <= 2;
  const table = upper ? [0, 13, 13, 17, 14, 14, 13, 12.5, 11.5] : [0, 12.5, 13, 16, 14, 14, 13.5, 13, 11.5];
  return table[tooth % 10] ?? 13;
}

function lobeAngles(tooth: number): Array<number> {
  const count = rootCount(tooth);
  if (count === 3) { return [Math.PI / 3, (2 * Math.PI) / 3, (3 * Math.PI) / 2]; }
  if (count === 2 && Math.floor(tooth / 10) <= 2) { return [Math.PI / 2, -Math.PI / 2]; }
  if (count === 2) { return [0, Math.PI]; }
  return [];
}

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function fillCircular(r: Float64Array): boolean {
  const known: Array<number> = [];
  for (let k = 0; k < SEGMENTS; k++) { if ((r[k] ?? 0) > 0) { known.push(k); } }
  if (known.length === 0) { return false; }
  for (let k = 0; k < SEGMENTS; k++) {
    if ((r[k] ?? 0) > 0) { continue; }
    let prev = known[known.length - 1] ?? 0;
    let next = known[0] ?? 0;
    for (const q of known) { if (q < k) { prev = q; } }
    for (let i = known.length - 1; i >= 0; i--) { const q = known[i] ?? 0; if (q > k) { next = q; } }
    const span = (next - prev + SEGMENTS) % SEGMENTS || SEGMENTS;
    const t = ((k - prev + SEGMENTS) % SEGMENTS) / span;
    r[k] = (r[prev] ?? 0) * (1 - t) + (r[next] ?? 0) * t;
  }
  return true;
}

// Esmeril virtual: média ponderada com os vizinhos em volta e acima/abaixo, sem mexer nos polos.
function grind(rows: Array<Row>, passes: number): void {
  for (let p = 0; p < passes; p++) {
    const copy = rows.map((row) => Float64Array.from(row.r));
    for (let j = 1; j < rows.length - 1; j++) {
      const row = rows[j];
      if (row === undefined) { continue; }
      for (let k = 0; k < SEGMENTS; k++) {
        const c = copy[j]?.[k] ?? 0;
        const l = copy[j]?.[(k + SEGMENTS - 1) % SEGMENTS] ?? c;
        const rr = copy[j]?.[(k + 1) % SEGMENTS] ?? c;
        const u = copy[j + 1]?.[k] ?? c;
        const d = copy[j - 1]?.[k] ?? c;
        row.r[k] = c * 0.5 + (l + rr + u + d) * 0.125;
      }
    }
  }
}

function buildMesh(rows: Array<Row>, bottom: number, top: number, cx: number, cy: number): SolidMesh {
  const ringCount = rows.length;
  const positions = new Float32Array((ringCount * SEGMENTS + 2) * 3);
  positions.set([cx, cy, bottom], 0);
  rows.forEach((row, j) => {
    for (let k = 0; k < SEGMENTS; k++) {
      const a = (k / SEGMENTS) * Math.PI * 2;
      const r = row.r[k] ?? 0;
      positions.set([cx + Math.cos(a) * r, cy + Math.sin(a) * r, row.z], (1 + j * SEGMENTS + k) * 3);
    }
  });
  const topIndex = 1 + ringCount * SEGMENTS;
  positions.set([cx, cy, top], topIndex * 3);
  const index: Array<number> = [];
  const v = (j: number, k: number): number => 1 + j * SEGMENTS + (k % SEGMENTS);
  for (let k = 0; k < SEGMENTS; k++) { index.push(0, v(0, k + 1), v(0, k)); }
  for (let j = 0; j < ringCount - 1; j++) {
    for (let k = 0; k < SEGMENTS; k++) {
      index.push(v(j, k), v(j, k + 1), v(j + 1, k + 1), v(j, k), v(j + 1, k + 1), v(j + 1, k));
    }
  }
  for (let k = 0; k < SEGMENTS; k++) { index.push(topIndex, v(ringCount - 1, k), v(ringCount - 1, k + 1)); }
  const mesh: SolidMesh = { positions, index: Uint32Array.from(index) };
  if (signedVolume(mesh) < 0) {
    for (let i = 0; i < mesh.index.length; i += 3) { const t = mesh.index[i + 1] ?? 0; mesh.index[i + 1] = mesh.index[i + 2] ?? 0; mesh.index[i + 2] = t; }
  }
  return mesh;
}

/**
 * Signed volume of a closed mesh (positive when faces point outwards).
 * @param mesh - Closed triangle mesh.
 * @returns Volume in cubic millimetres.
 */
export function signedVolume(mesh: SolidMesh): number {
  let volume = 0;
  const p = mesh.positions;
  for (let i = 0; i < mesh.index.length; i += 3) {
    const a = (mesh.index[i] ?? 0) * 3;
    const b = (mesh.index[i + 1] ?? 0) * 3;
    const c = (mesh.index[i + 2] ?? 0) * 3;
    const ax = p[a] ?? 0, ay = p[a + 1] ?? 0, az = p[a + 2] ?? 0;
    const bx = p[b] ?? 0, by = p[b + 1] ?? 0, bz = p[b + 2] ?? 0;
    const cx = p[c] ?? 0, cy = p[c + 1] ?? 0, cz = p[c + 2] ?? 0;
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

/**
 * Converts scan points to the tooth frame.
 * @param points - xyz triples in scan millimetres.
 * @param frame - Tooth frame.
 * @returns xyz triples in the tooth frame.
 */
export function toLocal(points: ArrayLike<number>, frame: ToothFrame): Float32Array {
  const out = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    const dx = (points[i] ?? 0) - frame.origin[0];
    const dy = (points[i + 1] ?? 0) - frame.origin[1];
    const dz = (points[i + 2] ?? 0) - frame.origin[2];
    out[i] = dx * frame.x[0] + dy * frame.x[1] + dz * frame.x[2];
    out[i + 1] = dx * frame.y[0] + dy * frame.y[1] + dz * frame.y[2];
    out[i + 2] = dx * frame.z[0] + dy * frame.z[1] + dz * frame.z[2];
  }
  return out;
}

/**
 * Reconstructs a solid tooth from the crown surface of a scan: the outer envelope of every
 * height slab fills the crown like plaster poured in a mould (no hollows, no inner side), a
 * typical root is chosen thin or thick, scaled proportionally to the measured neck and joined
 * exactly on the cervical ring, and the joint is ground smooth.
 * @param local - Crown vertices in the tooth frame.
 * @param tooth - FDI number.
 * @param frame - Tooth frame kept with the result.
 * @returns The solid, or null when the crown is too small to rebuild.
 */
export function reconstructTooth(local: Float32Array, tooth: number, frame: ToothFrame): ToothSolid | null {
  const zs: Array<number> = [];
  for (let i = 2; i < local.length; i += 3) { const z = local[i] ?? 0; if (z > -1) { zs.push(z); } }
  if (zs.length < 30) { return null; }
  zs.sort((a, b) => a - b);
  const height = zs[Math.floor(zs.length * 0.98)] ?? 0;
  if (height < 1.5) { return null; }
  let cx = 0;
  let cy = 0;
  let n = 0;
  for (let i = 0; i < local.length; i += 3) {
    const z = local[i + 2] ?? 0;
    if (z >= height * 0.15 && z <= height * 0.6) { cx += local[i] ?? 0; cy += local[i + 1] ?? 0; n += 1; }
  }
  if (n === 0) { return null; }
  cx /= n;
  cy /= n;

  const crown: Array<Row> = [];
  const step = height / (CROWN_ROWS - 1);
  for (let j = 0; j < CROWN_ROWS; j++) { crown.push({ z: j * step * 0.97, r: new Float64Array(SEGMENTS) }); }
  for (let i = 0; i < local.length; i += 3) {
    const z = local[i + 2] ?? 0;
    if (z < -1 || z > height * 1.02) { continue; }
    const dx = (local[i] ?? 0) - cx;
    const dy = (local[i + 1] ?? 0) - cy;
    const r = Math.hypot(dx, dy);
    const k = Math.floor((((Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * SEGMENTS) % SEGMENTS;
    const j0 = Math.max(0, Math.floor(z / step - 0.75));
    const j1 = Math.min(CROWN_ROWS - 1, Math.ceil(z / step + 0.75));
    for (let j = j0; j <= j1; j++) {
      const row = crown[j];
      if (row !== undefined && r > (row.r[k] ?? 0)) { row.r[k] = r; }
    }
  }
  const filled = crown.map((row) => fillCircular(row.r));
  const firstGood = filled.indexOf(true);
  if (firstGood < 0) { return null; }
  for (let j = 0; j < CROWN_ROWS; j++) {
    if (filled[j] === true) { continue; }
    let near = firstGood;
    for (let q = 0; q < CROWN_ROWS; q++) { if (filled[q] === true && Math.abs(q - j) < Math.abs(near - j)) { near = q; } }
    crown[j]?.r.set(crown[near]?.r ?? new Float64Array(SEGMENTS));
  }
  // Envelope monotônica perto do colo: o gesso não deixa reentrância abaixo do equador.
  const cervical = Float64Array.from(crown[0]?.r ?? new Float64Array(SEGMENTS));
  const cervicalRadius = cervical.reduce((a, b) => a + b, 0) / SEGMENTS;

  const width = crownSize(tooth).width;
  const ratio = (2 * cervicalRadius) / (width * 0.78);
  const rootModel: "fino" | "grosso" = ratio >= 1 ? "grosso" : "fino";
  const rootScale = Math.max(0.8, Math.min(1.25, ratio));
  const rootLength = typicalRootLength(tooth) * rootScale;
  const [p, q] = rootModel === "grosso" ? [2.2, 0.55] : [1.5, 0.8];
  const lobes = lobeAngles(tooth);
  const root: Array<Row> = [];
  for (let i = ROOT_ROWS - 1; i >= 1; i--) {
    const t = i / ROOT_ROWS;
    const taper = Math.max(0.04, (1 - t ** p) ** q);
    const split = lobes.length === 0 ? 0 : 0.62 * smoothstep(0.26, 0.6, t);
    const r = new Float64Array(SEGMENTS);
    for (let k = 0; k < SEGMENTS; k++) {
      const a = (k / SEGMENTS) * Math.PI * 2;
      let lobe = 1;
      if (lobes.length > 0) { lobe = Math.max(...lobes.map((l) => Math.max(0, Math.cos(a - l)) ** 1.2)); }
      r[k] = (cervical[k] ?? cervicalRadius) * taper * (1 - split * (1 - lobe));
    }
    root.push({ z: -t * rootLength, r });
  }
  const last = crown[CROWN_ROWS - 1];
  const dome: Array<Row> = [];
  const topZ = height * 1.02;
  for (let d = 1; d <= DOME_ROWS; d++) {
    const u = d / (DOME_ROWS + 1);
    const r = new Float64Array(SEGMENTS);
    for (let k = 0; k < SEGMENTS; k++) { r[k] = (last?.r[k] ?? 0) * Math.sqrt(1 - u * u); }
    dome.push({ z: (last?.z ?? height) + (topZ - (last?.z ?? height)) * u, r });
  }
  const fullRows = [...root, ...crown, ...dome].map((row) => ({ z: row.z, r: Float64Array.from(row.r) }));
  grind(fullRows, 3);
  const full = buildMesh(fullRows, -rootLength, topZ + 0.2, cx, cy);

  const crownRows = [...crown, ...dome].map((row) => ({ z: row.z, r: Float64Array.from(row.r) }));
  grind(crownRows, 3);
  const crownMesh = buildMesh(crownRows, -0.4, topZ + 0.2, cx, cy);

  const pulpRows = fullRows.filter((row) => row.z <= height * 0.62).map((row) => {
    const factor = row.z >= 0 ? 0.36 : 0.3;
    return { z: row.z, r: row.r.map((v) => v * factor) };
  });
  const pulp = buildMesh(pulpRows, -rootLength * 0.96, height * 0.66, cx, cy);
  return { tooth, frame, full, crown: crownMesh, pulp, rootModel, rootScale, rootLength, crownHeight: height, cervicalRadius };
}

/**
 * Reconstructs every identified tooth of a jaw at once.
 * @param positions - Non-indexed scan vertex positions (9 numbers per triangle).
 * @param faceTooth - FDI per triangle (0 = none).
 * @param sites - Cervical centre and arch angle per tooth.
 * @param upper - Upper jaw.
 * @returns Solids keyed by FDI number.
 */
export function reconstructArch(positions: ArrayLike<number>, faceTooth: Uint8Array, sites: ReadonlyArray<{ tooth: number; position: [number, number, number]; theta: number }>, upper: boolean): Map<number, ToothSolid> {
  const buckets = new Map<number, Array<number>>();
  for (let f = 0; f < faceTooth.length; f++) {
    const t = faceTooth[f] ?? 0;
    if (t === 0) { continue; }
    const list = buckets.get(t) ?? [];
    for (let k = 0; k < 9; k++) { list.push(positions[f * 9 + k] ?? 0); }
    buckets.set(t, list);
  }
  const out = new Map<number, ToothSolid>();
  for (const site of sites) {
    const points = buckets.get(site.tooth);
    if (points === undefined) { continue; }
    const frame = toothFrame(site.position, site.theta, upper);
    const solid = reconstructTooth(toLocal(points, frame), site.tooth, frame);
    if (solid !== null) { out.set(site.tooth, solid); }
  }
  return out;
}
