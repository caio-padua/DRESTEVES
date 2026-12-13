## src/lib/viewer-navigation.ts

```typescript
export type ViewerAngles = { yaw: number; pitch: number };

export const DRAG_DEGREES_PER_PIXEL = 1.25;
export const ARROW_STEP_DEGREES = 10;
export const MIN_TOOTH_ZOOM = 0.55;
export const MAX_TOOTH_ZOOM = 2.5;

/**
 * Frames an arch in portrait or landscape without changing its geometry.
 * @param width - Viewport width.
 * @param height - Viewport height.
 * @param minimum - Default camera distance.
 * @param fieldOfView - Vertical camera angle in degrees.
 * @returns Initial camera distance, also used on reset.
 */
export function archCameraDistance(width: number, height: number, minimum: number, fieldOfView: number): number {
  const aspect = Math.max(width, 1) / Math.max(height, 1);
  return Math.max(minimum, 9 / (Math.tan(fieldOfView * Math.PI / 360) * aspect));
}

/**
 * Applies the whole pointer delta immediately, without velocity or inertia.
 * @param current - Current viewer angles in degrees.
 * @param dx - Horizontal pointer movement in pixels.
 * @param dy - Vertical pointer movement in pixels.
 * @returns The exact new angles, with pitch limited to ±90°.
 */
export function draggedAngles(current: ViewerAngles, dx: number, dy: number): ViewerAngles {
  return {
    yaw: current.yaw + dx * DRAG_DEGREES_PER_PIXEL,
    pitch: Math.max(-90, Math.min(90, current.pitch + dy * DRAG_DEGREES_PER_PIXEL)),
  };
}

/**
 * Applies one discrete keyboard step to the selected viewer.
 * @param current - Current viewer angles in degrees.
 * @param key - Keyboard key name.
 * @param step - Rotation step in degrees.
 * @returns The angles after one arrow-key step.
 */
export function arrowAngles(current: ViewerAngles, key: string, step = ARROW_STEP_DEGREES): ViewerAngles {
  if (key === "ArrowLeft") { return { ...current, yaw: current.yaw - step }; }
  if (key === "ArrowRight") { return { ...current, yaw: current.yaw + step }; }
  if (key === "ArrowUp") { return { ...current, pitch: Math.max(-90, current.pitch - step) }; }
  if (key === "ArrowDown") { return { ...current, pitch: Math.min(90, current.pitch + step) }; }
  return current;
}

/**
 * Zooms proportionally to the wheel delta, including trackpad pinches.
 * @param current - Current zoom multiplier.
 * @param deltaY - Wheel delta reported by the browser.
 * @param deltaMode - Browser unit: pixels, lines or pages.
 * @returns The new zoom multiplier, within the allowed limits.
 */
export function wheelZoom(current: number, deltaY: number, deltaMode = 0): number {
  const pixels = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 100 : 1);
  return Math.max(MIN_TOOTH_ZOOM, Math.min(MAX_TOOTH_ZOOM, current * Math.exp(-pixels * 0.0015)));
}
```

## src/lib/tooth-fill.ts

```typescript
/**
 * Pure geometry for the isolated real tooth: the same-FDI atlas tooth is molded onto the
 * patient's scanned crown, and the cervical band is shaded where the tooth narrows near the gum.
 * Tooth frame: z up (crown), cervical margin near z = baseZ, buccal towards +y.
 */

export type Vec3 = [number, number, number];

/** Mesiodistal window of scan points allowed to pull the crown (excludes the neighbour's shell). */
export type MoldWindow = { minX: number; maxX: number };

export type MoldOptions = {
  /** Distance in mm up to which an atlas vertex is drawn fully onto the scan. */
  full: number;
  /** Distance in mm beyond which the scan has no influence. */
  reach: number;
  /** Height in mm above the margin over which the pull fades in, so the root meets the crown without a step. */
  neckFade: number;
  /** Cervical margin height in the tooth frame. */
  baseZ: number;
  /** Point inside the crown used to tell which side of the tooth a scan point belongs to. */
  centre: Vec3;
  window: MoldWindow;
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * @param edge0 - Lower edge.
 * @param edge1 - Upper edge.
 * @param x - Value.
 * @returns Hermite step between 0 and 1.
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-9));
  return t * t * (3 - 2 * t);
}

type Grid = { cell: number; buckets: Map<string, Array<number>>; points: ArrayLike<number> };

function cellKey(x: number, y: number, z: number): string {
  return `${String(x)}:${String(y)}:${String(z)}`;
}

function buildGrid(points: ArrayLike<number>, cell: number, window: MoldWindow): Grid {
  const buckets = new Map<string, Array<number>>();
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] ?? 0;
    if (x < window.minX || x > window.maxX) { continue; }
    const key = cellKey(Math.floor(x / cell), Math.floor((points[i + 1] ?? 0) / cell), Math.floor((points[i + 2] ?? 0) / cell));
    const list = buckets.get(key);
    if (list === undefined) { buckets.set(key, [i]); } else { list.push(i); }
  }
  return { cell, buckets, points };
}

const OFFSETS: ReadonlyArray<Vec3> = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dz): Vec3 => [dx, dy, dz])));

/**
 * Nearest scan point on the same side of the tooth as the vertex normal.
 * @param grid - Spatial grid of scan points.
 * @param p - Vertex position.
 * @param n - Vertex normal.
 * @param centre - Point inside the crown.
 * @param limitSq - Squared search radius.
 * @returns Index into the scan positions and squared distance, or null.
 */
function nearestSameSide(grid: Grid, p: Vec3, n: Vec3, centre: Vec3, limitSq: number): { index: number; distanceSq: number } | null {
  const gx = Math.floor(p[0] / grid.cell);
  const gy = Math.floor(p[1] / grid.cell);
  const gz = Math.floor(p[2] / grid.cell);
  let best = limitSq;
  let found = -1;
  const candidates = OFFSETS.flatMap(([dx, dy, dz]) => grid.buckets.get(cellKey(gx + dx, gy + dy, gz + dz)) ?? []);
  for (const i of candidates) {
    const sx = grid.points[i] ?? 0;
    const sy = grid.points[i + 1] ?? 0;
    const sz = grid.points[i + 2] ?? 0;
    // Mesmo lado do dente: um vértice lingual nunca puxa a face vestibular de um incisivo fino.
    const sameSide = n[0] * (sx - centre[0]) + n[1] * (sy - centre[1]) + n[2] * (sz - centre[2]) > 0;
    const d = (sx - p[0]) ** 2 + (sy - p[1]) ** 2 + (sz - p[2]) ** 2;
    if (sameSide && d < best) { best = d; found = i; }
  }
  return found < 0 ? null : { index: found, distanceSq: best };
}

/**
 * Pulls atlas crown vertices onto the nearest scanned point on the same side of the tooth,
 * then relaxes the vertices the scanner never saw so they continue the real surface smoothly.
 * Mutates `positions`.
 * @param positions - Atlas vertex positions (indexed, welded) in the tooth frame.
 * @param normals - Outward vertex normals of the atlas surface.
 * @param neighbours - Vertex adjacency of the atlas surface.
 * @param moldable - 1 for vertices that may follow the scan (crown enamel).
 * @param scan - Scanned crown vertex positions in the same frame.
 * @param options - Snapping distances, margin and mesiodistal window.
 * @returns Per-vertex weight (0..1) of how much the scan moved each vertex.
 */
export function moldToScan(
  positions: Float32Array,
  normals: ArrayLike<number>,
  neighbours: ReadonlyArray<ReadonlySet<number>>,
  moldable: Uint8Array,
  scan: ArrayLike<number>,
  options: MoldOptions,
): Float32Array {
  const count = positions.length / 3;
  const weights = new Float32Array(count);
  // Keep the original cervical seam and the atlas palate fixed in every pass, including
  // displacement diffusion: zero attraction alone does not prevent neighbour drift.
  const locked = new Uint8Array(count);
  for (let v = 0; v < count; v += 1) {
    locked[v] = moldable[v] !== 1 || (positions[v * 3 + 2] ?? 0) <= options.baseZ + 0.15 || (normals[v * 3 + 1] ?? 0) < -0.25 ? 1 : 0;
  }
  const grid = buildGrid(scan, options.reach, options.window);
  const reachSq = options.reach * options.reach;
  const target = new Float32Array(positions.length);
  for (let v = 0; v < count; v += 1) {
    if (locked[v] === 1) { continue; }
    const px = positions[v * 3] ?? 0;
    const py = positions[v * 3 + 1] ?? 0;
    const pz = positions[v * 3 + 2] ?? 0;
    const nx = normals[v * 3] ?? 0;
    const ny = normals[v * 3 + 1] ?? 0;
    const nz = normals[v * 3 + 2] ?? 0;
    const hit = nearestSameSide(grid, [px, py, pz], [nx, ny, nz], options.centre, reachSq);
    if (hit === null) { continue; }
    const best = hit.distanceSq;
    const found = hit.index;
    const distance = Math.sqrt(best);
    const pull = distance <= options.full ? 1 : 1 - smoothstep(options.full, options.reach, distance);
    const weight = pull * smoothstep(0, options.neckFade, pz - options.baseZ);
    if (weight <= 0) { continue; }
    weights[v] = weight;
    target[v * 3] = grid.points[found] ?? px;
    target[v * 3 + 1] = grid.points[found + 1] ?? py;
    target[v * 3 + 2] = grid.points[found + 2] ?? pz;
  }
  let shift: Float32Array = new Float32Array(positions.length);
  for (let v = 0; v < count; v += 1) {
    const w = weights[v] ?? 0;
    if (w <= 0) { continue; }
    for (let k = 0; k < 3; k += 1) {
      const p = positions[v * 3 + k] ?? 0;
      shift[v * 3 + k] = ((target[v * 3 + k] ?? p) - p) * w;
    }
  }
  // O deslocamento é suavizado entre vizinhos: um fragmento solto do scan não cria aletas na coroa.
  for (let pass = 0; pass < SHIFT_SMOOTH_PASSES; pass += 1) { shift = smoothField(shift, neighbours, locked); }
  for (let i = 0; i < positions.length; i += 1) { positions[i] = (positions[i] ?? 0) + (shift[i] ?? 0); }
  relax(positions, neighbours, locked, weights, 4);
  return weights;
}

const SHIFT_SMOOTH_PASSES = 3;

function smoothField(field: Float32Array, neighbours: ReadonlyArray<ReadonlySet<number>>, locked: Uint8Array): Float32Array {
  const out = Float32Array.from(field);
  neighbours.forEach((adj, v) => {
    if (locked[v] === 1 || adj.size === 0) { return; }
    for (let k = 0; k < 3; k += 1) {
      let sum = 0;
      for (const n of adj) { sum += field[n * 3 + k] ?? 0; }
      out[v * 3 + k] = 0.5 * (field[v * 3 + k] ?? 0) + 0.5 * (sum / adj.size);
    }
  });
  return out;
}

/**
 * Laplacian relaxation of moldable vertices, strongest where the scan did not hold them.
 * @param positions - Vertex positions, mutated.
 * @param neighbours - Vertex adjacency.
 * @param locked - Vertices that must remain at their original coordinates.
 * @param weights - Scan hold per vertex.
 * @param passes - Number of passes.
 */
function relax(positions: Float32Array, neighbours: ReadonlyArray<ReadonlySet<number>>, locked: Uint8Array, weights: Float32Array, passes: number): void {
  const count = positions.length / 3;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = Float32Array.from(positions);
    for (let v = 0; v < count; v += 1) {
      const adj = neighbours[v];
      if (locked[v] === 1 || adj === undefined || adj.size === 0) { continue; }
      // Pontos vistos pelo scanner recebem só um polimento leve; o resto segue a superfície vizinha.
      const lambda = 0.15 + 0.45 * (1 - (weights[v] ?? 0));
      for (let k = 0; k < 3; k += 1) {
        let sum = 0;
        for (const n of adj) { sum += positions[n * 3 + k] ?? 0; }
        const p = positions[v * 3 + k] ?? 0;
        next[v * 3 + k] = p + (sum / adj.size - p) * lambda;
      }
    }
    positions.set(next);
  }
}

/**
 * Mean angular deviation between a vertex normal and its neighbours' normals: high on rough,
 * heterogeneous surface (the scanner's sign of exposed cervical), near 0 on smooth enamel.
 * @param normals - Vertex normals.
 * @param neighbours - Vertex adjacency.
 * @returns Roughness per vertex, 0 (smooth) upwards.
 */
export function surfaceRoughness(normals: ArrayLike<number>, neighbours: ReadonlyArray<ReadonlySet<number>>): Float32Array {
  const out = new Float32Array(neighbours.length);
  neighbours.forEach((adj, v) => {
    if (adj.size === 0) { return; }
    let sum = 0;
    for (const n of adj) {
      const dot = (normals[v * 3] ?? 0) * (normals[n * 3] ?? 0) + (normals[v * 3 + 1] ?? 0) * (normals[n * 3 + 1] ?? 0) + (normals[v * 3 + 2] ?? 0) * (normals[n * 3 + 2] ?? 0);
      sum += Math.max(0, 1 - dot);
    }
    out[v] = sum / adj.size;
  });
  return out;
}

/**
 * Cervical shade weight (0 = pearl enamel, 1 = full cervical tone) for a crown or root vertex.
 * The band rises from the margin; rough surface inside the band deepens the tone.
 * @param heightAboveMargin - Vertex height above the cervical margin in mm (negative on the root).
 * @param crownHeight - Scanned crown height in mm.
 * @param roughness - Surface roughness from surfaceRoughness.
 * @returns Blend weight towards the cervical tone.
 */
export function cervicalWeight(heightAboveMargin: number, crownHeight: number, roughness: number): number {
  const band = Math.max(1.2, crownHeight * 0.24);
  if (heightAboveMargin < 0) { return 1 - smoothstep(0.3, 1.8, -heightAboveMargin); }
  const fade = 1 - smoothstep(band * 0.4, band, heightAboveMargin);
  return fade * (0.6 + 0.4 * clamp01(roughness / 0.08));
}

/**
 * Robust mesiodistal extent of the scanned crown: percentiles ignore stray neighbour fragments.
 * @param scan - Scanned crown positions.
 * @param axis - Coordinate index (0 x, 1 y, 2 z).
 * @param low - Lower percentile.
 * @param high - Upper percentile.
 * @returns Lower and upper value in mm.
 */
export function robustExtent(scan: ArrayLike<number>, axis: 0 | 1 | 2, low = 0.03, high = 0.97): [number, number] {
  const values: Array<number> = [];
  for (let i = axis; i < scan.length; i += 3) { values.push(scan[i] ?? 0); }
  if (values.length === 0) { return [0, 0]; }
  values.sort((a, b) => a - b);
  return [values[Math.floor((values.length - 1) * low)] ?? 0, values[Math.floor((values.length - 1) * high)] ?? 0];
}

/**
 * Window of scan points that may shape the crown: tight on a side touching a neighbour
 * (its shell must not stick to this tooth), relaxed on a free side (terminal tooth or gap).
 * @param extent - Robust mesiodistal extent of the scan crown.
 * @param mesialSign - +1 when the mesial neighbour lies towards +x, -1 otherwise.
 * @param mesialTouching - Mesial neighbour present.
 * @param distalTouching - Distal neighbour present.
 * @returns Allowed x range.
 */
export function moldWindow(extent: [number, number], mesialSign: 1 | -1, mesialTouching: boolean, distalTouching: boolean): MoldWindow {
  const tight = 0.1;
  const free = 0.8;
  const plusTouching = mesialSign === 1 ? mesialTouching : distalTouching;
  const minusTouching = mesialSign === 1 ? distalTouching : mesialTouching;
  return { minX: extent[0] - (minusTouching ? tight : free), maxX: extent[1] + (plusTouching ? tight : free) };
}

/**
 * Distance from each vertex to the nearest open edge of a surface (the crown's cervical rim).
 * @param positions - Vertex positions.
 * @param index - Triangle indices.
 * @param maxZ - Open edges above this height (thin incisal edges, cusp tips) are not the cervical rim.
 * @returns Euclidean distance in mm to the closest rim vertex (Infinity when the surface is closed).
 */
export function rimDistances(positions: ArrayLike<number>, index: ArrayLike<number>, maxZ = Number.POSITIVE_INFINITY): Float32Array {
  const uses = new Map<string, number>();
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = index[i + k] ?? 0;
      const b = index[i + ((k + 1) % 3)] ?? 0;
      const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  const rim = new Set<number>();
  for (const [key, count] of uses) {
    if (count !== 1) { continue; }
    for (const part of key.split(":")) {
      const v = Number(part);
      if ((positions[v * 3 + 2] ?? 0) <= maxZ) { rim.add(v); }
    }
  }
  const rimList = [...rim];
  const out = new Float32Array(positions.length / 3).fill(Number.POSITIVE_INFINITY);
  for (let v = 0; v < out.length; v += 1) {
    let best = Number.POSITIVE_INFINITY;
    for (const r of rimList) {
      const d = ((positions[v * 3] ?? 0) - (positions[r * 3] ?? 0)) ** 2 + ((positions[v * 3 + 1] ?? 0) - (positions[r * 3 + 1] ?? 0)) ** 2 + ((positions[v * 3 + 2] ?? 0) - (positions[r * 3 + 2] ?? 0)) ** 2;
      if (d < best) { best = d; }
    }
    out[v] = Math.sqrt(best);
  }
  return out;
}

/** Rim sits this far outside the root surface and this far below its own height, in mm. */
export const SEAM_OVERLAP = 0.04;
export const SEAM_DROP = 0.25;

/**
 * Closes the cemento-enamel junction: crown vertices near the cervical rim are drawn onto the root's
 * own surface, fully at the rim and fading out over `band`, so crown and root read as one piece.
 * The rim follows the curved junction, higher on the proximal faces of anterior teeth.
 * Mutates `positions`.
 * @param positions - Crown vertex positions in the tooth frame.
 * @param normals - Crown vertex normals.
 * @param root - Root vertex positions near the junction.
 * @param centre - Point inside the tooth at the junction height.
 * @param band - Distance in mm from the rim over which the blend fades.
 * @param rim - Distance of each crown vertex to the cervical rim (rimDistances).
 * @returns Number of crown vertices moved.
 */
export function seamToRoot(positions: Float32Array, normals: ArrayLike<number>, root: ArrayLike<number>, centre: Vec3, band: number, rim: ArrayLike<number>): number {
  const reach = Math.max(band * 1.5, 1.2);
  const grid = buildGrid(root, reach, { minX: Number.NEGATIVE_INFINITY, maxX: Number.POSITIVE_INFINITY });
  let moved = 0;
  for (let v = 0; v < positions.length / 3; v += 1) {
    const p: Vec3 = [positions[v * 3] ?? 0, positions[v * 3 + 1] ?? 0, positions[v * 3 + 2] ?? 0];
    const weight = 1 - smoothstep(0, band, rim[v] ?? Number.POSITIVE_INFINITY);
    if (weight <= 0) { continue; }
    const n: Vec3 = [normals[v * 3] ?? 0, normals[v * 3 + 1] ?? 0, 0];
    const hit = nearestSameSide(grid, p, n, centre, reach * reach);
    if (hit === null) { continue; }
    // O contorno encosta na raiz e a borda desce um pouco por fora dela: a junção fica coberta, sem fresta.
    const rx = (grid.points[hit.index] ?? p[0]) - centre[0];
    const ry = (grid.points[hit.index + 1] ?? p[1]) - centre[1];
    const radial = Math.max(Math.hypot(rx, ry), 1e-6);
    const tx = centre[0] + rx * (1 + SEAM_OVERLAP / radial);
    const ty = centre[1] + ry * (1 + SEAM_OVERLAP / radial);
    positions[v * 3] = p[0] + (tx - p[0]) * weight;
    positions[v * 3 + 1] = p[1] + (ty - p[1]) * weight;
    positions[v * 3 + 2] = p[2] - SEAM_DROP * weight * weight;
    moved += 1;
  }
  return moved;
}

/**
 * Spatial index answering "how far is the nearest point", within `cell` (farther returns Infinity).
 * @param points - xyz triples.
 * @param cell - Search radius and grid cell size.
 * @returns Distance query.
 */
export function distanceIndex(points: ArrayLike<number>, cell: number): (p: Vec3) => number {
  const grid = buildGrid(points, cell, { minX: Number.NEGATIVE_INFINITY, maxX: Number.POSITIVE_INFINITY });
  return (p: Vec3): number => {
    const gx = Math.floor(p[0] / cell);
    const gy = Math.floor(p[1] / cell);
    const gz = Math.floor(p[2] / cell);
    let best = Number.POSITIVE_INFINITY;
    for (const [dx, dy, dz] of OFFSETS) {
      for (const i of grid.buckets.get(cellKey(gx + dx, gy + dy, gz + dz)) ?? []) {
        best = Math.min(best, ((grid.points[i] ?? 0) - p[0]) ** 2 + ((grid.points[i + 1] ?? 0) - p[1]) ** 2 + ((grid.points[i + 2] ?? 0) - p[2]) ** 2);
      }
    }
    return Math.sqrt(best);
  };
}
```

## src/components/odontogram/AtlasCrownFill.tsx

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { BufferAttribute, BufferGeometry, Color, MeshPhysicalMaterial, Vector3 } from "three";
import type { Object3D } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { PEARL } from "@/lib/tooth-render";
import { cervicalWeight, distanceIndex, robustExtent, moldToScan, rimDistances, seamToRoot, surfaceRoughness } from "@/lib/tooth-fill";
import { smoothAtlasSurface } from "@/lib/scan-surface-finish";
import type { MoldWindow } from "@/lib/tooth-fill";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh } from "./anatomy-materials";

/** Cervical tone: exposed root shows slightly brown, enamel and veneer stay pearl. */
export const CERVICAL_TONE = "#c9a273";

type Built = { crown: BufferGeometry; root: BufferGeometry | null; canal: BufferGeometry | null };

type Props = {
  tooth: number;
  /** Finished scan crown surface in the tooth frame. */
  scanGeometry: BufferGeometry;
  crownHeight: number;
  window: MoldWindow;
  canal: boolean;
  showRoot: boolean;
};

/** One molded tooth per finished scan surface: later clicks reuse it at once. */
const builtCache = new WeakMap<BufferGeometry, Built | null>();

type Soup = { positions: Array<number>; index: Array<number> };

function append(node: Object3D, soup: Soup, keep: (a: Vector3, b: Vector3, c: Vector3) => boolean): void {
  if (!isMesh(node)) { return; }
  const pos = node.geometry.getAttribute("position");
  const idx = node.geometry.getIndex();
  const tri = idx === null ? pos.count / 3 : idx.count / 3;
  const corners = [new Vector3(), new Vector3(), new Vector3()];
  for (let t = 0; t < tri; t += 1) {
    corners.forEach((corner, k) => {
      const vertex = idx === null ? t * 3 + k : idx.getX(t * 3 + k);
      corner.fromBufferAttribute(pos, vertex).applyMatrix4(node.matrixWorld);
    });
    const [a, b, c] = corners;
    if (a === undefined || b === undefined || c === undefined || !keep(a, b, c)) { continue; }
    for (const corner of corners) {
      soup.index.push(soup.positions.length / 3);
      soup.positions.push(corner.x, corner.y, corner.z);
    }
  }
}

function nameOf(node: Object3D): string {
  return node.name === "" ? node.parent?.name ?? "" : node.name;
}

function adjacency(geometry: BufferGeometry): Array<Set<number>> {
  const count = geometry.getAttribute("position").count;
  const out = Array.from({ length: count }, () => new Set<number>());
  const index = geometry.getIndex();
  if (index === null) { return out; }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    out[a]?.add(b); out[a]?.add(c); out[b]?.add(a); out[b]?.add(c); out[c]?.add(a); out[c]?.add(b);
  }
  return out;
}

function welded(soup: Soup, map: (p: Vector3) => void): BufferGeometry | null {
  if (soup.positions.length < 9) { return null; }
  const raw = new BufferGeometry();
  const p = new Vector3();
  const out = new Float32Array(soup.positions.length);
  for (let i = 0; i < soup.positions.length; i += 3) {
    p.set(soup.positions[i] ?? 0, soup.positions[i + 1] ?? 0, soup.positions[i + 2] ?? 0);
    map(p);
    out[i] = p.x; out[i + 1] = p.y; out[i + 2] = p.z;
  }
  raw.setAttribute("position", new BufferAttribute(out, 3));
  raw.setIndex(soup.index);
  const geometry = mergeVertices(raw, 1e-4);
  raw.dispose();
  geometry.computeVertexNormals();
  return geometry;
}

function paint(geometry: BufferGeometry, crownHeight: number, roughness: Float32Array | null, heights: Float32Array | null): void {
  const pos = geometry.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const enamel = new Color(PEARL);
  const cervical = new Color(CERVICAL_TONE);
  const mixed = new Color();
  for (let i = 0; i < pos.count; i += 1) {
    const w = cervicalWeight(heights?.[i] ?? pos.getZ(i), crownHeight, roughness?.[i] ?? 0);
    mixed.copy(enamel).lerp(cervical, w * 0.85);
    colors[i * 3] = mixed.r; colors[i * 3 + 1] = mixed.g; colors[i * 3 + 2] = mixed.b;
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
}

/**
 * Builds the whole tooth from the same-FDI atlas: crown outer enamel molded onto the patient's
 * scanned crown, root and canals continuing from the same cemento-enamel junction (no seam).
 * Tooth frame: x mesiodistal, y buccal, z towards the biting surface, margin at z = 0.
 * @param scene - Atlas tooth scene.
 * @param tooth - FDI number.
 * @param scanGeometry - Finished scan crown surface.
 * @param crownHeight - Scanned crown height in mm.
 * @param window - Mesiodistal window of scan points that may shape the crown.
 * @returns Crown, root and canal geometries, or null when the atlas has no enamel.
 */
export function buildAtlasTooth(scene: Object3D, tooth: number, scanGeometry: BufferGeometry, crownHeight: number, window: MoldWindow): Built | null {
  const object = scene.clone(true);
  object.applyMatrix4(toothPose(tooth));
  object.updateMatrixWorld(true);
  let hasRadicular = false;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  const v = new Vector3();
  object.traverse((node) => {
    if (!isMesh(node)) { return; }
    const name = nameOf(node);
    if (name.startsWith("dentin-radicular")) { hasRadicular = true; }
    if (!name.startsWith("enamel")) { return; }
    const pos = node.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z);
    }
  });
  if (!Number.isFinite(minY) || maxY - minY < 1e-6) { return null; }
  const cej = minY;
  const atlasHeight = maxY - minY;
  const acx = (minX + maxX) / 2;
  const acz = (minZ + maxZ) / 2;
  // Ponto interno da coroa: separa a superfície externa do esmalte da interna (lado da dentina).
  const inner = new Vector3(acx, cej + atlasHeight * 0.3, acz);

  const scanPos = scanGeometry.getAttribute("position").array;
  const [x0, x1] = robustExtent(scanPos, 0);
  // Vestíbulo-lingual pelo terço médio da coroa: restos de gengiva no colo não deslocam o dente.
  const middle: Array<number> = [];
  for (let i = 0; i < scanPos.length; i += 3) {
    const z = scanPos[i + 2] ?? 0;
    if (z > crownHeight * 0.25 && z < crownHeight * 0.75) { middle.push(scanPos[i] ?? 0, scanPos[i + 1] ?? 0, z); }
  }
  const [y0, y1] = robustExtent(middle.length >= 30 ? middle : Array.from(scanPos), 1, 0.04, 0.96);
  const sx = (Math.min(x1, window.maxX) - Math.max(x0, window.minX)) / Math.max(maxX - minX, 1e-6);
  const sy = (y1 - y0) / Math.max(maxZ - minZ, 1e-6);
  const sz = crownHeight / atlasHeight;
  const cx = (Math.min(x1, window.maxX) + Math.max(x0, window.minX)) / 2;
  const cy = (y0 + y1) / 2;
  // Atlas: coroa em +Y, vestibular em +Z, x = coroa × vestibular; referencial do dente: x = vestibular × coroa.
  const toFrame = (p: Vector3): void => { p.set(cx - (p.x - acx) * sx, cy + (p.z - acz) * sy, (p.y - cej) * sz); };

  const crownSoup: Soup = { positions: [], index: [] };
  const rootSoup: Soup = { positions: [], index: [] };
  const canalSoup: Soup = { positions: [], index: [] };
  const edgeA = new Vector3();
  const edgeB = new Vector3();
  // A raiz sobe por dentro da coroa: nos anteriores a junção é curva e mais alta nas faces proximais.
  const rootTop = cej + atlasHeight * 0.45;
  // Face interna do esmalte assenta sobre a dentina coronária; a externa fica afastada dela.
  const dentin: Array<number> = [];
  object.traverse((node) => {
    if (!isMesh(node) || !nameOf(node).startsWith("dentin-coronal")) { return; }
    const pos = node.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 1) { v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld); dentin.push(v.x, v.y, v.z); }
  });
  const nearDentin = distanceIndex(dentin, atlasHeight * 0.1);
  const outerThreshold = atlasHeight * 0.05;
  object.traverse((node) => {
    const name = nameOf(node);
    if (name.startsWith("enamel")) {
      append(node, crownSoup, (a, b, c) => {
        const normal = edgeA.subVectors(b, a).cross(edgeB.subVectors(c, a));
        const mid = new Vector3().add(a).add(b).add(c).divideScalar(3);
        if (dentin.length > 0 && nearDentin([mid.x, mid.y, mid.z]) > outerThreshold) { return true; }
        return normal.dot(mid.sub(inner)) > 0;
      });
    } else if (hasRadicular ? name.startsWith("dentin-radicular") : name.startsWith("cementum")) {
      append(node, rootSoup, (a, b, c) => Math.min(a.y, b.y, c.y) < rootTop);
    } else if (name.startsWith("pulp") || name.startsWith("canal")) {
      append(node, canalSoup, () => true);
    }
  });

  const crown = welded(crownSoup, toFrame);
  if (crown === null) { return null; }
  const normals = crown.getAttribute("normal").array;
  const neighbours = adjacency(crown);
  const positions = Float32Array.from(crown.getAttribute("position").array);
  const count = positions.length / 3;
  // moldToScan pins the cervical <= 0.15 mm and palatal ny < -0.25 throughout
  // smoothing/relaxation; seamToRoot below remains the explicit anatomical seal.
  moldToScan(positions, normals, neighbours, new Uint8Array(count).fill(1), scanPos, {
    full: 0.35,
    reach: 1.6,
    neckFade: 0.6,
    baseZ: 0,
    centre: [cx, cy, crownHeight * 0.35],
    window,
  });
  let rootTopZ = Number.NEGATIVE_INFINITY;
  for (let i = 1; i < rootSoup.positions.length; i += 3) { rootTopZ = Math.max(rootTopZ, ((rootSoup.positions[i] ?? 0) - cej) * sz); }
  // A raiz entra um pouco na coroa: o colo nunca mostra um vão entre as duas.
  const lift = Number.isFinite(rootTopZ) ? Math.max(0, 0.45 - rootTopZ) : 0;
  const weldedRoot = welded(rootSoup, (p) => { toFrame(p); p.z += lift; });
  const root = weldedRoot === null ? null : smoothAtlasSurface(weldedRoot);
  weldedRoot?.dispose();
  let rimHeights: Float32Array | null = null;
  if (root !== null) {
    // Colo fechado: a borda da coroa encosta na superfície da própria raiz, sem degrau nem faixa aberta.
    const rootPos = root.getAttribute("position").array;
    const index = crown.getIndex();
    const rim = rimDistances(positions, index === null ? [] : index.array, crownHeight * 0.55);
    let rimTop = 0;
    rim.forEach((distance, vertex) => { if (distance === 0) { rimTop = Math.max(rimTop, positions[vertex * 3 + 2] ?? 0); } });
    const neck: Array<number> = [];
    for (let i = 0; i < rootPos.length; i += 3) {
      const z = rootPos[i + 2] ?? 0;
      if (z > -0.5 && z < rimTop + 0.5) { neck.push(rootPos[i] ?? 0, rootPos[i + 1] ?? 0, z); }
    }
    seamToRoot(positions, normals, neck, [cx, cy, 0], 0.9, rim);
    // A faixa cervical acompanha a junção curva, não um plano reto.
    rimHeights = rim.map((distance) => (Number.isFinite(distance) ? distance : crownHeight));
    paint(root, crownHeight, null, null);
  }
  crown.setAttribute("position", new BufferAttribute(positions, 3));
  crown.computeVertexNormals();
  paint(crown, crownHeight, surfaceRoughness(crown.getAttribute("normal").array, neighbours), rimHeights);
  crown.computeBoundingSphere();
  const canal = welded(canalSoup, toFrame);
  return { crown, root, canal };
}

/**
 * Builds the molded tooth once per finished scan surface; later calls (panel or STL export) reuse it.
 * @param scene - Atlas tooth scene.
 * @param tooth - FDI number.
 * @param scanGeometry - Finished scan crown surface.
 * @param crownHeight - Scanned crown height in mm.
 * @param window - Mesiodistal window of scan points that may shape the crown.
 * @returns Crown, root and canal geometries, or null.
 */
export function cachedAtlasTooth(scene: Object3D, tooth: number, scanGeometry: BufferGeometry, crownHeight: number, window: MoldWindow): Built | null {
  const cached = builtCache.get(scanGeometry);
  if (cached !== undefined) { return cached; }
  const result = buildAtlasTooth(scene, tooth, scanGeometry, crownHeight, window);
  builtCache.set(scanGeometry, result);
  return result;
}

/**
 * Whole tooth of the same FDI number completed from anatomy: the crown follows the patient's scan
 * where it was captured, the rest (proximal walls, cervical, root, canals) continues the same atlas
 * tooth without a seam. Cervical shows a slightly brown tone; enamel and veneer stay pearl.
 * @param props - Scan, tooth, finished scan surface, crown height, mold window and view flags.
 * @param props.tooth - FDI tooth number.
 * @param props.scanGeometry - Finished scan crown surface in the tooth frame.
 * @param props.crownHeight - Scanned crown height in mm.
 * @param props.window - Scan points allowed to shape the crown.
 * @param props.canal - Whether the canal view is on.
 * @param props.showRoot - False when an implant replaces the root.
 * @returns The molded tooth meshes.
 */
export function AtlasCrownFill({ tooth, scanGeometry, crownHeight, window, canal, showRoot }: Props): ReactNode {
  const gltf = useGLTF(toothModelUrl(tooth) ?? "");
  const built = useMemo(() => cachedAtlasTooth(gltf.scene, tooth, scanGeometry, crownHeight, window), [gltf, tooth, scanGeometry, crownHeight, window]);
  const materials = useMemo(() => {
    const see = { transparent: canal, opacity: canal ? 0.34 : 1, depthWrite: !canal };
    return {
      crown: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.14, sheen: 0.3, ...see }),
      root: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, ...see }),
      canal: new MeshPhysicalMaterial({ color: new Color("#c23b48"), roughness: 0.35, emissive: new Color("#5a0d14"), emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }),
    };
  }, [canal]);
  useEffect(() => () => { for (const material of Object.values(materials)) { material.dispose(); } }, [materials]);
  if (built === null) { return null; }
  return <group>
    <mesh name={`filled-crown-${String(tooth)}`} geometry={built.crown} material={materials.crown} renderOrder={2} />
    {showRoot && built.root !== null ? <mesh geometry={built.root} material={materials.root} renderOrder={1} /> : null}
    {showRoot && canal && built.canal !== null ? <mesh geometry={built.canal} material={materials.canal} renderOrder={3} /> : null}
  </group>;
}
```

## src/lib/implant-geometry.ts

```typescript
import { LatheGeometry, Vector2 } from "three";
import type { BufferGeometry } from "three";

const PITCH = 0.6;

/**
 * Builds the osseous fixture in millimetres with the platform at Y=0.
 * Tilt is baked before clipping the platform, so no threaded vertex enters Y>0.
 * @param form - Catalog fixture form.
 * @param diameter - Fixture diameter in millimetres.
 * @param length - Fixture length in millimetres.
 * @param tilt - Signed tilt in radians.
 * @returns Fixture geometry entirely on the osseous side of the platform.
 */
export function implantFixtureGeometry(form: string, diameter: number, length: number, tilt: number): BufferGeometry {
  const radius = diameter / 2;
  const points: Array<Vector2> = [new Vector2(0, -length), new Vector2(radius * 0.42, -length)];
  if (form === "basal") {
    for (let y = -length; y < 0; y += 0.2) {
      const disc = Math.abs(y + length * 0.8) < 0.35 || Math.abs(y + length * 0.55) < 0.35;
      points.push(new Vector2(disc ? radius : radius * 0.42, y));
    }
  } else {
    for (let y = -length + 0.4; y < -0.3; y += PITCH / 2) {
      const progress = (y + length) / length;
      const core = form === "conico" ? radius * (0.58 + 0.28 * progress) : radius * 0.8;
      const thread = form === "conico" ? radius * (0.7 + 0.3 * progress) : radius;
      points.push(new Vector2(core, y), new Vector2(core + (thread - core) * 0.7, y + PITCH * 0.15), new Vector2(thread, y + PITCH * 0.25), new Vector2(core + (thread - core) * 0.7, y + PITCH * 0.35));
    }
  }
  points.push(new Vector2(radius * 0.9, -0.3), new Vector2(radius * 0.96, -0.12), new Vector2(radius * 0.92, 0), new Vector2(0, 0));
  const geometry = new LatheGeometry(points, 128).rotateZ(tilt);
  const position = geometry.getAttribute("position");
  for (let v = 0; v < position.count; v += 1) { position.setY(v, Math.min(0, position.getY(v))); }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Circular at the fixture, elliptical at the crown: no global scaling of the titanium screw.
 * @param platformRadius - Fixture neck radius in millimetres.
 * @param height - Transmucosal height in millimetres.
 * @param radii - Crown half-width and half-depth in the implant's X/Z plane.
 * @returns Closed emergence collar with the crown's elliptical proportions.
 */
export function implantCollarGeometry(platformRadius: number, height: number, radii: readonly [number, number]): BufferGeometry {
  const mean = Math.sqrt(radii[0] * radii[1]);
  const points: Array<Vector2> = [new Vector2(0, 0)];
  for (let i = 0; i <= 16; i += 1) {
    const t = i / 16;
    const flare = t * t * (3 - 2 * t) * 0.35 + t * t * 0.65;
    points.push(new Vector2(platformRadius + (mean - platformRadius) * flare, t * height));
  }
  points.push(new Vector2(0, height));
  const geometry = new LatheGeometry(points, 96);
  const position = geometry.getAttribute("position");
  for (let v = 0; v < position.count; v += 1) {
    const t = height > 0 ? position.getY(v) / height : 0;
    const flare = t * t * (3 - 2 * t) * 0.35 + t * t * 0.65;
    const radius = platformRadius + (mean - platformRadius) * flare;
    position.setX(v, position.getX(v) * (platformRadius + (radii[0] - platformRadius) * flare) / radius);
    position.setZ(v, position.getZ(v) * (platformRadius + (radii[1] - platformRadius) * flare) / radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}
```

## src/lib/implant-placement.ts

```typescript
import { crownSize, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { Quaternion, Vector3 } from "three";
import { robustExtent } from "@/lib/tooth-fill";

export type ImplantJaw = "upper" | "lower";

/**
 * @param tooth - FDI tooth number.
 * @returns The jaw that owns the implant; placing one never changes the opposite jaw.
 */
export function implantJaw(tooth: number): ImplantJaw {
  return Math.floor(tooth / 10) <= 2 ? "upper" : "lower";
}

/**
 * A crowned implant keeps the original crown visible. Without a crown, the original tooth is
 * treated as extracted. No coordinates or tooth geometry are changed by this state transition.
 * @param extracted - Teeth currently hidden from the arch.
 * @param tooth - FDI tooth receiving the implant.
 * @param crown - Whether the original crown remains visible.
 * @returns Updated extraction state without changing any tooth coordinates.
 */
export function extractionAfterImplant(extracted: ReadonlyArray<number>, tooth: number, crown: boolean): Array<number> {
  const without = extracted.filter((id) => id !== tooth);
  if (crown) { return without; }
  return without.includes(tooth) ? without : [...without, tooth].toSorted((a, b) => a - b);
}

/**
 * @param implants - Implants placed in either jaw.
 * @param jaw - Jaw being rendered.
 * @param manual - Whether the dentist explicitly selected Raízes.
 * @returns Transparency only for the affected jaw, unless Raízes was requested.
 */
export function implantXray(implants: Readonly<Record<number, PlacedImplant>>, jaw: ImplantJaw, manual: boolean): boolean {
  if (manual) { return true; }
  return Object.keys(implants).some((key) => implantJaw(Number(key)) === jaw);
}

/**
 * Closed crowns hide their internal connection; open crowns use a fixed translucent value.
 * @param open - Whether Coroa vazada is selected.
 * @returns One for closed crowns or 0.24 for open crowns.
 */
export function implantCrownOpacity(open: boolean): number {
  return open ? 0.24 : 1;
}

/**
 * Placing an implant never makes the gingiva transparent automatically; only Raízes does that.
 * @param manual - Whether the dentist explicitly selected Raízes.
 * @returns Whether gingival tissue is transparent.
 */
export function implantGingivaXray(manual: boolean): boolean {
  return manual;
}

export type ImplantConnection = {
  fixtureBottom: number;
  fixtureTop: number;
  abutmentBottom: number;
  abutmentTop: number;
  crownHeight: number;
};

/**
 * Millimetres relative to the cervical platform. The fixture goes into the bone (-Y); the short
 * connection enters the unchanged crown (+Y) and always ends below its incisal/occlusal surface.
 * @param tooth - FDI tooth number.
 * @param typeId - Chosen implant type.
 * @returns Fixture and connection limits relative to the cervical platform.
 */
export function implantConnection(tooth: number, typeId: string): ImplantConnection | null {
  const type = implantTypes.find((candidate) => candidate.id === typeId);
  if (type === undefined) { return null; }
  const crownHeight = crownSize(tooth).height;
  return {
    fixtureBottom: -type.length,
    fixtureTop: 0,
    abutmentBottom: 0,
    abutmentTop: Math.min(2.2, crownHeight * 0.24),
    crownHeight,
  };
}

/**
 * @param tooth - FDI tooth number.
 * @returns Tilt direction for angled fixtures: patient's right quadrants (1, 4) tilt to -1.
 */
export function implantSide(tooth: number): number {
  const quadrant = Math.floor(tooth / 10);
  return quadrant === 1 || quadrant === 4 ? -1 : 1;
}

export type Point3 = readonly [number, number, number];
export type CrownEmergenceOutline = { center: Point3; radii: readonly [number, number] };

export type CervicalSeat = {
  /** Centre of the curved cemento-enamel junction (CEJ), in model units. */
  center: Point3;
  /** Unit long axis through the crown, pointing from the CEJ to the occlusal/incisal surface. */
  axis: Point3;
  /** Median CEJ radius around the axis, in model units. */
  radius: number;
};

/** Bone-level platform depth below the CEJ: biologic width keeps the crown margin at the gingiva. */
export const PLATFORM_BELOW_CEJ_MM = 2;

export type AnatomicalImplantSeat = {
  /** Bone-level platform in the crown's coordinate system. */
  platform: Point3;
  /** Unit axis from the CEJ towards the crown. */
  axis: Point3;
  /** Emergence radius in millimetres, matched to the crown's cervical outline. */
  emergenceRadiusMm: number;
  /** Half-width and half-depth in the implant's local X/Z plane. */
  emergenceRadiiMm: readonly [number, number];
};

/**
 * Seats an implant from a reviewed cervical frame. Used directly when a surface scan has been
 * reconstructed, because an open STL shell does not contain a complete enamel CEJ to sample.
 * @param center - Cervical centre in the destination coordinate system.
 * @param direction - Unit or non-unit axis from the gingiva towards the crown.
 * @param cervicalRadius - Reviewed cervical radius in the same units as the centre.
 * @param unitsPerMm - Coordinate units per millimetre; STL scans normally use 1.
 * @returns Platform, axis and emergence size, or null for invalid dimensions.
 */
export function implantSeatFromCervical(center: Point3, direction: Point3, cervicalRadius: number, unitsPerMm = 1): AnatomicalImplantSeat | null {
  const valid = [...center, ...direction, cervicalRadius, unitsPerMm].every((value) => Number.isFinite(value));
  if (!valid || cervicalRadius <= 0 || unitsPerMm <= 0 || Math.hypot(...direction) < 1e-9) { return null; }
  const axis = unit(direction);
  return {
    platform: [
      center[0] - axis[0] * PLATFORM_BELOW_CEJ_MM * unitsPerMm,
      center[1] - axis[1] * PLATFORM_BELOW_CEJ_MM * unitsPerMm,
      center[2] - axis[2] * PLATFORM_BELOW_CEJ_MM * unitsPerMm,
    ],
    axis,
    emergenceRadiusMm: (cervicalRadius / unitsPerMm) * 0.94,
    emergenceRadiiMm: [(cervicalRadius / unitsPerMm) * 0.94, (cervicalRadius / unitsPerMm) * 0.94],
  };
}

/**
 * Seats a complete atlas crown by its own cervical rim, in the same coordinate system as the input.
 * @param positions - Crown xyz triples; original coordinates remain unchanged.
 * @param guess - Approximate axis from the gingiva towards the biting surface.
 * @param unitsPerMm - Coordinate units per millimetre; STL scans normally use 1.
 * @returns Platform, axis and emergence size, or null for an insufficient crown.
 */
export function implantSeatFromCrown(positions: ArrayLike<number>, guess: Point3, unitsPerMm = 1): AnatomicalImplantSeat | null {
  if (positions.length < 36 || positions.length % 3 !== 0 || !Number.isFinite(unitsPerMm) || unitsPerMm <= 0) { return null; }
  const points: Array<Point3> = [];
  const vertexCount = positions.length / 3;
  const step = Math.max(1, Math.floor(vertexCount / 4000));
  for (let vertex = 0; vertex < vertexCount; vertex += step) {
    const offset = vertex * 3;
    const point: Point3 = [positions[offset] ?? 0, positions[offset + 1] ?? 0, positions[offset + 2] ?? 0];
    if (point.every((value) => Number.isFinite(value))) { points.push(point); }
  }
  const seat = cervicalSeat(points, guess);
  if (seat === null) { return null; }
  const result = implantSeatFromCervical(seat.center, seat.axis, seat.radius, unitsPerMm);
  if (result === null) { return null; }
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...seat.axis)).invert();
  const local: Array<number> = [];
  for (const point of cervicalRim(points, mean(points), seat.axis)) {
    const p = new Vector3(...point).sub(new Vector3(...seat.center)).applyQuaternion(turn);
    local.push(p.x / unitsPerMm, p.z / unitsPerMm, 0);
  }
  return { ...result, emergenceRadiiMm: crownEmergenceRadii(local, 0) };
}

/**
 * Uses robust cervical-band extents, not a circular average of crown width and depth.
 * @param positions - Crown triples with X mesiodistal, Y buccal and Z towards the crown.
 * @param height - Crown height above normalized cervical zero, in millimetres.
 * @returns Cervical half-width and half-depth, with a small inset into the crown.
 */
export function crownEmergenceRadii(positions: ArrayLike<number>, height: number): readonly [number, number] {
  return crownEmergenceOutline(positions, height).radii;
}

/**
 * Keeps the emergence centred on the same cervical band that supplies its two radii.
 * @param positions - Normalized crown positions in the tooth frame.
 * @param height - Crown height in millimetres.
 * @returns Cervical centre and independent half-width/half-depth.
 */
export function crownEmergenceOutline(positions: ArrayLike<number>, height: number): CrownEmergenceOutline {
  const band: Array<number> = [];
  for (let i = 0; i < positions.length; i += 3) {
    if ((positions[i + 2] ?? 0) <= Math.max(0.15, height * 0.25)) { band.push(positions[i] ?? 0, positions[i + 1] ?? 0, positions[i + 2] ?? 0); }
  }
  const source = band.length >= 9 ? band : positions;
  const x = robustExtent(source, 0, 0.02, 0.98);
  const y = robustExtent(source, 1, 0.02, 0.98);
  return { center: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, 0], radii: [Math.max(0.1, (x[1] - x[0]) * 0.47), Math.max(0.1, (y[1] - y[0]) * 0.47)] };
}

const dot = (a: Point3, b: Point3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function unit(v: Point3): Point3 {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length === 0 ? [0, 1, 0] : [v[0] / length, v[1] / length, v[2] / length];
}

function mean(points: ReadonlyArray<Point3>): Point3 {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of points) { x += p[0]; y += p[1]; z += p[2]; }
  const n = Math.max(points.length, 1);
  return [x / n, y / n, z / n];
}

/**
 * Finds where the real crown meets the gingiva, from the tooth's own enamel vertices: the CEJ rim is the
 * enamel band nearest the root, and the crown axis runs from the rim centre to the enamel centroid. The
 * implant is then seated from the tooth's anatomy instead of a fixed root length, which misplaced molars.
 * @param enamel - Enamel vertices of one tooth.
 * @param guess - Approximate long axis pointing to the crown.
 * @returns CEJ centre, refined crown axis and CEJ radius, or null without enough vertices.
 */
export function cervicalSeat(enamel: ReadonlyArray<Point3>, guess: Point3): CervicalSeat | null {
  if (enamel.length < 12) { return null; }
  const centroid = mean(enamel);
  let axis = unit(guess);
  let center: Point3 = centroid;
  for (let pass = 0; pass < 4; pass += 1) {
    center = mean(cervicalRim(enamel, centroid, axis));
    const toCrown = unit([centroid[0] - center[0], centroid[1] - center[1], centroid[2] - center[2]]);
    // Blend with the anatomical guess so an asymmetric molar crown cannot tip the axis sideways.
    const g = unit(guess);
    axis = unit([toCrown[0] * 2 + g[0], toCrown[1] * 2 + g[1], toCrown[2] * 2 + g[2]]);
  }
  const rim = cervicalRim(enamel, centroid, axis);
  center = mean(rim);
  const radii = rim.map((p) => {
    const d: Point3 = [p[0] - center[0], p[1] - center[1], p[2] - center[2]];
    const along = dot(d, axis);
    return Math.hypot(d[0] - axis[0] * along, d[1] - axis[1] * along, d[2] - axis[2] * along);
  }).toSorted((a, b) => a - b);
  return { center, axis, radius: radii[Math.floor(radii.length / 2)] ?? 0 };
}

const SECTORS = 24;

// The curved CEJ: the most apical enamel vertex in each angular sector around the axis.
function cervicalRim(enamel: ReadonlyArray<Point3>, centroid: Point3, axis: Point3): Array<Point3> {
  const helper: Point3 = Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
  const along = dot(helper, axis);
  const u = unit([helper[0] - axis[0] * along, helper[1] - axis[1] * along, helper[2] - axis[2] * along]);
  const v: Point3 = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]];
  const lowest: Array<{ h: number; p: Point3 } | null> = Array.from({ length: SECTORS }, () => null);
  for (const p of enamel) {
    const d: Point3 = [p[0] - centroid[0], p[1] - centroid[1], p[2] - centroid[2]];
    const sector = Math.floor(((Math.atan2(dot(d, v), dot(d, u)) + Math.PI) / (Math.PI * 2)) * SECTORS) % SECTORS;
    const h = dot(d, axis);
    const best = lowest[sector];
    if (best === null || best === undefined || h < best.h) { lowest[sector] = { h, p }; }
  }
  return lowest.flatMap((entry) => (entry === null ? [] : [entry.p]));
}
```

## src/components/odontogram/Implant3D.tsx

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { MathUtils } from "three";
import { implantCollarGeometry, implantFixtureGeometry } from "@/lib/implant-geometry";
import { implantConnection } from "@/lib/implant-placement";
import { implantMaterials, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

export type Emergence = { heightMm: number; radiusMm: number; radiiMm?: readonly [number, number] };

type ImplantProps = { implant: PlacedImplant; tooth: number; side: number; emergence?: Emergence | null };

/**
 * Only the fixture and its internal connection are drawn. The patient's/atlas crown is rendered
 * separately and is never replaced or scaled here. All parts use normal depth testing: the fixture shows
 * only through the transparent tissue of the implanted jaw and never in front of the crown.
 * @param props - Chosen implant, FDI tooth and side for tilted fixtures.
 * @returns The fixture and its internal connection, without a generated crown.
 */
export function Implant3D(props: ImplantProps): ReactNode {
  const { implant, tooth, side } = props;
  const emergence = props.emergence ?? null;
  const type = implantTypes.find((candidate) => candidate.id === implant.type);
  const material = implantMaterials.find((candidate) => candidate.id === implant.material);
  const connection = implantConnection(tooth, implant.type);
  const fixture = useMemo(
    () => type === undefined ? null : implantFixtureGeometry(type.form, type.diameter, type.length, MathUtils.degToRad(type.tilt) * side),
    [type, side],
  );
  const collar = useMemo(
    () => (type === undefined || emergence === null ? null : implantCollarGeometry(type.diameter * 0.46, emergence.heightMm, emergence.radiiMm ?? [emergence.radiusMm, emergence.radiusMm])),
    [type, emergence?.heightMm, emergence?.radiusMm, emergence?.radiiMm?.[0], emergence?.radiiMm?.[1]],
  );
  useEffect(() => () => { fixture?.dispose(); collar?.dispose(); }, [fixture, collar]);
  if (type === undefined || material === undefined || connection === null || fixture === null) { return null; }
  const surface = {
    color: material.color,
    metalness: material.metal ? 0.95 : 0,
    roughness: material.metal ? 0.22 : 0.18,
    clearcoat: material.metal ? 0.6 : 1,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.4,
  };
  const tilt = MathUtils.degToRad(type.tilt) * side;
  const base = emergence?.heightMm ?? 0;
  const abutmentHeight = connection.abutmentTop + base;
  return (
    <group name={`implant-${String(tooth)}`}>
      <group name="implant-fixture">
        {type.form === "subperiosteo" ? (
          <group rotation={[0, 0, tilt]}>
            <mesh position={[0, -1.5, 0]}><cylinderGeometry args={[1.2, 1.5, 3, 64]} /><meshPhysicalMaterial {...surface} /></mesh>
            {[-2.5, 2.5].map((x) => <group key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><mesh rotation={[0, 0, Math.PI]}><torusGeometry args={[4, 0.4, 24, 64, Math.PI]} /><meshPhysicalMaterial {...surface} /></mesh></group>)}
            <mesh position={[0, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 5.8, 32]} /><meshPhysicalMaterial {...surface} /></mesh>
          </group>
        ) : <mesh geometry={fixture}><meshPhysicalMaterial {...surface} /></mesh>}
      </group>
      <mesh name="implant-connection" position={[0, abutmentHeight / 2, 0]}>
        <cylinderGeometry args={[type.diameter * 0.28, type.diameter * 0.4, abutmentHeight, 64]} />
        <meshPhysicalMaterial {...surface} />
      </mesh>
      {collar === null ? null : <mesh name="implant-emergence" geometry={collar}><meshPhysicalMaterial color="#efe9dc" roughness={0.3} clearcoat={1} clearcoatRoughness={0.2} /></mesh>}
      {implant.crown ? <group name="implant-retention-screw">
        <mesh position={[0, abutmentHeight - 0.2, 0]}><cylinderGeometry args={[0.42, 0.42, 1.25, 48]} /><meshPhysicalMaterial {...surface} /></mesh>
        <mesh position={[0, abutmentHeight + 0.45, 0]}><cylinderGeometry args={[0.62, 0.62, 0.34, 6]} /><meshPhysicalMaterial {...surface} roughness={0.16} /></mesh>
        {[-0.62, -0.38, -0.14].map((y) => <mesh key={y} position={[0, abutmentHeight + y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.45, 0.08, 12, 48]} /><meshPhysicalMaterial {...surface} /></mesh>)}
      </group> : null}
    </group>
  );
}
```

## src/components/odontogram/RealToothViewer.tsx

```tsx
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils, Quaternion, Vector3 } from "three";
import type { Group } from "three";
import { implantCrownOpacity, implantSide, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { AtlasRoot } from "./AtlasRoot";
import { AtlasCrownFill } from "./AtlasCrownFill";
import { preparedTooth, useScanImplantSeat, useScanVeneer, windowFor } from "./filled-tooth";
import { Implant3D } from "./Implant3D";
import type { PlacedImplant } from "@/lib/implants";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { nearestToothView, PEARL, TOOTH_VIEWS, toothViewPlanKey } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";
import { veneerProfile } from "@/lib/scan-restorations";
import type { VeneerProfileId } from "@/lib/scan-restorations";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; zoom: number; layers: boolean; onLayers: (layers: boolean) => void; crownOpen: boolean; reducedMotion: boolean; token?: string | null; implant?: PlacedImplant | undefined; veneer?: VeneerProfileId | undefined };
type Capture = { run: () => Array<string> };

const FIT = 4.6;

function Spin({ scan, tooth, yaw, pitch, implant, canal, crownOpen, capture, veneer: veneerId }: Props & { canal: boolean; capture: { current: Capture | null } }): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera, invalidate } = useThree();
  const body = scan.bodies.get(tooth);
  const prepared = useMemo(() => body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame), [body, scan, tooth]);
  const crown = prepared?.crown ?? null;
  const finish = prepared?.finish ?? null;
  const seat = useScanImplantSeat(scan, tooth);
  const moldArea = useMemo(() => (body === undefined || finish === null ? null : windowFor(scan, tooth, body.solid.frame, finish.geometry)), [body, finish, scan, tooth]);
  const filled = !crownOpen && moldArea !== null;
  const veneer = useScanVeneer(scan, tooth, veneerId === undefined ? undefined : veneerProfile(veneerId).thicknessMm);
  useEffect(() => {
    capture.current = {
      run: () => {
        const g = group.current;
        if (g === null) { return []; }
        const saved = [g.rotation.x, g.rotation.y];
        const shots = TOOTH_VIEWS.map((v) => { g.rotation.set(MathUtils.degToRad(v.pitch), MathUtils.degToRad(v.yaw), 0); gl.render(scene, camera); return gl.domElement.toDataURL("image/png"); });
        g.rotation.set(saved[0] ?? 0, saved[1] ?? 0, 0);
        invalidate();
        return shots;
      },
    };
    return () => { capture.current = null; };
  }, [gl, scene, camera, capture, invalidate]);
  if (body === undefined || crown === null || finish === null) { return null; }
  const { rootLength, cervicalRadius } = body.solid;
  const shownRoot = rootLength * 1.6;
  const scale = FIT / (crown.height + shownRoot);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
    <group scale={scale} rotation={[0, Math.PI, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-crown.axis[0], -crown.axis[1], (shownRoot - crown.height) / 2]}>
          {implant?.crown === false ? null : filled && moldArea !== null ? (
            <Suspense fallback={<mesh geometry={finish.geometry}><meshPhysicalMaterial color={PEARL} roughness={0.3} side={DoubleSide} /></mesh>}>
              <AtlasCrownFill tooth={tooth} scanGeometry={finish.geometry} crownHeight={crown.height} window={moldArea} canal={canal} showRoot={implant === undefined} />
            </Suspense>
          ) : (
            <mesh geometry={finish.geometry} renderOrder={2}>
              <meshPhysicalMaterial color={PEARL} roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.18} sheen={0.3} side={DoubleSide} transparent={canal || crownOpen} opacity={canal ? 0.42 : implantCrownOpacity(crownOpen)} depthWrite={!canal && !crownOpen} />
            </mesh>
          )}
          {veneer === null || implant?.crown === false ? null : <mesh name={`lente-isolada-${String(tooth)}`} geometry={veneer}><meshPhysicalMaterial color={PEARL} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh>}
          {implant === undefined
            ? (filled ? null : <Suspense fallback={null}><AtlasRoot tooth={tooth} neckRadius={cervicalRadius} axis={crown.axis} canal={canal} /></Suspense>)
            : seat === null ? null : <group name={`isolated-scan-implant-${String(tooth)}`} position={seat.platform} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...seat.axis))}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} emergence={implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null} /></group>}
        </group>
      </group>
    </group>
  </group>;
}

export default function RealToothViewer(props: Props): ReactNode {
  const capture = useRef<Capture | null>(null);
  const render = useServerFn(renderToothView);
  const [views, setViews] = useState<Map<string, { scan: JawScan; images: Array<string | null> }>>(new Map());
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const canal = props.layers;
  const total = TOOTH_VIEWS.length;
  const key = toothViewPlanKey(props.tooth, canal, props.crownOpen, props.implant ?? null, props.veneer ?? null);
  const cached = views.get(key);
  const set = cached?.scan === props.scan ? cached.images : undefined;
  const ready = set !== undefined && set.some((v) => v !== null);
  const current = set === undefined ? null : (set[nearestToothView(props.yaw, props.pitch)] ?? null);
  const token = props.token ?? null;
  const generate = async (): Promise<void> => {
    if (token === null || capture.current === null) { return; }
    const shots = capture.current.run();
    setError(null);
    setBusy(0);
    let done = 0;
    const results = await Promise.all(shots.map(async (image, i) => {
      try {
        const view = TOOTH_VIEWS[i];
        const r = await render({ data: { token, tooth: props.tooth, yaw: view?.yaw ?? 0, pitch: view?.pitch ?? 0, canal, image } });
        return r.image;
      } catch {
        return null;
      } finally {
        done += 1;
        setBusy(done);
      }
    }));
    setViews((prev) => new Map(prev).set(key, { scan: props.scan, images: results }));
    if (results.some((r) => r === null)) { setError(`${String(results.filter((r) => r === null).length)} de ${String(total)} vistas falharam. Renderize de novo.`); }
    setBusy(null);
    setShow3d(false);
  };
  return <div className="relative h-full w-full">
    <Canvas frameloop="demand" camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}><ZoomCamera zoom={props.zoom} /><StudioLights /><Spin {...props} canal={canal} capture={capture} /><Finish /></Canvas>
    {ready && !show3d && current !== null ? <img src={current} alt={`Dente ${props.tooth} renderizado`} className="pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ transform: `scale(${String(props.zoom)})` }} /> : null}
    {token === null ? null : <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
      <button type="button" className={canal ? "pax-well" : "pax-key"} aria-pressed={canal} disabled={busy !== null} onClick={() => { props.onLayers(!canal); }}>Canal</button>
      {busy === null ? <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" onClick={() => { void generate(); }}>{ready ? "Renderizar de novo" : `Renderizar ${String(total)} vistas`}</button> : <span className="pax-key" role="status">Renderizando {busy}/{total}…</span>}
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver renderizado" : "Ver 3D"}</button> : null}
    </div>}
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-2 text-center text-xs">{error}</p>}
  </div>;
}
```

## src/components/odontogram/SeatedImplant.tsx

```tsx
import { useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Quaternion, Vector3 } from "three";
import type { BufferAttribute, InterleavedBufferAttribute } from "three";
import { implantSeatFromCrown, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import type { PlacedImplant } from "@/lib/implants";
import { toothModelUrl } from "./anatomy-assets";
import { isMesh } from "./anatomy-materials";
import { Implant3D } from "./Implant3D";

const UP = new Vector3(0, 1, 0);

type SeatProps = {
  id: number;
  implant: PlacedImplant;
  /** Offset that moves anatomy coordinates into the jaw group (minus the hinge). */
  offset: Vector3;
  guessAxis: Vector3;
  unitsPerMm: number;
  side: number;
  showCrown: boolean;
};

function readPoints(position: BufferAttribute | InterleavedBufferAttribute, out: Array<number>, apply: (v: Vector3) => Vector3): void {
  const v = new Vector3();
  const step = Math.max(1, Math.floor(position.count / 4000));
  for (let i = 0; i < position.count; i += step) {
    const p = apply(v.fromBufferAttribute(position, i));
    out.push(p.x, p.y, p.z);
  }
}

/**
 * Seats the fixture from the tooth's own enamel: platform 2 mm below the curved CEJ, on the crown's
 * real long axis, with an emergence profile that widens from the implant to the CEJ outline.
 * @param props - Tooth, chosen implant and the jaw frame.
 * @returns The implant positioned for this tooth's anatomy.
 */
export function SeatedImplant(props: SeatProps): ReactNode {
  const { id, implant, offset, guessAxis, unitsPerMm, side, showCrown } = props;
  const gltf = useGLTF(toothModelUrl(id) ?? "");
  const seat = useMemo(() => {
    const points: Array<number> = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!name.startsWith("enamel")) { return; }
      readPoints(node.geometry.getAttribute("position"), points, (v) => v.applyMatrix4(node.matrixWorld));
    });
    return implantSeatFromCrown(points, [guessAxis.x, guessAxis.y, guessAxis.z], unitsPerMm);
  }, [gltf, guessAxis, unitsPerMm]);
  if (seat === null) { return null; }
  const axis = new Vector3(...seat.axis);
  const platform = new Vector3(...seat.platform).add(offset);
  const turn = new Quaternion().setFromUnitVectors(UP, axis);
  const emergence = showCrown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null;
  return (
    <group name={`tooth-${String(id)}`} position={platform} quaternion={turn} scale={unitsPerMm}>
      <Implant3D implant={implant} tooth={id} side={side} emergence={emergence} />
    </group>
  );
}
```

## src/components/odontogram/AnatomicTooth.tsx

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Quaternion, Vector3 } from "three";
import type { MeshPhysicalMaterial } from "three";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh, layer, makeSeeThrough } from "./anatomy-materials";
import { Implant3D } from "./Implant3D";
import { crownSize } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { implantCrownOpacity, implantSeatFromCrown, implantSide, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";

const isRootPart = (name: string): boolean => name.startsWith("cementum") || name.startsWith("dentin-radicular") || name.startsWith("pulp") || name.startsWith("canal");

// Dente anatômico real (esmalte, dentina, cemento, polpa e canais) em pose de atlas.
export function AnatomicTooth({ id, layers, scale, implant, crownOpen = false }: { id: number; layers: boolean; scale: number; implant?: PlacedImplant | undefined; crownOpen?: boolean }): ReactNode {
  const url = toothModelUrl(id) ?? "";
  const gltf = useGLTF(url);
  const withImplant = implant !== undefined;
  const crownRemoved = implant !== undefined && !implant.crown;
  const { object, materials, seat, unitsPerMm } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const list: Array<{ name: string; material: MeshPhysicalMaterial }> = [];
    clone.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      const material = layer(name);
      // A raiz natural sai; em "Só implante", a coroa também sai.
      if (material === null || (withImplant && (crownRemoved || isRootPart(name)))) { node.visible = false; return; }
      node.material = material;
      list.push({ name, material });
    });
    clone.applyMatrix4(toothPose(id));
    clone.updateMatrixWorld(true);
    clone.position.sub(new Box3().setFromObject(clone).getCenter(new Vector3()));
    clone.updateMatrixWorld(true);
    const enamelBox = new Box3();
    const enamelPoints: Array<number> = [];
    const point = new Vector3();
    clone.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!isMesh(node) || !name.startsWith("enamel")) { return; }
      enamelBox.expandByObject(node);
      const position = node.geometry.getAttribute("position");
      const step = Math.max(1, Math.floor(position.count / 4000));
      for (let index = 0; index < position.count; index += step) {
        point.fromBufferAttribute(position, index).applyMatrix4(node.matrixWorld);
        enamelPoints.push(point.x, point.y, point.z);
      }
    });
    const ok = !enamelBox.isEmpty();
    const perMm = ok ? (enamelBox.max.y - enamelBox.min.y) / crownSize(id).height : 0.1;
    return { object: clone, materials: list, seat: implantSeatFromCrown(enamelPoints, [0, 1, 0], perMm), unitsPerMm: perMm };
  }, [gltf, id, withImplant, crownRemoved]);
  useEffect(() => {
    for (const { name, material } of materials) {
      if (name.startsWith("enamel") || name.startsWith("cementum")) { makeSeeThrough(material, layers || crownOpen, crownOpen ? implantCrownOpacity(true) : 0.22); }
      if (name.startsWith("dentin")) { makeSeeThrough(material, layers || crownOpen, crownOpen ? 0.2 : 0.45); }
    }
  }, [materials, layers, crownOpen]);
  useEffect(() => () => { for (const { material } of materials) { material.dispose(); } }, [materials]);
  const axis = seat === null ? null : new Vector3(...seat.axis);
  return <group scale={scale}>
    <primitive object={object} />
    {implant === undefined || seat === null || axis === null ? null : <group name={`isolated-atlas-implant-${String(id)}`} position={seat.platform} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis)} scale={unitsPerMm}><Implant3D implant={implant} tooth={id} side={implantSide(id)} emergence={implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null} /></group>}
  </group>;
}
```

## src/lib/scan-crown.ts

```typescript
import { BufferAttribute, BufferGeometry } from "three";
import { toLocal } from "@/lib/tooth-reconstruction";
import type { ToothFrame } from "@/lib/tooth-reconstruction";

/** Exact crown surface copied from the original STL, expressed in the tooth's local frame. */
export type ScanCrown = {
  geometry: BufferGeometry;
  height: number;
  /** Height removed to put the cervical margin at local z = 0; restore before arch placement. */
  baseZ: number;
  axis: [number, number];
};

function middle(values: Array<number>): number {
  const low = values[Math.floor(values.length * 0.05)] ?? 0;
  const high = values[Math.floor(values.length * 0.95)] ?? low;
  return (low + high) / 2;
}

/**
 * @param positions - Non-indexed STL positions, nine numbers per triangle.
 * @param faceTooth - FDI number assigned to each source triangle.
 * @param tooth - Requested FDI tooth.
 * @returns Original tooth triangles in arch coordinates, without transforms or generated vertices.
 */
export function extractArchCrownPositions(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number): Float32Array | null {
  const source: Array<number> = [];
  for (let face = 0; face < faceTooth.length; face += 1) {
    if (faceTooth[face] !== tooth) { continue; }
    for (let offset = 0; offset < 9; offset += 1) { source.push(positions[face * 9 + offset] ?? 0); }
  }
  return source.length < 9 ? null : Float32Array.from(source);
}

/**
 * Extracts only the triangles assigned to one FDI tooth. No envelope, smoothing, filling or
 * procedural vertices are applied: every output coordinate comes from the patient's STL.
 * @param positions - Non-indexed STL positions, nine numbers per triangle.
 * @param faceTooth - FDI number assigned to each source triangle.
 * @param tooth - Requested FDI tooth.
 * @param frame - Cervical frame used only to rotate and centre the original coordinates.
 * @returns The unchanged scan surface in local coordinates, or null when the tooth is absent.
 */
export function extractScanCrown(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number, frame: ToothFrame): ScanCrown | null {
  const source = extractArchCrownPositions(positions, faceTooth, tooth);
  if (source === null) { return null; }

  const local = toLocal(source, frame);
  const heights: Array<number> = [];
  for (let index = 2; index < local.length; index += 3) { heights.push(local[index] ?? 0); }
  heights.sort((a, b) => a - b);
  const base = heights[Math.floor(heights.length * 0.02)] ?? 0;
  let height = Number.NEGATIVE_INFINITY;
  const neckX: Array<number> = [];
  const neckY: Array<number> = [];
  for (let index = 2; index < local.length; index += 3) {
    const z = (local[index] ?? 0) - base;
    local[index] = z;
    height = Math.max(height, z);
  }
  for (let index = 0; index < local.length; index += 3) {
    if ((local[index + 2] ?? 0) > height * 0.18) { continue; }
    neckX.push(local[index] ?? 0);
    neckY.push(local[index + 1] ?? 0);
  }
  neckX.sort((a, b) => a - b);
  neckY.sort((a, b) => a - b);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(local, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, height, baseZ: base, axis: [middle(neckX), middle(neckY)] };
}
```

## src/lib/scan-restorations.ts

```typescript
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
import { GINGIVA } from "@/lib/scan-marking";
import { extractScanCrown } from "@/lib/scan-crown";
import type { JawScan } from "@/components/odontogram/real-tooth";
import type { SolidMesh } from "@/lib/tooth-reconstruction";

export type VeneerProfileId = "resina" | "porcelana" | "ultrafina";
export type VeneerProfile = { id: VeneerProfileId; label: string; thicknessMm: number; detail: string };
export type TissueView = "arcada" | "gengiva" | "dentes";
export type CrownMeasurement = { tooth: number; jaw: "upper" | "lower"; widthMm: number; heightMm: number; depthMm: number; ratioPercent: number };

/** Design profiles in millimetres; the dentist and prosthetist confirm the indication. */
export const veneerProfiles: ReadonlyArray<VeneerProfile> = [
  { id: "resina", label: "Resina", thicknessMm: 0.6, detail: "Mais volume · reparável" },
  { id: "porcelana", label: "Porcelana", thicknessMm: 0.4, detail: "Espessura intermediária" },
  { id: "ultrafina", label: "Ultrafina", thicknessMm: 0.2, detail: "Mínima espessura estudada" },
];

export function veneerProfile(id: VeneerProfileId): VeneerProfile {
  return veneerProfiles.find((profile) => profile.id === id) ?? veneerProfiles[1] ?? { id: "porcelana", label: "Porcelana", thicknessMm: 0.4, detail: "Espessura intermediária" };
}

const round = (value: number): number => Math.round(value * 10) / 10;

/**
 * Geometric aesthetic proposal for an 80% width/length ratio; probing still sets the surgical limit.
 * @param measure - Crown dimensions measured from the STL.
 * @returns Proposed marginal cut in millimetres, capped at 2 mm.
 */
export function aestheticCutMm(measure: CrownMeasurement): number {
  if (measure.tooth % 10 > 3 || measure.ratioPercent <= 85 || measure.heightMm <= 0) { return 0; }
  const targetHeight = measure.widthMm / 0.8;
  return Math.min(2, Math.max(0, Math.ceil((targetHeight - measure.heightMm) * 10) / 10));
}

/**
 * Measures the selected crown directly from its original STL vertices.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @returns Crown dimensions in millimetres, or null when absent.
 */
export function measureScanCrown(scan: JawScan, tooth: number): CrownMeasurement | null {
  const body = scan.bodies.get(tooth);
  const site = scan.seg.sites.find((entry) => entry.tooth === tooth);
  if (body === undefined || site === undefined) { return null; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, body.solid.frame);
  if (crown === null) { return null; }
  const positions = crown.geometry.getAttribute("position").array;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] ?? 0;
    const y = positions[i + 1] ?? 0;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  crown.geometry.dispose();
  const measuredWidth = maxX - minX;
  const widthMm = measuredWidth > 0 ? measuredWidth : site.width;
  const heightMm = crown.height;
  return {
    tooth,
    jaw: scan.jaw,
    widthMm: round(widthMm),
    heightMm: round(heightMm),
    depthMm: round(maxY - minY),
    ratioPercent: heightMm > 0 ? Math.round((widthMm / heightMm) * 100) : 0,
  };
}

type OrientedFace = { a: number; b: number; c: number };

// Keeps one edge-connected facial patch; point-only scan fragments cannot form a printable shell.
function largestFaceComponent(faces: Array<OrientedFace>): Array<OrientedFace> {
  const edgeFaces = new Map<string, Array<number>>();
  const adjacent: Array<Set<number>> = faces.map(() => new Set<number>());
  faces.forEach((face, index) => {
    const pairs = [[face.a, face.b], [face.b, face.c], [face.c, face.a]];
    for (const [a = 0, b = 0] of pairs) {
      const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
      const list = edgeFaces.get(key) ?? [];
      for (const other of list) { adjacent[index]?.add(other); adjacent[other]?.add(index); }
      list.push(index);
      edgeFaces.set(key, list);
    }
  });
  const visited = new Set<number>();
  let largest: Array<number> = [];
  for (let start = 0; start < faces.length; start += 1) {
    if (visited.has(start)) { continue; }
    const component: Array<number> = [];
    const stack = [start];
    visited.add(start);
    while (stack.length > 0) {
      const current = stack.pop();
      if (current === undefined) { continue; }
      component.push(current);
      for (const next of adjacent[current] ?? []) {
        if (!visited.has(next)) { visited.add(next); stack.push(next); }
      }
    }
    if (component.length > largest.length) { largest = component; }
  }
  return largest.flatMap((index) => {
    const face = faces[index];
    return face === undefined ? [] : [face];
  });
}

/**
 * Removes thin overlapping fins from a reconstructed surface before closing a veneer.
 * A closed source can still be non-manifold when three or more triangles share one edge;
 * mirroring that defect would multiply it in the exported shell.
 * @param input - Candidate facial triangles.
 * @param base - Source vertex coordinates.
 * @returns Faces with at most two triangles per edge.
 */
function dropNonManifoldFins(input: Array<OrientedFace>, base: ReadonlyArray<number>): Array<OrientedFace> {
  const score = (face: OrientedFace): number => {
    const a = new Vector3(base[face.a * 3] ?? 0, base[face.a * 3 + 1] ?? 0, base[face.a * 3 + 2] ?? 0);
    const b = new Vector3(base[face.b * 3] ?? 0, base[face.b * 3 + 1] ?? 0, base[face.b * 3 + 2] ?? 0);
    const c = new Vector3(base[face.c * 3] ?? 0, base[face.c * 3 + 1] ?? 0, base[face.c * 3 + 2] ?? 0);
    return new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).length();
  };
  const scores = input.map((face) => score(face));
  let faces = input.map((face, index) => ({ face, index }));
  const rank = (left: number, right: number): number => {
    const leftEntry = faces[left];
    const rightEntry = faces[right];
    const difference = (scores[rightEntry?.index ?? 0] ?? 0) - (scores[leftEntry?.index ?? 0] ?? 0);
    return difference || (leftEntry?.index ?? 0) - (rightEntry?.index ?? 0);
  };
  for (let pass = 0; pass < input.length; pass += 1) {
    const edgeFaces = new Map<string, Array<number>>();
    faces.forEach((entry, localIndex) => {
      const { a, b, c } = entry.face;
      for (const [left, right] of [[a, b], [b, c], [c, a]] as const) {
        const key = left < right ? `${String(left)}:${String(right)}` : `${String(right)}:${String(left)}`;
        const list = edgeFaces.get(key) ?? [];
        list.push(localIndex);
        edgeFaces.set(key, list);
      }
    });
    const remove = new Set<number>();
    for (const list of edgeFaces.values()) {
      if (list.length <= 2) { continue; }
      const ranked = list.toSorted((left, right) => rank(left, right));
      for (const index of ranked.slice(2)) { remove.add(index); }
    }
    if (remove.size === 0) { return faces.map((entry) => entry.face); }
    faces = faces.filter((_, index) => !remove.has(index));
  }
  return faces.map((entry) => entry.face);
}

/**
 * Splits distinct triangle fans that meet at one vertex. Edge counts alone miss this bow-tie:
 * after thickening, its side walls would share edges four or six times in the exported STL.
 * @param input - Candidate facial triangles.
 * @param base - Mutable coordinates; additional fans receive their own coincident vertex.
 * @param normals - Mutable normals copied with each duplicated vertex.
 * @returns Faces with one continuous triangle fan per vertex.
 */
function splitNonManifoldVertices(input: Array<OrientedFace>, base: Array<number>, normals: Array<[number, number, number]>): Array<OrientedFace> {
  const faces = input.map((face) => ({ ...face }));
  const incident = new Map<number, Array<number>>();
  faces.forEach((face, index) => {
    for (const vertex of [face.a, face.b, face.c]) {
      const list = incident.get(vertex) ?? [];
      list.push(index);
      incident.set(vertex, list);
    }
  });
  for (const [vertex, list] of incident) {
    const parent = list.map((_, index) => index);
    const root = (index: number): number => {
      let current = index;
      while (parent[current] !== current) { current = parent[current] ?? current; }
      return current;
    };
    const join = (left: number, right: number): void => { parent[root(left)] = root(right); };
    const edgeOwner = new Map<number, number>();
    list.forEach((faceIndex, localIndex) => {
      const face = faces[faceIndex];
      if (face === undefined) { return; }
      const others = [face.a, face.b, face.c].filter((item) => item !== vertex);
      for (const other of others) {
        const previous = edgeOwner.get(other);
        if (previous === undefined) { edgeOwner.set(other, localIndex); } else { join(previous, localIndex); }
      }
    });
    const fans = new Map<number, Array<number>>();
    list.forEach((_, localIndex) => {
      const key = root(localIndex);
      const fan = fans.get(key) ?? [];
      fan.push(localIndex);
      fans.set(key, fan);
    });
    if (fans.size < 2) { continue; }
    const ordered = [...fans.values()].toSorted((left, right) => (left[0] ?? 0) - (right[0] ?? 0));
    for (const fan of ordered.slice(1)) {
      const duplicate = base.length / 3;
      base.push(base[vertex * 3] ?? 0, base[vertex * 3 + 1] ?? 0, base[vertex * 3 + 2] ?? 0);
      normals.push([...(normals[vertex] ?? [0, 1, 0])]);
      for (const localIndex of fan) {
        const faceIndex = list[localIndex];
        const face = faceIndex === undefined ? undefined : faces[faceIndex];
        if (face === undefined) { continue; }
        if (face.a === vertex) { face.a = duplicate; }
        if (face.b === vertex) { face.b = duplicate; }
        if (face.c === vertex) { face.c = duplicate; }
      }
    }
  }
  return faces;
}

/** Facial faces: outward normal pointing to the buccal side of the tooth frame. */
const FACIAL_NORMAL_MIN = 0.15;
const NORMAL_SMOOTH_PASSES = 3;
/** Bevel width and edge thickness in millimetres: the veneer seals the cervical without a step. */
export const VENEER_TAPER_MM = 0.8;
export const VENEER_EDGE_MM = 0.05;

/**
 * Veneer thickness at a given distance from its margin (cervical or proximal edge).
 * @param thicknessMm - Body thickness of the chosen profile.
 * @param marginDistanceMm - Surface distance to the nearest open edge.
 * @returns Local thickness, smoothly rising from the edge value to the body value.
 */
export function veneerThicknessAt(thicknessMm: number, marginDistanceMm: number): number {
  const edge = Math.min(VENEER_EDGE_MM, thicknessMm);
  const t = Math.min(1, Math.max(0, marginDistanceMm / VENEER_TAPER_MM));
  const eased = t * t * (3 - 2 * t);
  return edge + (thicknessMm - edge) * eased;
}

function boundaryDistances(base: ReadonlyArray<number>, neighbours: ReadonlyArray<Set<number>>, edgeCount: ReadonlyMap<string, number>): Array<number> {
  const count = base.length / 3;
  const distance = Array.from({ length: count }, () => Number.POSITIVE_INFINITY);
  const queue: Array<number> = [];
  for (const [key, uses] of edgeCount) {
    if (uses !== 1) { continue; }
    for (const part of key.split(":")) {
      const index = Number(part);
      if (distance[index] !== 0) { distance[index] = 0; queue.push(index); }
    }
  }
  const length = (a: number, b: number): number => Math.hypot((base[a * 3] ?? 0) - (base[b * 3] ?? 0), (base[a * 3 + 1] ?? 0) - (base[b * 3 + 1] ?? 0), (base[a * 3 + 2] ?? 0) - (base[b * 3 + 2] ?? 0));
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    if (current === undefined) { continue; }
    for (const next of neighbours[current] ?? []) {
      const candidate = (distance[current] ?? 0) + length(current, next);
      if (candidate < (distance[next] ?? Number.POSITIVE_INFINITY)) { distance[next] = candidate; queue.push(next); }
    }
  }
  return distance.map((value) => (Number.isFinite(value) ? value : VENEER_TAPER_MM));
}

/**
 * @param geometry - Indexed or non-indexed triangles.
 * @returns A non-indexed copy with positions only (nine numbers per triangle).
 */
function nonIndexed(geometry: BufferGeometry): BufferGeometry {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const out = new BufferGeometry();
  if (index === null) {
    out.setAttribute("position", new BufferAttribute(Float32Array.from(position.array), 3));
    return out;
  }
  const flat = new Float32Array(index.count * 3);
  for (let i = 0; i < index.count; i += 1) {
    const v = index.getX(i);
    flat[i * 3] = position.getX(v);
    flat[i * 3 + 1] = position.getY(v);
    flat[i * 3 + 2] = position.getZ(v);
  }
  out.setAttribute("position", new BufferAttribute(flat, 3));
  return out;
}

/**
 * Builds a closed veneer shell over the facial surface of the original crown.
 * Selects every facial-facing triangle (incisal edge to cervical, no fixed depth
 * cut), smooths normals and bevels the thickness to 0.05 mm at the margins.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @param thicknessMm - Outer offset in millimetres.
 * @param filledCrown - Optional filled crown in the tooth frame; the veneer then grows from it.
 * @returns Closed veneer mesh in the tooth frame, or null when unavailable.
 */
export function createVeneerMesh(scan: JawScan, tooth: number, thicknessMm: number, filledCrown?: BufferGeometry | null): SolidMesh | null {
  const source = filledCrown ?? scan;
  let meshes = veneerCache.get(source);
  if (meshes === undefined) { meshes = new Map(); veneerCache.set(source, meshes); }
  const key = `${String(tooth)}:${String(thicknessMm)}`;
  const cached = meshes.get(key);
  if (cached !== undefined) { return cached; }
  const mesh = buildVeneerMesh(scan, tooth, thicknessMm, filledCrown);
  meshes.set(key, mesh);
  return mesh;
}

const veneerCache = new WeakMap<object, Map<string, SolidMesh | null>>();

function buildVeneerMesh(scan: JawScan, tooth: number, thicknessMm: number, filledCrown?: BufferGeometry | null): SolidMesh | null {
  if (!Number.isFinite(thicknessMm) || thicknessMm <= 0 || thicknessMm > 2) { return null; }
  const body = scan.bodies.get(tooth);
  if (body === undefined) { return null; }
  // A lente nasce do dente preenchido quando existe; senão, da superfície original do STL.
  const crown = filledCrown === undefined || filledCrown === null
    ? extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, body.solid.frame)
    : { geometry: nonIndexed(filledCrown) };
  if (crown === null) { return null; }
  const source = crown.geometry.getAttribute("position").array;
  let cx = 0; let cy = 0; let cz = 0;
  for (let i = 0; i < source.length; i += 3) { cx += source[i] ?? 0; cy += source[i + 1] ?? 0; cz += source[i + 2] ?? 0; }
  const vertexTotal = Math.max(1, source.length / 3);
  cx /= vertexTotal; cy /= vertexTotal; cz /= vertexTotal;
  const selected: Array<[number, number, number]> = [];
  for (let i = 0; i < source.length; i += 9) {
    const ax = source[i] ?? 0; const ay = source[i + 1] ?? 0; const az = source[i + 2] ?? 0;
    const ux = (source[i + 3] ?? 0) - ax; const uy = (source[i + 4] ?? 0) - ay; const uz = (source[i + 5] ?? 0) - az;
    const vx = (source[i + 6] ?? 0) - ax; const vy = (source[i + 7] ?? 0) - ay; const vz = (source[i + 8] ?? 0) - az;
    const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    const mx = ax + (ux + vx) / 3 - cx; const my = ay + (uy + vy) / 3 - cy; const mz = az + (uz + vz) / 3 - cz;
    const outward = nx * mx + ny * my + nz * mz < 0 ? -1 : 1;
    if (length > 1e-12 && (outward * ny) / length > FACIAL_NORMAL_MIN) { selected.push([i / 3, i / 3 + 1, i / 3 + 2]); }
  }
  crown.geometry.dispose();
  if (selected.length === 0) { return null; }

  let base: Array<number> = [];
  let normalSums: Array<[number, number, number]> = [];
  const lookup = new Map<string, number>();
  const faceKeys = new Set<string>();
  let faces: Array<OrientedFace> = [];
  const indexOf = (sourceIndex: number): number => {
    const offset = sourceIndex * 3;
    const x = source[offset] ?? 0;
    const y = source[offset + 1] ?? 0;
    const z = source[offset + 2] ?? 0;
    const key = `${x.toFixed(5)}:${y.toFixed(5)}:${z.toFixed(5)}`;
    const existing = lookup.get(key);
    if (existing !== undefined) { return existing; }
    const index = base.length / 3;
    base.push(x, y, z);
    normalSums.push([0, 0, 0]);
    lookup.set(key, index);
    return index;
  };

  for (const [sa, sb, sc] of selected) {
    const a = indexOf(sa);
    const b = indexOf(sb);
    const c = indexOf(sc);
    const faceKey = [a, b, c].toSorted((left, right) => left - right).join(":");
    if (faceKeys.has(faceKey)) { continue; }
    faceKeys.add(faceKey);
    const av = new Vector3(base[a * 3] ?? 0, base[a * 3 + 1] ?? 0, base[a * 3 + 2] ?? 0);
    const bv = new Vector3(base[b * 3] ?? 0, base[b * 3 + 1] ?? 0, base[b * 3 + 2] ?? 0);
    const cv = new Vector3(base[c * 3] ?? 0, base[c * 3 + 1] ?? 0, base[c * 3 + 2] ?? 0);
    const normal = new Vector3().subVectors(bv, av).cross(new Vector3().subVectors(cv, av));
    if (normal.lengthSq() < 1e-12) { continue; }
    normal.normalize();
    const oriented = normal.y < 0 ? { a, b: c, c: b } : { a, b, c };
    if (normal.y < 0) { normal.negate(); }
    for (const index of [oriented.a, oriented.b, oriented.c]) {
      const sum = normalSums[index];
      if (sum === undefined) { continue; }
      sum[0] += normal.x;
      sum[1] += normal.y;
      sum[2] += normal.z;
    }
    faces.push(oriented);
  }
  if (faces.length === 0) { return null; }
  faces = splitNonManifoldVertices(dropNonManifoldFins(faces, base), base, normalSums);
  const surface = largestFaceComponent(faces);
  const compactBase: Array<number> = [];
  const compactNormals: Array<[number, number, number]> = [];
  const remap = new Map<number, number>();
  const compactIndex = (old: number): number => {
    const existing = remap.get(old);
    if (existing !== undefined) { return existing; }
    const next = compactBase.length / 3;
    compactBase.push(base[old * 3] ?? 0, base[old * 3 + 1] ?? 0, base[old * 3 + 2] ?? 0);
    compactNormals.push(normalSums[old] ?? [0, 1, 0]);
    remap.set(old, next);
    return next;
  };
  faces = surface.map((face) => ({ a: compactIndex(face.a), b: compactIndex(face.b), c: compactIndex(face.c) }));
  base = compactBase;
  normalSums = compactNormals;

  const count = base.length / 3;
  const neighbours: Array<Set<number>> = Array.from({ length: count }, () => new Set<number>());
  const edgeCount = new Map<string, number>();
  for (const face of faces) {
    for (const [a, b] of [[face.a, face.b], [face.b, face.c], [face.c, face.a]] as const) {
      neighbours[a]?.add(b); neighbours[b]?.add(a);
      const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
      edgeCount.set(key, (edgeCount.get(key) ?? 0) + 1);
    }
  }
  let smooth: Array<[number, number, number]> = normalSums.map((sum) => {
    const length = Math.hypot(sum[0], sum[1], sum[2]);
    return length < 1e-12 ? [0, 1, 0] : [sum[0] / length, sum[1] / length, sum[2] / length];
  });
  const smoothPass = (current: ReadonlyArray<[number, number, number]>): Array<[number, number, number]> => current.map((normal, i) => {
      const total: [number, number, number] = [normal[0], normal[1], normal[2]];
      for (const next of neighbours[i] ?? []) {
        const other = current[next];
        if (other !== undefined) { total[0] += other[0]; total[1] += other[1]; total[2] += other[2]; }
      }
      const length = Math.hypot(total[0], total[1], total[2]);
      return length < 1e-12 ? normal : [total[0] / length, total[1] / length, total[2] / length];
    });
  for (let pass = 0; pass < NORMAL_SMOOTH_PASSES; pass += 1) { smooth = smoothPass(smooth); }
  const margin = boundaryDistances(base, neighbours, edgeCount);
  const positions = new Float32Array(count * 6);
  positions.set(base, 0);
  for (let i = 0; i < count; i++) {
    const normal = smooth[i] ?? [0, 1, 0];
    const sign = normal[1] < 0 ? -1 : 1;
    const local = veneerThicknessAt(thicknessMm, margin[i] ?? 0);
    positions[(i + count) * 3] = (base[i * 3] ?? 0) + sign * normal[0] * local;
    positions[(i + count) * 3 + 1] = (base[i * 3 + 1] ?? 0) + sign * normal[1] * local;
    positions[(i + count) * 3 + 2] = (base[i * 3 + 2] ?? 0) + sign * normal[2] * local;
  }

  const indices: Array<number> = [];
  const edges = new Map<string, { a: number; b: number; uses: number }>();
  const edge = (a: number, b: number): void => {
    const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
    const existing = edges.get(key);
    if (existing === undefined) { edges.set(key, { a, b, uses: 1 }); } else { existing.uses += 1; }
  };
  for (const face of faces) {
    indices.push(face.c, face.b, face.a, face.a + count, face.b + count, face.c + count);
    edge(face.a, face.b);
    edge(face.b, face.c);
    edge(face.c, face.a);
  }
  for (const entry of edges.values()) {
    if (entry.uses !== 1) { continue; }
    indices.push(entry.a, entry.b, entry.b + count, entry.a, entry.b + count, entry.a + count);
  }
  return { positions, index: Uint32Array.from(indices) };
}

/**
 * Reverses extractScanCrown's cervical normalization before returning a veneer to the arch.
 * The individual STL stays in millimetres in the normalized tooth frame, exactly like the panel.
 * @param toothMatrix - Original tooth-local to scan transform.
 * @param baseZ - Height removed from the scanned crown.
 * @returns Placement matrix; neither mesh vertices nor source matrix are changed.
 */
export function veneerArchMatrix(toothMatrix: Matrix4, baseZ: number): Matrix4 {
  return toothMatrix.clone().multiply(new Matrix4().makeTranslation(0, 0, baseZ));
}

export function meshGeometry(mesh: SolidMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(mesh.positions, 3));
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Original gingiva triangles, without crowns or generated tissue.
 * @param scan - Segmented patient jaw.
 * @returns Original gingiva vertices in scan millimetres.
 */
export function extractGingivaPositions(scan: JawScan): Float32Array {
  const source = scan.geometry.getAttribute("position").array;
  const output: Array<number> = [];
  for (let face = 0; face < scan.seg.labels.length; face += 1) {
    if (scan.seg.labels[face] !== GINGIVA) { continue; }
    for (let offset = 0; offset < 9; offset += 1) { output.push(source[face * 9 + offset] ?? 0); }
  }
  return Float32Array.from(output);
}

/**
 * Binary STL in millimetres, accepted by CAD and print-preparation software.
 * @param positions - Vertex coordinates in millimetres.
 * @param index - Triangle vertex indices.
 * @returns Binary STL payload.
 */
export function binaryStl(positions: ArrayLike<number>, index: ArrayLike<number>): Uint8Array<ArrayBuffer> {
  const triangles = Math.floor(index.length / 3);
  const bytes = new Uint8Array(84 + triangles * 50);
  bytes.set(new TextEncoder().encode("PaxMed Odonto · planejamento em mm"), 0);
  new DataView(bytes.buffer).setUint32(80, triangles, true);
  const view = new DataView(bytes.buffer);
  for (let triangle = 0; triangle < triangles; triangle += 1) {
    const a = (index[triangle * 3] ?? 0) * 3;
    const b = (index[triangle * 3 + 1] ?? 0) * 3;
    const c = (index[triangle * 3 + 2] ?? 0) * 3;
    const av = new Vector3(positions[a] ?? 0, positions[a + 1] ?? 0, positions[a + 2] ?? 0);
    const bv = new Vector3(positions[b] ?? 0, positions[b + 1] ?? 0, positions[b + 2] ?? 0);
    const cv = new Vector3(positions[c] ?? 0, positions[c + 1] ?? 0, positions[c + 2] ?? 0);
    const normal = new Vector3().subVectors(bv, av).cross(new Vector3().subVectors(cv, av)).normalize();
    const offset = 84 + triangle * 50;
    const values = [normal.x, normal.y, normal.z, av.x, av.y, av.z, bv.x, bv.y, bv.z, cv.x, cv.y, cv.z];
    values.forEach((value, i) => { view.setFloat32(offset + i * 4, value, true); });
  }
  return bytes;
}

export function downloadStl(fileName: string, positions: ArrayLike<number>, index: ArrayLike<number>): void {
  if (index.length < 3) { return; }
  const blob = new Blob([binaryStl(positions, index)], { type: "model/stl" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadVeneer(scan: JawScan, tooth: number, profile: VeneerProfileId, filledCrown?: BufferGeometry | null): void {
  const mesh = createVeneerMesh(scan, tooth, veneerProfile(profile).thicknessMm, filledCrown);
  if (mesh === null) { return; }
  downloadStl(`lente-${String(tooth)}-${profile}.stl`, mesh.positions, mesh.index);
}

export function downloadGingiva(scan: JawScan): void {
  const positions = extractGingivaPositions(scan);
  const index = Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  downloadStl(`gengiva-${scan.jaw === "upper" ? "superior" : "inferior"}.stl`, positions, index);
}

/**
 * Marginal gingiva hidden by the clinician's per-tooth cut, measured along the scan axis.
 * @param scan - Segmented patient jaw and original geometry.
 * @param cuts - Proposed cut per FDI tooth in millimetres.
 * @returns Original triangle indices hidden by the plan.
 */
export function gingivaCutFaces(scan: Pick<JawScan, "jaw" | "geometry" | "seg">, cuts: Readonly<Record<number, number>>): Set<number> {
  const removed = new Set<number>();
  const centroids = scan.geometry.getAttribute("position").array;
  for (let face = 0; face < scan.seg.labels.length; face += 1) {
    if (scan.seg.labels[face] !== GINGIVA) { continue; }
    const x = ((centroids[face * 9] ?? 0) + (centroids[face * 9 + 3] ?? 0) + (centroids[face * 9 + 6] ?? 0)) / 3;
    const y = ((centroids[face * 9 + 1] ?? 0) + (centroids[face * 9 + 4] ?? 0) + (centroids[face * 9 + 7] ?? 0)) / 3;
    const z = ((centroids[face * 9 + 2] ?? 0) + (centroids[face * 9 + 5] ?? 0) + (centroids[face * 9 + 8] ?? 0)) / 3;
    let nearest: { distance: number; tooth: number; siteZ: number } | null = null;
    for (const site of scan.seg.sites) {
      const distance = Math.hypot(x - site.position[0], y - site.position[1]);
      if (nearest === null || distance < nearest.distance) { nearest = { distance, tooth: site.tooth, siteZ: site.position[2] }; }
    }
    if (nearest === null) { continue; }
    const cut = cuts[nearest.tooth] ?? 0;
    const intoGingiva = scan.jaw === "upper" ? z - nearest.siteZ : nearest.siteZ - z;
    if (cut > 0 && intoGingiva >= -0.05 && intoGingiva <= cut) { removed.add(face); }
  }
  return removed;
}
```

## src/components/odontogram/filled-tooth.ts

```typescript
import type { BufferGeometry } from "three";
import { useEffect, useMemo, useState } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { extractScanCrown } from "@/lib/scan-crown";
import type { ScanCrown } from "@/lib/scan-crown";
import type { SolidMesh, ToothFrame } from "@/lib/tooth-reconstruction";
import { toLocal } from "@/lib/tooth-reconstruction";
import { finishScanSurface } from "@/lib/scan-surface-finish";
import { cutPlan } from "@/lib/tooth-contact";
import { moldWindow, robustExtent } from "@/lib/tooth-fill";
import type { MoldWindow } from "@/lib/tooth-fill";
import { cachedAtlasTooth } from "./AtlasCrownFill";
import { toothModelUrl } from "./anatomy-assets";
import type { JawScan } from "./real-tooth";
import { crownEmergenceOutline, implantSeatFromCervical } from "@/lib/implant-placement";
import type { AnatomicalImplantSeat } from "@/lib/implant-placement";
import { createVeneerMesh, meshGeometry } from "@/lib/scan-restorations";

export type Prepared = { crown: ScanCrown; finish: ReturnType<typeof finishScanSurface> };
/** Per-scan cache: a tooth is extracted and finished once, so later clicks show it at once. */
const preparedCache = new WeakMap<JawScan, Map<number, Prepared | null>>();
const filledCache = new WeakMap<JawScan, Map<number, Promise<BufferGeometry | null>>>();

/**
 * Shared normalized scan seat; arch placement restores the crown's baseZ separately.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param filledCrown - Same filled crown used by the panel, never a different scan shell.
 * @returns Cervical implant seat in the same frame as the filled crown, or null.
 */
export function scanImplantSeat(scan: JawScan, tooth: number, filledCrown: BufferGeometry): AnatomicalImplantSeat | null {
  const body = scan.bodies.get(tooth);
  if (body === undefined) { return null; }
  const prepared = preparedTooth(scan, tooth, body.solid.frame);
  if (prepared === null) { return null; }
  const outline = crownEmergenceOutline(filledCrown.getAttribute("position").array, prepared.crown.height);
  const seat = implantSeatFromCervical(outline.center, [0, 0, 1], body.solid.cervicalRadius);
  return seat === null ? null : { ...seat, emergenceRadiiMm: outline.radii };
}

export function preparedTooth(scan: JawScan, tooth: number, frame: ToothFrame): Prepared | null {
  let teeth = preparedCache.get(scan);
  if (teeth === undefined) { teeth = new Map(); preparedCache.set(scan, teeth); }
  const cached = teeth.get(tooth);
  if (cached !== undefined) { return cached; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, frame);
  const result = crown === null ? null : { crown, finish: finishScanSurface(crown.geometry) };
  teeth.set(tooth, result);
  return result;
}

/**
 * Scan points allowed to shape the crown: tight towards a touching neighbour, free on a terminal side.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param frame - Tooth frame.
 * @param crownGeometry - Scan crown in the tooth frame.
 * @returns Mesiodistal window in the tooth frame.
 */
export function windowFor(scan: JawScan, tooth: number, frame: ToothFrame, crownGeometry: ReturnType<typeof finishScanSurface>["geometry"]): MoldWindow {
  const plan = cutPlan(tooth, new Set(scan.bodies.keys()));
  const positions = crownGeometry.getAttribute("position").array;
  const rough = robustExtent(positions, 0);
  const centre = (rough[0] + rough[1]) / 2;
  const side = (neighbour: number | null): number | null => {
    const site = scan.seg.sites.find((entry) => entry.tooth === neighbour);
    if (site === undefined) { return null; }
    return (toLocal(site.position, frame)[0] ?? 0) - centre;
  };
  const mesialOffset = side(plan.mesial.tooth);
  const distalOffset = side(plan.distal.tooth);
  let mesialSign: 1 | -1 = 1;
  if (mesialOffset !== null) { mesialSign = mesialOffset >= 0 ? 1 : -1; }
  else if (distalOffset !== null) { mesialSign = distalOffset >= 0 ? -1 : 1; }
  const mesialTouching = plan.mesial.contact === "touching";
  const distalTouching = plan.distal.contact === "touching";
  // Do lado com vizinho, os últimos pontos costumam ser a casca do dente ao lado: corte mais justo.
  const plusTouching = mesialSign === 1 ? mesialTouching : distalTouching;
  const minusTouching = mesialSign === 1 ? distalTouching : mesialTouching;
  const extent: [number, number] = [
    robustExtent(positions, 0, minusTouching ? 0.07 : 0.02, 0.5)[0],
    robustExtent(positions, 0, 0.5, plusTouching ? 0.93 : 0.98)[1],
  ];
  return moldWindow(extent, mesialSign, mesialTouching, distalTouching);
}

/**
 * The same filled crown the isolated-tooth panel shows, built outside the 3D view
 * (for the prosthetist's veneer STL).
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @returns Filled crown in the tooth frame, or null when the tooth or its model is missing.
 */
async function buildFilledCrown(scan: JawScan, tooth: number): Promise<BufferGeometry | null> {
  const body = scan.bodies.get(tooth);
  const url = toothModelUrl(tooth);
  if (body === undefined || url === null) { return null; }
  const prepared = preparedTooth(scan, tooth, body.solid.frame);
  if (prepared === null) { return null; }
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const built = cachedAtlasTooth(gltf.scene, tooth, prepared.finish.geometry, prepared.crown.height, windowFor(scan, tooth, body.solid.frame, prepared.finish.geometry));
  return built?.crown ?? null;
}

/**
 * One pending/completed filled crown per scan and FDI for preview and export.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI number.
 * @returns Cached normalized filled crown, or null when unavailable.
 */
export function loadFilledCrown(scan: JawScan, tooth: number): Promise<BufferGeometry | null> {
  let teeth = filledCache.get(scan);
  if (teeth === undefined) { teeth = new Map(); filledCache.set(scan, teeth); }
  const existing = teeth.get(tooth);
  if (existing !== undefined) { return existing; }
  const pending = buildFilledCrown(scan, tooth).catch(() => { teeth.delete(tooth); throw new Error("Não foi possível carregar o dente preenchido."); });
  teeth.set(tooth, pending);
  return pending;
}

/**
 * Waits for the same filled cervical surface in both implant views instead of fitting a scan fragment.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @returns Shared normalized implant seat, or null while its tooth is unavailable.
 */
export function useScanImplantSeat(scan: JawScan, tooth: number): AnatomicalImplantSeat | null {
  const [result, setResult] = useState<{ scan: JawScan; tooth: number; crown: BufferGeometry } | null>(null);
  useEffect(() => {
    let active = true;
    void loadFilledCrown(scan, tooth).then((crown) => {
      if (active && crown !== null) { setResult({ scan, tooth, crown }); }
      return null;
    }).catch(() => { if (active) { setResult(null); } });
    return () => { active = false; };
  }, [scan, tooth]);
  return useMemo(() => result === null || result.scan !== scan || result.tooth !== tooth ? null : scanImplantSeat(scan, tooth, result.crown), [result, scan, tooth]);
}

/**
 * All three veneer paths use the filled crown; a failure never silently substitutes a scan shell.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @param thickness - Thickness in millimetres.
 * @returns Shared veneer mesh in normalized tooth coordinates, or null.
 */
export async function loadScanVeneer(scan: JawScan, tooth: number, thickness: number): Promise<SolidMesh | null> {
  const crown = await loadFilledCrown(scan, tooth);
  return crown === null ? null : createVeneerMesh(scan, tooth, thickness, crown);
}

/**
 * Loads the identical veneer for either 3D panel, with no stale tooth after selection changes.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @param thickness - Optional thickness; undefined hides the veneer.
 * @returns View-owned geometry of the shared normalized mesh, or null.
 */
export function useScanVeneer(scan: JawScan, tooth: number, thickness: number | undefined): BufferGeometry | null {
  const [result, setResult] = useState<{ scan: JawScan; tooth: number; thickness: number; mesh: SolidMesh } | null>(null);
  useEffect(() => {
    let active = true;
    if (thickness !== undefined) {
      void loadScanVeneer(scan, tooth, thickness).then((mesh) => {
        if (active && mesh !== null) { setResult({ scan, tooth, thickness, mesh }); }
        return null;
      }).catch(() => { if (active) { setResult(null); } });
    }
    return () => { active = false; };
  }, [scan, tooth, thickness]);
  const geometry = useMemo(() => result === null || result.scan !== scan || result.tooth !== tooth || result.thickness !== thickness ? null : meshGeometry(result.mesh), [result, scan, tooth, thickness]);
  useEffect(() => () => { geometry?.dispose(); }, [geometry]);
  return geometry;
}
```

## src/components/odontogram/ScannedArch.tsx

```tsx
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, Quaternion, Scene, SRGBColorSpace, Vector3 } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { GINGIVA, UNMARKED, faceCentroids, labelColor, paintFaces } from "@/lib/scan-marking";
import type { MarkJaw, MarkStore } from "@/lib/scan-marking";
import { toothSegmentation } from "@/lib/scan-simulation";
import type { SimJaw, Simulation, ToothSegmentation } from "@/lib/scan-simulation";
import type { PlacedImplant } from "@/lib/implants";
import { implantCrownOpacity, implantSide, implantXray, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { extractArchCrownPositions } from "@/lib/scan-crown";
import { Implant3D } from "./Implant3D";
import { SolidTooth, toBodies, useDisposeBodies } from "./real-tooth";
import type { JawScan, ToothBody } from "./real-tooth";
import { reconstructArch } from "@/lib/tooth-reconstruction";
import type { Group } from "three";
import { gingivaCutFaces, veneerArchMatrix, veneerProfile } from "@/lib/scan-restorations";
import type { TissueView, VeneerProfileId } from "@/lib/scan-restorations";
import { hierarchyVisible } from "@/lib/scan-capture";
import type { ScanMaskCaptureRef } from "@/lib/scan-capture";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { scanPair, validBinaryStl } from "@/lib/exam-catalog";
import { StudioLights, Finish } from "./scene-parts";
import { archCameraDistance } from "@/lib/viewer-navigation";
import { preparedTooth, useScanImplantSeat, useScanVeneer } from "./filled-tooth";

export type Marking = { store: MarkStore; label: number; radius: number; version: number; onPaint: () => void };
type Props = { marking?: Marking; token: string; yaw: number; pitch: number; open: boolean; resetKey: number; reducedMotion: boolean; jaw: string; surface: string; simulation?: Simulation | undefined; onReady: (ready: boolean) => void; hidden?: ReadonlyArray<number>; implants?: Readonly<Record<number, PlacedImplant>>; crownOpen?: boolean; onPickTooth?: (tooth: number) => void; onHoverTooth?: (tooth: number | null) => void; hovered?: number | null; onScan?: (scan: JawScan) => void; tissueView?: TissueView; gumCuts?: Readonly<Record<number, number>>; veneers?: Readonly<Record<number, VeneerProfileId>>; captureRef?: ScanMaskCaptureRef };
type ScanGeometry = { upper: BufferGeometry | null; lower: BufferGeometry | null; center: Vector3; scale: number };

function ScanMesh({ geometry, jaw, surface, marking, simulation, seg, hidden, xray, onPick, tissueView, gumCuts, captureRef }: { geometry: BufferGeometry | null; jaw: MarkJaw; surface: string; marking: Marking | undefined; simulation: Simulation | undefined; seg: ToothSegmentation | null; hidden: ReadonlyArray<number>; xray: boolean; onPick: ((tooth: number) => void) | undefined; tissueView: TissueView; gumCuts: Readonly<Record<number, number>>; captureRef: ScanMaskCaptureRef | undefined }): ReactNode {
  const kept = useRef<Uint32Array | null>(null);
  const ref = useRef<Mesh>(null);
  const colorRef = useRef<Float32BufferAttribute | null>(null);
  const centroids = useMemo(() => geometry === null ? null : faceCentroids(geometry.getAttribute("position").array), [geometry]);
  const tint = (labels: Uint8Array, colors: Float32BufferAttribute, faces: Iterable<number>): void => {
    const base = new Color(surface);
    const c = new Color();
    for (const f of faces) {
      const rgb = labelColor(labels[f] ?? 0);
      if (rgb === null) { c.copy(base); } else { c.setRGB(rgb[0], rgb[1], rgb[2], SRGBColorSpace); }
      for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
    }
    colors.needsUpdate = true;
  };
  const labelsFor = (): Uint8Array | null => {
    if (geometry === null || marking === undefined) { return null; }
    const faces = geometry.getAttribute("position").count / 3;
    const existing = marking.store[jaw];
    if (existing?.length === faces) { return existing; }
    const fresh = new Uint8Array(faces);
    marking.store[jaw] = fresh;
    return fresh;
  };
  useEffect(() => {
    if (geometry === null || centroids === null) { return; }
    const faces = centroids.length / 3;
    const colors = new Float32BufferAttribute(new Float32Array(faces * 9), 3);
    geometry.setAttribute("color", colors);
    colorRef.current = colors;
    const c = new Color();
    if (marking !== undefined) {
      const labels = labelsFor();
      if (labels !== null) { tint(labels, colors, labels.keys()); }
      return;
    }
    if (tissueView === "gengiva") {
      c.set(simulation?.gumColor ?? "#d9828f");
      for (let f = 0; f < faces; f++) {
        for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
      }
      colors.needsUpdate = true;
      return;
    }
    if (simulation !== undefined && simulation.enabled) {
      const labels = seg?.labels ?? new Uint8Array(faces);
      const gum = new Color(simulation.gumColor);
      const tooth = new Color(simulation.toothColor);
      for (let f = 0; f < faces; f++) {
        c.copy((labels[f] ?? UNMARKED) === GINGIVA ? gum : tooth);
        for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
      }
      colors.needsUpdate = true;
      return;
    }
    const base = new Color(surface);
    for (let f = 0; f < faces; f++) {
      c.copy(base);
      for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
    }
    colors.needsUpdate = true;
  }, [geometry, surface, marking?.version, simulation?.enabled, simulation?.gumLine, simulation?.gumColor, simulation?.toothColor, centroids, jaw, seg, tissueView]);
  const hiddenKey = hidden.join(",");
  const cutFaces = useMemo(() => geometry === null || seg === null ? new Set<number>() : gingivaCutFaces({ geometry, jaw, seg }, gumCuts), [geometry, jaw, seg, gumCuts]);
  useEffect(() => {
    if (geometry === null || marking !== undefined) { return; }
    if (seg === null) { geometry.setIndex(null); kept.current = null; return; }
    const faces: Array<number> = [];
    for (let f = 0; f < seg.faceTooth.length; f++) {
      const tooth = seg.faceTooth[f] ?? 0;
      if (tissueView === "gengiva" && seg.labels[f] !== GINGIVA) { continue; }
      if (tissueView === "dentes" && tooth === 0) { continue; }
      if (!hidden.includes(tooth) && !cutFaces.has(f)) { faces.push(f); }
    }
    const index = new Uint32Array(faces.length * 3);
    faces.forEach((f, i) => { index[i * 3] = f * 3; index[i * 3 + 1] = f * 3 + 1; index[i * 3 + 2] = f * 3 + 2; });
    geometry.setIndex(new BufferAttribute(index, 1));
    kept.current = Uint32Array.from(faces);
  }, [geometry, seg, hiddenKey, marking, tissueView, cutFaces]);
  useEffect(() => {
    const mesh = ref.current;
    const source = mesh === null || seg === null ? null : { geometry: mesh.geometry, matrixWorld: mesh.matrixWorld, updateWorldMatrix: mesh.updateWorldMatrix.bind(mesh), isVisible: () => hierarchyVisible(ref.current), faceTooth: seg.faceTooth };
    if (source !== null && captureRef !== undefined) { captureRef.sources.set(jaw, source); }
    return () => { if (source !== null && captureRef !== undefined && captureRef.sources.get(jaw) === source) { captureRef.sources.delete(jaw); } };
  }, [geometry, seg, jaw, captureRef]);
  if (geometry === null) { return null; }
  const paint = (event: ThreeEvent<PointerEvent>): void => {
    const labels = labelsFor();
    if (marking === undefined || labels === null || centroids === null || ref.current === null || event.buttons !== 1) { return; }
    event.stopPropagation();
    const local = ref.current.worldToLocal(event.point.clone());
    const changed = paintFaces(centroids, labels, [local.x, local.y, local.z], marking.radius, marking.label);
    const colors = colorRef.current;
    if (changed.length > 0 && colors !== null) { tint(labels, colors, changed); marking.onPaint(); }
  };
  const painting = marking !== undefined;
  const colored = painting || tissueView === "gengiva" || (simulation !== undefined && simulation.enabled);
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    const hit = event.faceIndex;
    if (onPick === undefined || seg === null || event.delta > 6 || hit === undefined || hit === null) { return; }
    const face = kept.current === null ? hit : kept.current[hit];
    const tooth = face === undefined ? 0 : seg.faceTooth[face] ?? 0;
    if (tooth > 0) { event.stopPropagation(); onPick(tooth); }
  };
  return <mesh ref={ref} name={`scan-${jaw}`} geometry={geometry} {...(painting ? { onPointerDown: paint, onPointerMove: paint } : { onClick: pick })}><meshPhysicalMaterial key={`${colored ? "colored" : "plain"}-${xray ? "xray" : "solid"}`} vertexColors={colored} color={colored ? "#ffffff" : surface} transparent={xray} opacity={xray ? 0.38 : 1} depthWrite={!xray} roughness={0.46} metalness={0} clearcoat={0.12} clearcoatRoughness={0.32} side={DoubleSide} /></mesh>;
}

const UP = new Vector3(0, 1, 0);

// Opaque original crown over the transparent jaw, preserving every scanned triangle.
function OriginalImplantCrown({ geometry, seg, tooth, color, open, onPick }: { geometry: BufferGeometry; seg: ToothSegmentation; tooth: number; color: string; open: boolean; onPick: ((tooth: number) => void) | undefined }): ReactNode {
  const crown = useMemo(() => {
    const positions = extractArchCrownPositions(geometry.getAttribute("position").array, seg.faceTooth, tooth);
    if (positions === null) { return null; }
    const result = new BufferGeometry();
    result.setAttribute("position", new BufferAttribute(positions, 3));
    result.computeVertexNormals();
    return result;
  }, [geometry, seg, tooth]);
  useEffect(() => () => { crown?.dispose(); }, [crown]);
  if (crown === null) { return null; }
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    if (onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <mesh name={`implant-crown-${String(tooth)}`} geometry={crown} onClick={pick}><meshPhysicalMaterial color={color} roughness={0.2} clearcoat={0.8} clearcoatRoughness={0.14} side={DoubleSide} transparent={open} opacity={implantCrownOpacity(open)} depthWrite={!open} /></mesh>;
}

// An open STL has no complete enamel CEJ: use the reconstructed tooth's reviewed cervical frame.
function ScanSeatedImplant({ scan, body, implant }: { scan: JawScan; body: ToothBody; implant: PlacedImplant }): ReactNode {
  const { tooth, frame } = body.solid;
  const seat = useScanImplantSeat(scan, tooth);
  const prepared = preparedTooth(scan, tooth, frame);
  if (seat === null || prepared === null) { return null; }
  const turn = new Quaternion().setFromUnitVectors(UP, new Vector3(...seat.axis));
  const emergence = implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null;
  return <group matrixAutoUpdate={false} matrix={veneerArchMatrix(body.matrix, prepared.crown.baseZ)}><group name={`scan-implant-seat-${String(tooth)}`} position={seat.platform} quaternion={turn}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} emergence={emergence} /></group></group>;
}

function VeneerShell({ scan, tooth, profile, color, onPick }: { scan: JawScan; tooth: number; profile: VeneerProfileId; color: string; onPick: ((tooth: number) => void) | undefined }): ReactNode {
  const geometry = useScanVeneer(scan, tooth, veneerProfile(profile).thicknessMm);
  const body = scan.bodies.get(tooth);
  const prepared = body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame);
  if (geometry === null || body === undefined || prepared === null) { return null; }
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    if (onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <group matrixAutoUpdate={false} matrix={veneerArchMatrix(body.matrix, prepared.crown.baseZ)}><mesh name={`lente-${String(tooth)}`} geometry={geometry} onClick={pick}><meshPhysicalMaterial color={color} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh></group>;
}

function JawContent({ geometry, jaw, props }: { geometry: BufferGeometry | null; jaw: SimJaw; props: Props }): ReactNode {
  const sim = props.simulation;
  const gumLine = sim?.gumLine ?? 0.45;
  const seg = useMemo(() => {
    if (geometry === null || props.marking !== undefined) { return null; }
    return toothSegmentation(faceCentroids(geometry.getAttribute("position").array), geometry.getAttribute("normal").array, jaw, gumLine);
  }, [geometry, jaw, gumLine, props.marking]);
  const bodies = useMemo(() => {
    if (geometry === null || seg === null) { return new Map<number, ToothBody>(); }
    return toBodies(reconstructArch(geometry.getAttribute("position").array, seg.faceTooth, seg.sites, jaw === "upper"));
  }, [geometry, seg, jaw]);
  useDisposeBodies(bodies);
  const scan = useMemo(() => geometry === null || seg === null ? null : { jaw, geometry, seg, bodies }, [geometry, seg, jaw, bodies]);
  const { onScan } = props;
  useEffect(() => { if (scan !== null && onScan !== undefined) { onScan(scan); } }, [scan, onScan]);
  const implants = props.implants ?? {};
  const out = props.hidden ?? [];
  const implantIds = Object.keys(implants).map(Number);
  const rebuilt = sim !== undefined && sim.enabled && seg !== null;
  const hiddenFaces = rebuilt ? seg.sites.map((s) => s.tooth) : [...new Set([...out, ...implantIds])];
  const tissueView = props.tissueView ?? "arcada";
  return <>
    <ScanMesh geometry={geometry} jaw={jaw} surface={props.surface} marking={props.marking} simulation={sim} seg={seg} hidden={hiddenFaces} xray={implantXray(implants, jaw, rebuilt && sim.roots)} onPick={props.onPickTooth} tissueView={tissueView} gumCuts={props.gumCuts ?? {}} captureRef={props.captureRef} />
    {rebuilt && tissueView !== "gengiva" ? [...bodies.values()].flatMap((b) => out.includes(b.solid.tooth) || implants[b.solid.tooth] !== undefined ? [] : [<SolidTooth key={b.solid.tooth} body={b} color={sim.toothColor} root={sim.roots} pulp={sim.pulp} highlight={props.hovered === b.solid.tooth} {...(props.onPickTooth === undefined ? {} : { onPick: props.onPickTooth })} {...(props.onHoverTooth === undefined ? {} : { onHover: props.onHoverTooth })} />]) : null}
    {scan === null || tissueView === "gengiva" ? null : Object.entries(props.veneers ?? {}).map(([id, profile]) => {
      const tooth = Number(id);
      if (out.includes(tooth) || implants[tooth] !== undefined) { return null; }
      return <VeneerShell key={id} scan={scan} tooth={tooth} profile={profile} color={sim?.toothColor ?? props.surface} onPick={props.onPickTooth} />;
    })}
    {seg === null || geometry === null || scan === null || tissueView === "gengiva" ? null : seg.sites.map((site) => {
      const implant = implants[site.tooth];
      const body = bodies.get(site.tooth);
      if (implant === undefined || body === undefined) { return null; }
      return <group key={site.tooth}>
        {implant.crown ? <OriginalImplantCrown geometry={geometry} seg={seg} tooth={site.tooth} color={sim?.toothColor ?? props.surface} open={props.crownOpen ?? false} onPick={props.onPickTooth} /> : null}
        <ScanSeatedImplant scan={scan} body={body} implant={implant} />
      </group>;
    })}
  </>;
}

function Meshes({ geometries, props }: { geometries: ScanGeometry; props: Props }): ReactNode {
  const turn = useRef<Group>(null);
  const top = useRef<Group>(null);
  const bottom = useRef<Group>(null);
  useEffect(() => { props.onReady(true); return () => { props.onReady(false); }; }, [props.onReady]);
  useFrame((state, delta) => {
    if (turn.current !== null) {
      turn.current.rotation.y = MathUtils.degToRad(props.yaw);
      turn.current.rotation.x = MathUtils.degToRad(props.pitch);
    }
    if (turn.current !== null) { state.gl.domElement.dataset["scanYaw"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.y))); state.gl.domElement.dataset["scanPitch"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.x))); }
    if (top.current !== null) { top.current.position.y = MathUtils.damp(top.current.position.y, props.open ? 2.2 : 0, 6, delta); }
    if (bottom.current !== null) { bottom.current.position.y = MathUtils.damp(bottom.current.position.y, props.open ? -2.2 : 0, 6, delta); }
    const upperTarget = props.open ? 2.2 : 0;
    const lowerTarget = props.open ? -2.2 : 0;
    if ((top.current !== null && Math.abs(top.current.position.y - upperTarget) > 0.001) || (bottom.current !== null && Math.abs(bottom.current.position.y - lowerTarget) > 0.001)) { state.invalidate(); }
  });

  const offset: [number, number, number] = [-geometries.center.x, -geometries.center.y, -geometries.center.z];
  return <group ref={turn}>
    <group ref={top} visible={props.jaw !== "lower"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><JawContent geometry={geometries.upper} jaw="upper" props={props} /></group></group></group>
    <group ref={bottom} visible={props.jaw !== "upper"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><JawContent geometry={geometries.lower} jaw="lower" props={props} /></group></group></group>
  </group>;
}

function ResponsiveCamera({ resetKey }: { resetKey: number }): ReactNode {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    camera.position.set(0, 2, archCameraDistance(size.width, size.height, 27, 36));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, resetKey, invalidate]);
  useFrame(({ gl }) => { gl.domElement.dataset["cameraZ"] = String(camera.position.z); });
  return null;
}

// Second image sent to the painter: one flat colour per delimited FDI tooth, grey gingiva.
function MaskCapture({ captureRef }: { captureRef: ScanMaskCaptureRef | undefined }): ReactNode {
  const { gl, scene, camera, invalidate } = useThree();
  useEffect(() => {
    const capture = (): string | null => {
      if (captureRef === undefined) { return null; }
      const temporaryScene = new Scene();
      temporaryScene.background = new Color("#000000");
      const disposables: Array<{ geometry: BufferGeometry; material: MeshBasicMaterial }> = [];
      for (const jaw of ["upper", "lower"]) {
        const source = captureRef.sources.get(jaw);
        if (source === undefined || !source.isVisible()) { continue; }
        source.updateWorldMatrix(true, false);
        const geometry = source.geometry.clone();
        const colors = new Float32Array(geometry.getAttribute("position").count * 3);
        const color = new Color();
        for (let vertex = 0; vertex < geometry.getAttribute("position").count; vertex += 1) {
          const tooth = source.faceTooth[Math.floor(vertex / 3)] ?? 0;
          if (tooth === 0) { color.set("#666666"); } else { color.setHSL(((tooth * 47) % 360) / 360, 0.8, 0.58); }
          colors[vertex * 3] = color.r;
          colors[vertex * 3 + 1] = color.g;
          colors[vertex * 3 + 2] = color.b;
        }
        geometry.setAttribute("color", new BufferAttribute(colors, 3));
        const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
        const mesh = new Mesh(geometry, material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(source.matrixWorld);
        mesh.frustumCulled = false;
        temporaryScene.add(mesh);
        disposables.push({ geometry, material });
      }
      if (disposables.length === 0) { return null; }
      gl.render(temporaryScene, camera);
      const image = gl.domElement.toDataURL("image/png");
      gl.render(scene, camera);
      invalidate();
      for (const item of disposables) { item.geometry.dispose(); item.material.dispose(); }
      return image;
    };
    if (captureRef !== undefined) { captureRef.current = capture; }
    return () => { if (captureRef !== undefined && captureRef.current === capture) { captureRef.current = null; } };
  }, [gl, scene, camera, captureRef, invalidate]);
  return null;
}

function ScanCanvas({ props, buffers }: { props: Props; buffers: { upper: ArrayBuffer | null; lower: ArrayBuffer | null } }): ReactNode {
  const geometries = useMemo(() => {
    const parse = (b: ArrayBuffer | null): BufferGeometry | null => {
      if (b === null) { return null; }
      if (!validBinaryStl(b) && !new TextDecoder().decode(b.slice(0, 80)).trim().startsWith("solid")) { throw new Error("O arquivo STL está incompleto."); }
      const g = new STLLoader().parse(b);
      g.computeVertexNormals();
      g.computeBoundingBox();
      return g;
    };
    const upper = parse(buffers.upper);
    const lower = parse(buffers.lower);
    const box = new Box3();
    for (const g of [upper, lower]) { if (g?.boundingBox !== null && g?.boundingBox !== undefined) { box.union(g.boundingBox); } }
    const size = box.getSize(new Vector3());
    return { upper, lower, center: box.getCenter(new Vector3()), scale: 13 / Math.max(size.x, size.y, size.z, 1) };
  }, [buffers]);
  useEffect(() => () => { geometries.upper?.dispose(); geometries.lower?.dispose(); }, [geometries]);
  return <Canvas frameloop="demand" camera={{ position: [0, 2, 27], fov: 36 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} onContextMenu={(e) => { e.preventDefault(); }}><ResponsiveCamera resetKey={props.resetKey} /><StudioLights /><Meshes geometries={geometries} props={props} /><MaskCapture captureRef={props.captureRef} /><OrbitControls key={props.resetKey} enablePan={false} enableRotate={false} enableDamping={false} zoomSpeed={0.6} minDistance={12} maxDistance={90} /><Finish /></Canvas>;
}

function LoadedScan(props: Props): ReactNode {
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const { data } = useSuspenseQuery({ queryKey: ["exams", props.token], queryFn: () => list({ data: { token: props.token } }) });
  const pair = scanPair(data.exams);
  const load = async (id: string | undefined): Promise<ArrayBuffer | null> => {
      if (id === undefined) { return null; }
      const signed = await fileUrl({ data: { token: props.token, examId: id, download: false } });
      const response = await fetch(signed.url);
      if (!response.ok) { throw new Error("Não foi possível carregar a arcada. Reabra o exame."); }
      return response.arrayBuffer();
    };
  const { data: buffers } = useSuspenseQuery({ queryKey: ["scan-buffers", props.token, pair.upper?.id, pair.lower?.id], queryFn: async () => {
    return { upper: await load(pair.upper?.id), lower: await load(pair.lower?.id) };
  }, staleTime: Infinity, gcTime: 0 });
  if (buffers.upper === null && buffers.lower === null) { return <span className="pax-hint">Envie as arcadas superior e inferior na central de exames.</span>; }
  return <ScanCanvas props={props} buffers={buffers} />;
}

export default function ScannedArch(props: Props): ReactNode {
  return <Suspense fallback={<span role="status" className="pax-hint">Carregando seu escaneamento 3D…</span>}><LoadedScan {...props} /></Suspense>;
}
```

## src/components/odontogram/ClinicalDesignPanels.tsx

```tsx
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Download, Minus, Plus } from "lucide-react";
import type { JawScan } from "./real-tooth";
import { aestheticCutMm, downloadGingiva, downloadStl, measureScanCrown, veneerProfile, veneerProfiles } from "@/lib/scan-restorations";
import type { CrownMeasurement, TissueView, VeneerProfileId } from "@/lib/scan-restorations";

/**
 * Lens STL for the prosthetist, grown from the same filled tooth the isolated panel shows;
 * never substitutes a different source when loading fails.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @param profile - Veneer profile.
 * @returns Null after delivery or the error message to display beside the download.
 */
async function exportVeneer(scan: JawScan, tooth: number, profile: VeneerProfileId): Promise<string | null> {
  try {
    const { loadScanVeneer } = await import("./filled-tooth");
    const mesh = await loadScanVeneer(scan, tooth, veneerProfile(profile).thicknessMm);
    if (mesh === null) { return "Não foi possível preparar a lente deste dente."; }
    downloadStl(`lente-${String(tooth)}-${profile}.stl`, mesh.positions, mesh.index);
    return null;
  } catch {
    return "Não foi possível preparar a lente. Tente novamente.";
  }
}

type Scans = Partial<Record<"upper" | "lower", JawScan>>;
type SharedProps = { scans: Scans; selected: number | null; onSelect: (tooth: number) => void };

function measurements(scans: Scans): Array<CrownMeasurement> {
  return (["upper", "lower"] as const).flatMap((jaw) => {
    const scan = scans[jaw];
    if (scan === undefined) { return []; }
    return scan.seg.sites.flatMap((site) => {
      const measure = measureScanCrown(scan, site.tooth);
      return measure === null ? [] : [measure];
    });
  }).toSorted((a, b) => a.tooth - b.tooth);
}

const mm = (value: number): string => `${value.toFixed(1).replace(".", ",")} mm`;

type GumProps = SharedProps & {
  cuts: Readonly<Record<number, number>>;
  onCuts: (cuts: Record<number, number>) => void;
  view: TissueView;
  onView: (view: TissueView) => void;
};

export function GingivaPlanner(props: GumProps): ReactNode {
  const rows = useMemo(() => measurements(props.scans), [props.scans]);
  const current = rows.find((row) => row.tooth === props.selected) ?? null;
  const cut = current === null ? 0 : props.cuts[current.tooth] ?? 0;
  const setCut = (tooth: number, value: number): void => { props.onCuts({ ...props.cuts, [tooth]: Math.min(3, Math.max(0, Math.round(value * 10) / 10)) }); };
  const propose = (): void => { props.onCuts(Object.fromEntries(rows.map((row) => [row.tooth, aestheticCutMm(row)]))); };
  return <div className="pax-well mt-3 flex flex-col items-stretch justify-start gap-2 p-3" id="gum-menu">
    <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Isolar tecidos do STL">
      {([{ id: "arcada", label: "Arcada" }, { id: "gengiva", label: "Só gengiva" }, { id: "dentes", label: "Só dentes" }] as const).map((item) => <button key={item.id} type="button" role="radio" aria-checked={props.view === item.id} onClick={() => { props.onView(item.id); }} className={props.view === item.id ? "pax-well pax-mini" : "pax-key pax-mini"}>{item.label}</button>)}
    </div>
    <div className="mt-3 flex flex-wrap gap-1" aria-label="Dentes delimitados">
      {rows.map((row) => <button key={row.tooth} type="button" aria-pressed={props.selected === row.tooth} onClick={() => { props.onSelect(row.tooth); }} className={props.selected === row.tooth ? "pax-well pax-mini" : "pax-key pax-mini"}>{row.tooth}</button>)}
    </div>
    {current === null ? <p className="pax-hint mt-3">Selecione um dente delimitado</p> : <>
      <dl className="pax-grid mt-3">
        <dt>Coroa atual</dt><dd className="pax-well pax-num">{mm(current.heightMm)}</dd>
        <dt>Largura</dt><dd className="pax-well pax-num">{mm(current.widthMm)}</dd>
        <dt>Recorte proposto</dt><dd className="pax-well pax-num">{mm(cut)}</dd>
        <dt>Nova coroa</dt><dd className="pax-well pax-num">{mm(current.heightMm + cut)}</dd>
      </dl>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" className="pax-key" aria-label={`Diminuir recorte do dente ${String(current.tooth)}`} disabled={cut <= 0} onClick={() => { setCut(current.tooth, cut - 0.1); }}><Minus size={14} />0,1 mm</button>
        <button type="button" className="pax-key" aria-label={`Aumentar recorte do dente ${String(current.tooth)}`} disabled={cut >= 3} onClick={() => { setCut(current.tooth, cut + 0.1); }}><Plus size={14} />0,1 mm</button>
      </div>
    </>}
    <button type="button" className="pax-key mt-2 w-full" disabled={rows.length === 0} onClick={propose}>Propor contorno estético</button>
    <ul className="pax-hints mt-2">
      <li>Meta L/C · 80%</li>
      <li>Dentista revisa</li>
      <li>Sondagem define limite</li>
    </ul>
    <div className="mt-2 grid grid-cols-2 gap-2">
      {(["upper", "lower"] as const).map((jaw) => {
        const scan = props.scans[jaw];
        return <button key={jaw} type="button" className="pax-key" disabled={scan === undefined} onClick={() => { if (scan !== undefined) { downloadGingiva(scan); } }}><Download size={14} />Gengiva {jaw === "upper" ? "superior" : "inferior"}</button>;
      })}
    </div>
  </div>;
}

type VeneerProps = SharedProps & {
  profile: VeneerProfileId;
  onProfile: (profile: VeneerProfileId) => void;
  veneers: Readonly<Record<number, VeneerProfileId>>;
  onVeneers: (veneers: Record<number, VeneerProfileId>) => void;
};

export function VeneerPlanner(props: VeneerProps): ReactNode {
  const [exportError, setExportError] = useState<string | null>(null);
  const rows = useMemo(() => measurements(props.scans), [props.scans]);
  const chosen = rows.filter((row) => props.veneers[row.tooth] !== undefined);
  const toggle = (tooth: number): void => {
    if (props.veneers[tooth] === undefined) {
      props.onVeneers({ ...props.veneers, [tooth]: props.profile });
      if (props.selected !== tooth) { props.onSelect(tooth); }
      return;
    }
    props.onVeneers(Object.fromEntries(Object.entries(props.veneers).filter(([id]) => Number(id) !== tooth)));
  };
  const all = (): void => { props.onVeneers(Object.fromEntries(rows.map((row) => [row.tooth, props.profile]))); };
  return <div className="pax-well mt-3 flex flex-col items-stretch justify-start gap-2 p-3" id="veneer-menu">
    <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Perfil da lente">
      {veneerProfiles.map((profile) => <button key={profile.id} type="button" role="radio" aria-checked={props.profile === profile.id} title={profile.detail} onClick={() => { props.onProfile(profile.id); }} className={props.profile === profile.id ? "pax-well pax-mini" : "pax-key pax-mini"}>{profile.label}<span className="pax-num whitespace-nowrap lowercase">{mm(profile.thicknessMm)}</span></button>)}
    </div>
    <button type="button" className="pax-key mt-2 w-full" disabled={rows.length === 0} onClick={all}>Criar nos dentes visíveis</button>
    <div className="mt-3 flex flex-wrap gap-1" aria-label="Lentes por dente">
      {rows.map((row) => <button key={row.tooth} type="button" aria-pressed={props.veneers[row.tooth] !== undefined} onClick={() => { toggle(row.tooth); }} className={props.veneers[row.tooth] === undefined ? "pax-key pax-mini" : "pax-well pax-mini"}>{row.tooth}</button>)}
    </div>
    {chosen.length === 0 ? <p className="pax-hint mt-3">Escolha os dentes para encaixar as lentes</p> : <div className="mt-3 max-h-64 overflow-auto pr-1">
      <table className="w-full min-w-[330px] text-left text-xs">
        <caption className="sr-only">Medidas das lentes em milímetros</caption>
        <thead><tr><th className="pb-1">Dente</th><th className="pb-1">C × L</th><th className="pb-1">Espessura</th><th className="pb-1">STL</th></tr></thead>
        <tbody>{chosen.map((row) => {
          const id = props.veneers[row.tooth] ?? props.profile;
          const scan = props.scans[row.jaw];
          return <tr key={row.tooth} className="border-t border-primary/15">
            <th className="py-1 pax-num">{row.tooth}</th>
            <td className="py-1 pax-num">{mm(row.heightMm)} × {mm(row.widthMm)}</td>
            <td className="py-1 pax-num">{mm(veneerProfile(id).thicknessMm)}</td>
            <td className="py-1"><button type="button" className="pax-key pax-mini" aria-label={`Baixar STL da lente ${String(row.tooth)}`} disabled={scan === undefined} onClick={() => { if (scan !== undefined) { setExportError(null); void exportVeneer(scan, row.tooth, id).then((message) => { setExportError(message); return null; }); } }}><Download size={13} /></button></td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    {exportError === null ? null : <p role="alert" className="pax-hint mt-2">{exportError}</p>}
    <ul className="pax-hints mt-2">
      <li>Coroa original</li>
      <li>Casca fechada</li>
      <li>Revisão protética</li>
    </ul>
  </div>;
}
```

## src/lib/tooth-render.ts

```typescript
import { z } from "zod";
import type { PlacedImplant } from "@/lib/implants";

/** Yaw angles (degrees) of the realistic render set: one subdivision every 90°, i.e. every 45°. */
export const RENDER_YAWS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

/** One render of the isolated tooth: 8 around it, then crown top and root tip. */
export type ToothView = { yaw: number; pitch: number; label: string };

const TILT = 80;

/** The 10 views the owner chose: every 45° around, plus crown top and root tip. */
export const TOOTH_VIEWS: ReadonlyArray<ToothView> = [
  ...RENDER_YAWS.map((yaw) => ({ yaw, pitch: 0, label: `${String(yaw)}°` })),
  { yaw: 0, pitch: TILT, label: "Topo da coroa" },
  { yaw: 0, pitch: -TILT, label: "Ponta da raiz" },
];

/** Pearl white of the isolated tooth panel. */
export const PEARL = "#f6f3ee";

/**
 * A rendered image must belong to the current tooth plan, not hide a changed implant or veneer.
 * @param tooth - FDI tooth.
 * @param canal - Canal visibility.
 * @param crownOpen - Open crown visibility.
 * @param implant - Current implant, when present.
 * @param veneer - Current veneer profile, when present.
 * @returns Stable key for exactly this presentation state.
 */
export function toothViewPlanKey(tooth: number, canal: boolean, crownOpen: boolean, implant: PlacedImplant | null = null, veneer: string | null = null): string {
  return JSON.stringify([tooth, canal, crownOpen, implant?.type ?? null, implant?.material ?? null, implant?.crown ?? null, veneer ?? null]);
}

/**
 * Picks the rendered view closest to the current rotation, including top and root tip.
 * @param yaw - Current yaw in degrees.
 * @param pitch - Current tilt in degrees; past 55° the top or tip view wins.
 * @returns Index into TOOTH_VIEWS.
 */
export function nearestToothView(yaw: number, pitch: number): number {
  if (pitch >= 55) { return 8; }
  if (pitch <= -55) { return 9; }
  return nearestView(yaw);
}

/**
 * Picks the rendered view closest to the current rotation.
 * @param yaw - Current yaw in degrees, any range.
 * @returns Index into RENDER_YAWS.
 */
export function nearestView(yaw: number): number {
  const a = ((yaw % 360) + 360) % 360;
  let best = 0;
  let gap = Number.POSITIVE_INFINITY;
  RENDER_YAWS.forEach((v, i) => {
    const d = Math.min(Math.abs(a - v), 360 - Math.abs(a - v));
    if (d < gap) { gap = d; best = i; }
  });
  return best;
}

/**
 * Typical root anatomy wording per FDI tooth, used to guide the render.
 * @param tooth - FDI number.
 * @returns Short root description.
 */
export function rootWording(tooth: number): string {
  const q = Math.floor(tooth / 10);
  const n = tooth % 10;
  const upper = q === 1 || q === 2;
  if (n >= 6) { return upper ? "three clearly separated divergent roots (mesiobuccal, distobuccal, palatal) splitting just below the neck like a tripod" : "two clearly separated roots, mesial and distal, with an open furcation just below the neck"; }
  if (n === 4 && upper) { return "two roots, buccal and palatal, separating in the apical half"; }
  return "one single conical root tapering to a rounded apex";
}

export const MAX_VIEW_CHARS = 4_000_000;

export const toothViewInput = z.object({
  token: z.string().min(16).max(400),
  tooth: z.number().int().min(11).max(48),
  yaw: z.number().int().min(0).max(359),
  pitch: z.number().int().min(-90).max(90),
  canal: z.boolean(),
  image: z.string().startsWith("data:image/png;base64,").max(MAX_VIEW_CHARS),
});

/**
 * Prompt that turns one 3D capture into a realistic render without changing its shape or pose.
 * @param tooth - FDI number.
 * @param canal - Show the root canal in red through translucent tooth.
 * @returns Prompt text.
 */
export function toothRenderPrompt(tooth: number, canal: boolean): string {
  const inside = canal
    ? "The whole tooth is softly translucent like polished glass porcelain, revealing a rounded red pulp chamber and red root canals running down each root to the apex."
    : "Closed, solid and opaque.";
  return `Photorealistic render of the single human tooth in this capture, FDI ${String(tooth)}, as a polished pearl-white porcelain sculpture. Keep the same orientation, camera angle, real cusp layout and proportions. Reconstruct a continuous smooth crown surface from the scanned crown: remove only STL scan holes, torn or jagged edges, floating fragments and other digitisation artifacts. Do not substitute a generic stock crown or change healthy dental anatomy. Crown and root share one continuous pearl-white glossy porcelain with soft nacre sheen. Root: ${rootWording(tooth)}, rounded and smooth, perfectly fused to the crown at the neck with no step, seam or gap, tapering naturally. ${inside} No gingiva. Plain soft dark studio background, gentle shadow. No text, no labels, no instruments.`;
}
```

## src/test/tooth-fill.test.ts

```typescript
import { describe, expect, it } from "vitest";
import { cervicalWeight, moldToScan, moldWindow, robustExtent } from "@/lib/tooth-fill";
import type { MoldOptions } from "@/lib/tooth-fill";
import { cutPlan } from "@/lib/tooth-contact";

describe("corte olhando os vizinhos", () => {
  it("incisivo central tem o outro central como vizinho mesial", () => {
    const plan = cutPlan(11, new Set([11, 12, 21]));
    expect(plan.mesial).toEqual({ tooth: 21, contact: "touching" });
    expect(plan.distal).toEqual({ tooth: 12, contact: "touching" });
  });
  it("dente terminal fica com a face distal livre", () => {
    const plan = cutPlan(47, new Set([45, 46, 47]));
    expect(plan.mesial.contact).toBe("touching");
    expect(plan.distal).toEqual({ tooth: null, contact: "none" });
  });
  it("dente ao lado de um espaço vazio também fica livre daquele lado", () => {
    expect(cutPlan(35, new Set([33, 35, 36])).mesial.contact).toBe("none");
    expect(cutPlan(48, new Set([47, 48])).distal.contact).toBe("none");
  });
  it("janela é justa do lado com vizinho e folgada do lado livre", () => {
    const area = moldWindow([-4, 4], 1, true, false);
    expect(area.maxX).toBeCloseTo(4.1);
    expect(area.minX).toBeCloseTo(-4.8);
  });
});

describe("dente-modelo moldado ao escaneamento", () => {
  const options: MoldOptions = { full: 0.35, reach: 1.6, neckFade: 0.6, baseZ: 0, centre: [0, 0, 2], window: { minX: -10, maxX: 10 } };

  it("puxa a superfície do modelo até o ponto escaneado próximo", () => {
    const positions = Float32Array.from([0, 3, 4]);
    const normals = [0, 1, 0];
    moldToScan(positions, normals, [new Set()], new Uint8Array([1]), [0, 3.2, 4], options);
    expect(positions[1]).toBeCloseTo(3.2);
  });
  it("não puxa a face vestibular para um ponto da face lingual", () => {
    const positions = Float32Array.from([0, 0.4, 4]);
    moldToScan(positions, [0, 1, 0], [new Set()], new Uint8Array([1]), [0, -0.4, 4], options);
    expect(positions[1]).toBeCloseTo(0.4);
  });
  it("ignora a casca do dente vizinho fora da janela", () => {
    const positions = Float32Array.from([4, 0, 4]);
    moldToScan(positions, [1, 0, 0], [new Set()], new Uint8Array([1]), [4.5, 0, 4], { ...options, window: { minX: -4.1, maxX: 4.1 } });
    expect(positions[0]).toBeCloseTo(4);
  });
  it("não mexe no colo, para a raiz encontrar a coroa sem degrau", () => {
    const positions = Float32Array.from([0, 3, 0]);
    moldToScan(positions, [0, 1, 0], [new Set()], new Uint8Array([1]), [0, 3.3, 0], options);
    expect(positions[1]).toBeCloseTo(3);
  });
  it("faixa de percentis ignora fragmentos soltos", () => {
    const points: Array<number> = [];
    for (let i = 0; i <= 100; i += 1) { points.push(-4 + i * 0.08, 0, 0); }
    points.push(9, 0, 0);
    const [low, high] = robustExtent(points, 0);
    expect(high).toBeLessThan(4.1);
    expect(low).toBeGreaterThan(-4);
  });
  it("trava a margem cervical inclusive quando vizinhos difundem deslocamento e relaxam", () => {
    const positions = Float32Array.from([0, 3, 2.1, 0, 3, 4, 0, 3, 2]);
    const original = positions.slice();
    const neighbours = [new Set([1]), new Set([0, 2]), new Set([1])];
    moldToScan(positions, [0, 1, 0, 0, 1, 0, 0, 1, 0], neighbours, new Uint8Array([1, 1, 1]), [0, 3.3, 4], { ...options, baseZ: 2 });
    expect(Array.from(positions.slice(0, 3))).toEqual(Array.from(original.slice(0, 3)));
    expect(Array.from(positions.slice(6, 9))).toEqual(Array.from(original.slice(6, 9)));
    expect(positions[4]).toBeGreaterThan(3);
  });
  it("não atrai nem difunde abas do scan sobre a face palatina do 11", () => {
    const positions = Float32Array.from([0, -3, 4, 0, 3, 4]);
    moldToScan(positions, [0, -1, 0, 0, 1, 0], [new Set([1]), new Set([0])], new Uint8Array([1, 1]), [0, -3.3, 4, 0, 3.3, 4], options);
    expect(Array.from(positions.slice(0, 3))).toEqual([0, -3, 4]);
  });
});

describe("cervical acastanhada", () => {
  it("é mais escura no colo e some no terço incisal", () => {
    expect(cervicalWeight(0, 9, 0)).toBeGreaterThan(0.5);
    expect(cervicalWeight(6, 9, 0.2)).toBe(0);
  });
  it("superfície rugosa na faixa cervical fica mais acastanhada que a lisa", () => {
    expect(cervicalWeight(1, 9, 0.1)).toBeGreaterThan(cervicalWeight(1, 9, 0));
  });
});

describe("colo fechado entre coroa e raiz", () => {
  it("a borda da coroa encosta na raiz e o meio da coroa fica onde está", async () => {
    const { seamToRoot } = await import("@/lib/tooth-fill");
    const positions = Float32Array.from([0, 3.4, 0, 0, 3.4, 3]);
    const moved = seamToRoot(positions, [0, 1, 0, 0, 1, 0], [0, 3, 0, 0, 3, 3], [0, 0, 0], 0.9, [0, 3]);
    expect(moved).toBe(1);
    expect(positions[1]).toBeCloseTo(3.04);
    expect(positions[2]).toBeLessThan(0);
    expect(positions[4]).toBeCloseTo(3.4);
  });
});

describe("borda cervical", () => {
  it("borda aberta no alto (incisal fina) não conta como colo", async () => {
    const { rimDistances } = await import("@/lib/tooth-fill");
    const positions = [0, 0, 0, 1, 0, 0, 0, 0, 8];
    const rim = rimDistances(positions, [0, 1, 2], 4);
    expect(rim[0]).toBe(0);
    expect(rim[2]).toBeGreaterThan(7);
  });
});
```

## src/test/implant-geometry.test.ts

```typescript
import { describe, expect, it } from "vitest";
import { implantCollarGeometry, implantFixtureGeometry } from "@/lib/implant-geometry";
import { implantTypes } from "@/lib/implants";
import { crownEmergenceOutline, crownEmergenceRadii, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";

describe("rosca no lado ósseo do colo cervical", () => {
  it("nenhum vértice atravessa a plataforma, mesmo nos tipos inclinados", () => {
    for (const type of implantTypes) {
      for (const side of [-1, 1]) {
        const geometry = implantFixtureGeometry(type.form, type.diameter, type.length, type.tilt * Math.PI / 180 * side);
        const positions = geometry.getAttribute("position");
        let maximum = Number.NEGATIVE_INFINITY;
        let minimum = Number.POSITIVE_INFINITY;
        for (let i = 0; i < positions.count; i += 1) {
          maximum = Math.max(maximum, positions.getY(i));
          minimum = Math.min(minimum, positions.getY(i));
          expect(positions.getY(i) - PLATFORM_BELOW_CEJ_MM).toBeLessThanOrEqual(0);
        }
        expect(maximum).toBe(0);
        expect(minimum).toBeLessThan(-1);
        geometry.dispose();
      }
    }
  });
});

describe("colar elíptico", () => {
  it("mantém a base circular e a proporção largura/profundidade no topo", () => {
    const geometry = implantCollarGeometry(1.8, 2, [4, 2]);
    const positions = geometry.getAttribute("position");
    let topX = 0; let topZ = 0; let baseX = 0; let baseZ = 0;
    for (let i = 0; i < positions.count; i += 1) {
      if (positions.getY(i) === 2) { topX = Math.max(topX, Math.abs(positions.getX(i))); topZ = Math.max(topZ, Math.abs(positions.getZ(i))); }
      if (positions.getY(i) === 0) { baseX = Math.max(baseX, Math.abs(positions.getX(i))); baseZ = Math.max(baseZ, Math.abs(positions.getZ(i))); }
    }
    expect(topX).toBeCloseTo(4);
    expect(topZ).toBeCloseTo(2);
    expect(baseX).toBeCloseTo(1.8);
    expect(baseZ).toBeCloseTo(1.8);
    geometry.dispose();
  });
  it("mede largura e profundidade da cervical, não do topo mais largo", () => {
    const positions: Array<number> = [];
    for (let sector = 0; sector < 120; sector += 1) {
      const a = sector * Math.PI * 2 / 120;
      positions.push(4 * Math.cos(a), 2 * Math.sin(a), 0, 9 * Math.cos(a), 7 * Math.sin(a), 8);
    }
    const radii = crownEmergenceRadii(positions, 8);
    expect(radii[0]).toBeCloseTo(3.76, 1);
    expect(radii[1]).toBeCloseTo(1.88, 1);
    expect(radii[0] / radii[1]).toBeCloseTo(2, 1);
  });
  it("centraliza o colar na mesma cervical usada para os semieixos", () => {
    const positions: Array<number> = [];
    for (let sector = 0; sector < 120; sector += 1) {
      const a = sector * Math.PI * 2 / 120;
      positions.push(4 * Math.cos(a) + 3, 2 * Math.sin(a) - 1, 0);
    }
    const outline = crownEmergenceOutline(positions, 8);
    expect(outline.center[0]).toBeCloseTo(3, 1);
    expect(outline.center[1]).toBeCloseTo(-1, 1);
    expect(outline.center[2]).toBe(0);
  });
});
```

## src/test/scan-restorations.test.ts

```typescript
import { describe, expect, it } from "vitest";
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
import { aestheticCutMm, binaryStl, createVeneerMesh, veneerArchMatrix, veneerThicknessAt, extractGingivaPositions, gingivaCutFaces, measureScanCrown, veneerProfile } from "@/lib/scan-restorations";
import { extractScanCrown } from "@/lib/scan-crown";
import type { ToothFrame, ToothSolid } from "@/lib/tooth-reconstruction";
import type { JawScan, ToothBody } from "@/components/odontogram/real-tooth";

function syntheticScan(): JawScan {
  // One open facial patch: four original crown vertices, in millimetres.
  const positions = Float32Array.from([
    -4, 2, 10, 4, 2, 10, 4, 2, 18,
    -4, 2, 10, 4, 2, 18, -4, 2, 18,
    -4, -2, 10, 4, -2, 10, 4, -2, 18,
    -4, -3, 10, 4, -3, 10, 4, -3, 11,
  ]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const localFrame: ToothFrame = { origin: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const solid: ToothSolid = {
    tooth: 11,
    frame: localFrame,
    full: { positions, index: Uint32Array.from([0, 1, 2]) },
    crown: { positions, index: Uint32Array.from([0, 1, 2]) },
    pulp: { positions, index: Uint32Array.from([0, 1, 2]) },
    rootModel: "fino" as const,
    rootScale: 1,
    rootLength: 13,
    crownHeight: 8,
    cervicalRadius: 3,
    axis: [0, 0],
  };
  const body: ToothBody = { solid, full: geometry, crown: geometry, pulp: geometry, matrix: new Matrix4() };
  return {
    jaw: "upper",
    geometry,
    seg: {
      labels: new Uint8Array([0, 0, 0, 1]),
      faceTooth: new Uint8Array([11, 11, 11, 0]),
      sites: [{ tooth: 11, position: [0, 0, 10], theta: 0, width: 8, volume: 1 }],
      missing: [],
      stages: [],
      audit: { score: 100, approved: true, issues: [] },
    },
    bodies: new Map([[11, body]]),
  };
}

describe("lentes e gengiva a partir do STL", () => {
  it("mede largura, altura e profundidade da coroa original em milímetros", () => {
    const measure = measureScanCrown(syntheticScan(), 11);
    expect(measure).toEqual({ tooth: 11, jaw: "upper", widthMm: 8, heightMm: 8, depthMm: 4, ratioPercent: 100 });
  });

  it("oferece resina 0,6, porcelana 0,4 e ultrafina 0,2 mm", () => {
    expect(veneerProfile("resina").thicknessMm).toBe(0.6);
    expect(veneerProfile("porcelana").thicknessMm).toBe(0.4);
    expect(veneerProfile("ultrafina").thicknessMm).toBe(0.2);
  });

  it("propõe o recorte geométrico para aproximar a coroa da proporção de 80%", () => {
    const measure = measureScanCrown(syntheticScan(), 11);
    expect(measure).not.toBeNull();
    if (measure === null) { return; }
    expect(aestheticCutMm(measure)).toBe(2);
    expect(aestheticCutMm({ ...measure, widthMm: 6.4 })).toBe(0);
  });

  it("afina a lente até 0,05 mm na margem e mantém a espessura no corpo", () => {
    expect(veneerThicknessAt(0.2, 0)).toBeCloseTo(0.05, 5);
    expect(veneerThicknessAt(0.6, 0)).toBeCloseTo(0.05, 5);
    expect(veneerThicknessAt(0.4, 0.8)).toBeCloseTo(0.4, 5);
    expect(veneerThicknessAt(0.6, 3)).toBeCloseTo(0.6, 5);
    const middle = veneerThicknessAt(0.4, 0.4);
    expect(middle).toBeGreaterThan(0.05);
    expect(middle).toBeLessThan(0.4);
  });

  it("cria uma casca fechada com face interna original e espessura externa exata", () => {
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const vertices = mesh.positions.length / 3;
    expect(vertices).toBe(8);
    expect(mesh.index.length / 3).toBe(12);
    const outerY = mesh.positions[4 * 3 + 1];
    expect(outerY).toBeCloseTo(2.05, 5);
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("remove triângulos duplicados do escaneamento sem abrir arestas na lente", () => {
    const scan = syntheticScan();
    const original = scan.geometry.getAttribute("position").array;
    const positions = new Float32Array(original.length + 9);
    positions.set(original, 0);
    positions.set(original.slice(0, 9), original.length);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    scan.geometry = geometry;
    scan.seg.labels = Uint8Array.from([...scan.seg.labels, 0]);
    scan.seg.faceTooth = Uint8Array.from([...scan.seg.faceTooth, 11]);
    const mesh = createVeneerMesh(scan, 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("descarta um fragmento que toca a lente apenas por um ponto", () => {
    const scan = syntheticScan();
    const original = scan.geometry.getAttribute("position").array;
    const positions = new Float32Array(original.length + 9);
    positions.set(original, 0);
    positions.set(Float32Array.from([10, 2, 10, 12, 2, 10, 12, 2, 12]), original.length);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    scan.geometry = geometry;
    scan.seg.labels = Uint8Array.from([...scan.seg.labels, 0]);
    scan.seg.faceTooth = Uint8Array.from([...scan.seg.faceTooth, 11]);
    const mesh = createVeneerMesh(scan, 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    expect(mesh.positions.length / 3).toBe(8);
  });

  it("extrai somente os triângulos classificados como gengiva", () => {
    const gum = extractGingivaPositions(syntheticScan());
    expect(gum).toHaveLength(9);
    expect(Array.from(gum)).toEqual([-4, -3, 10, 4, -3, 10, 4, -3, 11]);
  });

  it("remove somente a faixa gengival indicada para o dente", () => {
    const removed = gingivaCutFaces(syntheticScan(), { 11: 2 });
    expect(removed.has(3)).toBe(true);
    expect(removed.has(0)).toBe(false);
    expect(gingivaCutFaces(syntheticScan(), { 11: 0 }).size).toBe(0);
  });

  it("remove aleta não manifold antes de fechar a lente", () => {
    const filled = new BufferGeometry();
    filled.setAttribute("position", new BufferAttribute(Float32Array.from([
      0, 2, 0, 1, 2, 1, 1, 2, 0,
      0, 2, 0, 0, 2, 1, 1, 2, 1,
      0, 2, 0, 0, 2, 2, 1, 2, 1,
    ]), 3));
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.2, filled);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("separa leques ligados por um vértice não manifold sem perder a ponte entre eles", () => {
    const filled = new BufferGeometry();
    filled.setAttribute("position", new BufferAttribute(Float32Array.from([
      0, 2, 0, 0.5, 2, 0.866, 1, 2, 0,
      0, 2, 0, -0.5, 2, 0.866, 0.5, 2, 0.866,
      0, 2, 0, -0.5, 2, -0.866, -1, 2, 0,
      0, 2, 0, 0.5, 2, -0.866, -0.5, 2, -0.866,
      0.5, 2, 0.866, -1, 2, 0, -0.5, 2, 0.866,
      0.5, 2, 0.866, -0.5, 2, -0.866, -1, 2, 0,
    ]), 3));
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.2, filled);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("exporta STL binário com o número correto de triângulos", () => {
    const bytes = binaryStl(Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]), Uint32Array.from([0, 1, 2]));
    expect(bytes.byteLength).toBe(134);
    expect(new DataView(bytes.buffer).getUint32(80, true)).toBe(1);
  });
});

describe("lente nascendo do dente preenchido", () => {
  it("restaura a altura cervical ao voltar à arcada rotacionada sem mudar a lente do STL", () => {
    const scan = syntheticScan();
    const body = scan.bodies.get(11);
    expect(body).toBeDefined();
    if (body === undefined) { throw new Error("Fixture sem dente 11"); }
    const matrix = new Matrix4().makeRotationY(Math.PI / 2).setPosition(12, -5, 7);
    const source = scan.geometry.getAttribute("position");
    for (let i = 0; i < source.count; i += 1) {
      const p = new Vector3().fromBufferAttribute(source, i).applyMatrix4(matrix);
      source.setXYZ(i, p.x, p.y, p.z);
    }
    body.matrix = matrix;
    body.solid.frame = { origin: [12, -5, 7], x: [0, 0, -1], y: [0, 1, 0], z: [1, 0, 0] };
    const crown = extractScanCrown(source.array, scan.seg.faceTooth, 11, body.solid.frame);
    expect(crown).not.toBeNull();
    if (crown === null) { throw new Error("Fixture sem coroa"); }
    expect(crown.baseZ).toBeCloseTo(10);
    const mesh = createVeneerMesh(scan, 11, 0.2, crown.geometry);
    expect(mesh).not.toBeNull();
    if (mesh === null) { throw new Error("Fixture sem lente"); }
    expect(createVeneerMesh(scan, 11, 0.2, crown.geometry)).toBe(mesh);
    const matrixBefore = [...matrix.elements];
    const placement = veneerArchMatrix(matrix, crown.baseZ);
    const before = mesh.positions.slice();
    const count = mesh.positions.length / 6;
    for (let i = 0; i < count; i += 1) {
      const p = new Vector3(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]);
      const actual = p.clone().applyMatrix4(placement);
      const expected = p.clone().add(new Vector3(0, 0, 10)).applyMatrix4(matrix);
      expect(actual.distanceTo(expected)).toBeLessThan(1e-5);
    }
    const stl = new DataView(binaryStl(mesh.positions, mesh.index).buffer);
    for (let i = 0; i < mesh.index.length; i += 1) {
      const vertex = mesh.index[i] ?? 0;
      const offset = 84 + Math.floor(i / 3) * 50 + 12 + (i % 3) * 12;
      for (let k = 0; k < 3; k += 1) { expect(stl.getFloat32(offset + k * 4, true)).toBe(mesh.positions[vertex * 3 + k]); }
    }
    expect(mesh.positions).toEqual(before);
    expect(matrix.elements).toEqual(matrixBefore);
  });
  it("cobre só a face da frente do dente fechado e fica por fora dela", async () => {
    const { BoxGeometry } = await import("three");
    const filled = new BoxGeometry(8, 6, 10, 4, 4, 4).translate(0, 0, 5);
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.4, filled);
    expect(mesh).not.toBeNull();
    const ys: Array<number> = [];
    for (let i = 1; i < (mesh?.positions.length ?? 0); i += 3) { ys.push(mesh?.positions[i] ?? 0); }
    expect(Math.min(...ys)).toBeGreaterThan(2.9);
    expect(Math.max(...ys)).toBeGreaterThan(3.3);
  });
});
```

## src/test/viewer-navigation.test.ts

```typescript
import { describe, expect, it } from "vitest";
import { archCameraDistance, arrowAngles, draggedAngles, DRAG_DEGREES_PER_PIXEL, MAX_TOOTH_ZOOM, MIN_TOOTH_ZOOM, wheelZoom } from "@/lib/viewer-navigation";

describe("movimento direto do visualizador", () => {
  it("mantém a sensibilidade mínima autorizada de 1,25 grau por pixel", () => {
    expect(DRAG_DEGREES_PER_PIXEL).toBeGreaterThanOrEqual(1.25);
  });
  it("segue todo o arraste nos dois eixos, sem guardar velocidade", () => {
    expect(draggedAngles({ yaw: 10, pitch: 5 }, 40, -20)).toEqual({ yaw: 60, pitch: -20 });
    expect(draggedAngles({ yaw: 30, pitch: -5 }, 0, 0)).toEqual({ yaw: 30, pitch: -5 });
  });

  it("limita a inclinação a noventa graus", () => {
    expect(draggedAngles({ yaw: 0, pitch: 89 }, 0, 40).pitch).toBe(90);
    expect(draggedAngles({ yaw: 0, pitch: -89 }, 0, -40).pitch).toBe(-90);
  });
});

describe("setas do painel selecionado", () => {
  it("gira dez graus para os lados", () => {
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowRight")).toEqual({ yaw: 20, pitch: 5 });
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowLeft")).toEqual({ yaw: 0, pitch: 5 });
  });

  it("muda somente o ângulo vertical para cima e para baixo", () => {
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowUp")).toEqual({ yaw: 10, pitch: -5 });
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowDown")).toEqual({ yaw: 10, pitch: 15 });
  });
});

describe("rodinha do dente", () => {
  it("aproxima ao rolar para cima e afasta ao rolar para baixo", () => {
    expect(wheelZoom(1, -100)).toBeGreaterThan(1);
    expect(wheelZoom(1, 100)).toBeLessThan(1);
  });

  it("normaliza linhas e limita o zoom", () => {
    expect(wheelZoom(1, -10, 1)).toBeCloseTo(wheelZoom(1, -160));
    expect(wheelZoom(1, -100_000)).toBe(MAX_TOOTH_ZOOM);
    expect(wheelZoom(1, 100_000)).toBe(MIN_TOOTH_ZOOM);
  });
});

describe("enquadramento e reset da arcada", () => {
  it("preserva a distância padrão em paisagem", () => {
    expect(archCameraDistance(1024, 560, 26, 34)).toBe(26);
  });
  it("afasta a câmera no painel estreito sem deformar a arcada", () => {
    expect(archCameraDistance(329, 420, 26, 34)).toBeGreaterThan(26);
  });
  it("mantém uma distância finita antes de o painel receber dimensões", () => {
    expect(Number.isFinite(archCameraDistance(0, 0, 26, 34))).toBe(true);
  });
});
```

## src/test/tooth-render.test.ts

```typescript
import { describe, expect, it } from "vitest";
import { nearestView, RENDER_YAWS, rootWording, toothViewPlanKey } from "@/lib/tooth-render";

describe("tooth render views", () => {
  it("uma imagem antiga não cobre um implante ou uma lente diferente", () => {
    const original = toothViewPlanKey(11, false, false);
    const implant = { type: "conico", material: "ti4", crown: true };
    const implanted = toothViewPlanKey(11, false, false, implant);
    expect(implanted).not.toBe(original);
    expect(toothViewPlanKey(11, false, false, null, "ultrafina")).not.toBe(original);
    expect(toothViewPlanKey(11, false, true, implant)).not.toBe(implanted);
    expect(toothViewPlanKey(11, false, false, { ...implant, crown: false })).not.toBe(implanted);
    expect(toothViewPlanKey(11, false, false, { ...implant, material: "zirconia" })).not.toBe(implanted);
    expect(toothViewPlanKey(11, false, false, { ...implant, type: "cilindrico" })).not.toBe(implanted);
  });
  it("has one subdivision every 90 degrees (8 views)", () => { expect(RENDER_YAWS).toHaveLength(8); });
  it("picks the closest view, wrapping around", () => {
    expect(nearestView(20)).toBe(0);
    expect(nearestView(30)).toBe(1);
    expect(nearestView(350)).toBe(0);
    expect(nearestView(-50)).toBe(7);
    expect(nearestView(540)).toBe(4);
  });
  it("describes three roots on upper molars and two on lower molars", () => {
    expect(rootWording(16)).toContain("three");
    expect(rootWording(36)).toContain("two");
    expect(rootWording(11)).toContain("single");
  });
});

describe("isolated tooth views chosen by the owner", () => {
  it("has 10 views: 8 around every 45°, crown top and root tip", async () => {
    const { TOOTH_VIEWS, nearestToothView } = await import("@/lib/tooth-render");
    expect(TOOTH_VIEWS).toHaveLength(10);
    expect(TOOTH_VIEWS.slice(0, 8).map((v) => v.yaw)).toEqual([0, 45, 90, 135, 180, 225, 270, 315]);
    expect(TOOTH_VIEWS[8]?.label).toBe("Topo da coroa");
    expect(TOOTH_VIEWS[9]?.label).toBe("Ponta da raiz");
    expect(nearestToothView(10, 70)).toBe(8);
    expect(nearestToothView(10, -70)).toBe(9);
    expect(nearestToothView(90, 0)).toBe(2);
  });
  it("renders the tooth in pearl white and shows the red canal only when asked", async () => {
    const { toothRenderPrompt } = await import("@/lib/tooth-render");
    expect(toothRenderPrompt(16, false)).toContain("pearl-white");
    expect(toothRenderPrompt(16, false)).not.toContain("red root canals");
    expect(toothRenderPrompt(16, true)).toContain("red root canals");
  });
  it("limpa falhas do STL sem trocar a coroa real por um dente genérico", async () => {
    const { toothRenderPrompt } = await import("@/lib/tooth-render");
    const prompt = toothRenderPrompt(16, false);
    expect(prompt).toContain("remove only STL scan holes");
    expect(prompt).toContain("Do not substitute a generic stock crown");
  });
});
```
