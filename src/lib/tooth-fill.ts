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
  const grid = buildGrid(scan, options.reach, options.window);
  const reachSq = options.reach * options.reach;
  const target = new Float32Array(positions.length);
  for (let v = 0; v < count; v += 1) {
    if (moldable[v] !== 1) { continue; }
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
  for (let v = 0; v < count; v += 1) {
    const w = weights[v] ?? 0;
    if (w <= 0) { continue; }
    for (let k = 0; k < 3; k += 1) {
      const p = positions[v * 3 + k] ?? 0;
      positions[v * 3 + k] = p + ((target[v * 3 + k] ?? p) - p) * w;
    }
  }
  relax(positions, neighbours, moldable, weights, 4);
  return weights;
}

/**
 * Laplacian relaxation of moldable vertices, strongest where the scan did not hold them.
 * @param positions - Vertex positions, mutated.
 * @param neighbours - Vertex adjacency.
 * @param moldable - Vertices allowed to move.
 * @param weights - Scan hold per vertex.
 * @param passes - Number of passes.
 */
function relax(positions: Float32Array, neighbours: ReadonlyArray<ReadonlySet<number>>, moldable: Uint8Array, weights: Float32Array, passes: number): void {
  const count = positions.length / 3;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = Float32Array.from(positions);
    for (let v = 0; v < count; v += 1) {
      const adj = neighbours[v];
      if (moldable[v] !== 1 || adj === undefined || adj.size === 0) { continue; }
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
  const band = Math.max(1, crownHeight * 0.22);
  if (heightAboveMargin < 0) { return 1 - smoothstep(0, 0.8, -heightAboveMargin); }
  const fade = 1 - smoothstep(band * 0.35, band, heightAboveMargin);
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
