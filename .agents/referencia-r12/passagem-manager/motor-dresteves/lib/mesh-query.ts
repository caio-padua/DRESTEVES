// Consultas exatas sobre uma superfície de triângulos: ponto mais próximo, com o lado em que o ponto está, e primeira batida de um raio.
// Serve à lente assentada e à prova de encaixe; roda no navegador e nos testes, sem depender de tela.

type Point = [number, number, number];

/** Triangle soup with a box tree over it. Nine numbers per face, unit normal per face. */
export type SurfaceTree = {
  triangles: Float64Array;
  normals: Float64Array;
  areas: Float64Array;
  order: Uint32Array;
  boxes: Float64Array;
  links: Int32Array;
};
/** Closest surface point to a query: distance, the same distance negative when the query is behind the face, and the face. */
export type Nearest = { distance: number; signed: number; face: number };
/** First face a ray meets and how far along the ray. */
export type Hit = { t: number; face: number };

const LEAF = 8;
const TIE = 1e-12;

/**
 * Builds the search tree of a surface.
 * @param soup - Nine numbers per triangle, in millimetres.
 * @returns Tree used by nearest and firstHit.
 */
export function surfaceTree(soup: ArrayLike<number>): SurfaceTree {
  const count = Math.floor(soup.length / 9);
  const triangles = new Float64Array(count * 9);
  for (let i = 0; i < count * 9; i += 1) { triangles[i] = soup[i] ?? 0; }
  const normals = new Float64Array(count * 3);
  const areas = new Float64Array(count);
  const centres = new Float64Array(count * 3);
  for (let f = 0; f < count; f += 1) {
    const o = f * 9;
    const ax = triangles[o] ?? 0, ay = triangles[o + 1] ?? 0, az = triangles[o + 2] ?? 0;
    const ux = (triangles[o + 3] ?? 0) - ax, uy = (triangles[o + 4] ?? 0) - ay, uz = (triangles[o + 5] ?? 0) - az;
    const vx = (triangles[o + 6] ?? 0) - ax, vy = (triangles[o + 7] ?? 0) - ay, vz = (triangles[o + 8] ?? 0) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    const scale = length > 0 ? 1 / length : 0;
    normals[f * 3] = nx * scale;
    normals[f * 3 + 1] = ny * scale;
    normals[f * 3 + 2] = nz * scale;
    areas[f] = length / 2;
    centres[f * 3] = ax + (ux + vx) / 3;
    centres[f * 3 + 1] = ay + (uy + vy) / 3;
    centres[f * 3 + 2] = az + (uz + vz) / 3;
  }
  const order = new Uint32Array(count);
  for (let f = 0; f < count; f += 1) { order[f] = f; }
  const boxes: Array<number> = [];
  const links: Array<number> = [];
  const add = (start: number, end: number): number => {
    boxes.push(Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity);
    links.push(-1, -1, start, end);
    return links.length / 4 - 1;
  };
  const pending: Array<number> = count > 0 ? [add(0, count)] : [];
  while (pending.length > 0) {
    const node = pending.pop() ?? 0;
    const start = links[node * 4 + 2] ?? 0;
    const end = links[node * 4 + 3] ?? 0;
    const spread = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = start; i < end; i += 1) {
      const f = order[i] ?? 0;
      for (let k = 0; k < 9; k += 1) {
        const axis = k % 3;
        const value = triangles[f * 9 + k] ?? 0;
        boxes[node * 6 + axis] = Math.min(boxes[node * 6 + axis] ?? 0, value);
        boxes[node * 6 + 3 + axis] = Math.max(boxes[node * 6 + 3 + axis] ?? 0, value);
      }
      for (let axis = 0; axis < 3; axis += 1) {
        const value = centres[f * 3 + axis] ?? 0;
        spread[axis] = Math.min(spread[axis] ?? 0, value);
        spread[axis + 3] = Math.max(spread[axis + 3] ?? 0, value);
      }
    }
    if (end - start <= LEAF) { continue; }
    const sizes = [0, 1, 2].map((axis): number => (spread[axis + 3] ?? 0) - (spread[axis] ?? 0));
    const axis = sizes.indexOf(Math.max(...sizes));
    order.subarray(start, end).sort((a, b): number => (centres[a * 3 + axis] ?? 0) - (centres[b * 3 + axis] ?? 0));
    const mid = (start + end) >> 1;
    const left = add(start, mid);
    const right = add(mid, end);
    links[node * 4] = left;
    links[node * 4 + 1] = right;
    pending.push(left, right);
  }
  return { triangles, normals, areas, order, boxes: Float64Array.from(boxes), links: Int32Array.from(links) };
}

function boxGap(tree: SurfaceTree, node: number, x: number, y: number, z: number): number {
  const b = tree.boxes;
  const o = node * 6;
  const dx = Math.max((b[o] ?? 0) - x, 0, x - (b[o + 3] ?? 0));
  const dy = Math.max((b[o + 1] ?? 0) - y, 0, y - (b[o + 4] ?? 0));
  const dz = Math.max((b[o + 2] ?? 0) - z, 0, z - (b[o + 5] ?? 0));
  return dx * dx + dy * dy + dz * dz;
}

// Closest point of one triangle to the query, as the vector from that point to the query.
function offset(t: Float64Array, o: number, x: number, y: number, z: number, out: Point): void {
  const ax = t[o] ?? 0, ay = t[o + 1] ?? 0, az = t[o + 2] ?? 0;
  const abx = (t[o + 3] ?? 0) - ax, aby = (t[o + 4] ?? 0) - ay, abz = (t[o + 5] ?? 0) - az;
  const acx = (t[o + 6] ?? 0) - ax, acy = (t[o + 7] ?? 0) - ay, acz = (t[o + 8] ?? 0) - az;
  const apx = x - ax, apy = y - ay, apz = z - az;
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  let v = 0;
  let w = 0;
  if (d1 > 0 || d2 > 0) {
    const d3 = d1 - (abx * abx + aby * aby + abz * abz);
    const d4 = d2 - (abx * acx + aby * acy + abz * acz);
    const d5 = d1 - (abx * acx + aby * acy + abz * acz);
    const d6 = d2 - (acx * acx + acy * acy + acz * acz);
    const vc = d1 * d4 - d3 * d2;
    const vb = d5 * d2 - d1 * d6;
    const va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) {
      v = 1;
    } else if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      v = d1 / (d1 - d3);
    } else if (d6 >= 0 && d5 <= d6) {
      w = 1;
    } else if (vb <= 0 && d2 >= 0 && d6 <= 0) {
      w = d2 / (d2 - d6);
    } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      w = (d4 - d3) / (d4 - d3 + d5 - d6);
      v = 1 - w;
    } else {
      const scale = 1 / (va + vb + vc);
      v = vb * scale;
      w = vc * scale;
    }
  }
  out[0] = apx - abx * v - acx * w;
  out[1] = apy - aby * v - acy * w;
  out[2] = apz - abz * v - acz * w;
}

/**
 * Closest point of the surface to a query point.
 * @param tree - Surface to search.
 * @param x - Query x in millimetres.
 * @param y - Query y in millimetres.
 * @param z - Query z in millimetres.
 * @returns Distance, signed distance (negative behind the closest face) and face; distance is Infinity for an empty surface.
 */
export function nearest(tree: SurfaceTree, x: number, y: number, z: number): Nearest {
  let best = Infinity;
  let face = -1;
  let side = 0;
  const stack: Array<number> = tree.links.length > 0 ? [0] : [];
  const gap: Point = [0, 0, 0];
  while (stack.length > 0) {
    const node = stack.pop() ?? 0;
    if (boxGap(tree, node, x, y, z) > best + TIE) { continue; }
    const left = tree.links[node * 4] ?? -1;
    if (left >= 0) {
      const right = tree.links[node * 4 + 1] ?? -1;
      if (boxGap(tree, left, x, y, z) < boxGap(tree, right, x, y, z)) { stack.push(right, left); } else { stack.push(left, right); }
      continue;
    }
    const end = tree.links[node * 4 + 3] ?? 0;
    for (let i = tree.links[node * 4 + 2] ?? 0; i < end; i += 1) {
      const f = tree.order[i] ?? 0;
      offset(tree.triangles, f * 9, x, y, z, gap);
      const d = gap[0] * gap[0] + gap[1] * gap[1] + gap[2] * gap[2];
      if (d > best + TIE) { continue; }
      const s = gap[0] * (tree.normals[f * 3] ?? 0) + gap[1] * (tree.normals[f * 3 + 1] ?? 0) + gap[2] * (tree.normals[f * 3 + 2] ?? 0);
      // On an edge or a corner several faces tie; the one facing the query most squarely decides the side.
      if (d < best - TIE || Math.abs(s) > Math.abs(side)) {
        side = s;
        face = f;
      }
      best = Math.min(best, d);
    }
  }
  const distance = face < 0 ? Infinity : Math.sqrt(best);
  return { distance, signed: side < 0 ? -distance : distance, face };
}

/**
 * First face met by a ray.
 * @param tree - Surface to search.
 * @param origin - Ray start.
 * @param direction - Ray direction; t is measured in its length.
 * @param from - Smallest accepted t.
 * @returns The hit, or null when the ray leaves without touching.
 */
export function firstHit(tree: SurfaceTree, origin: Readonly<Point>, direction: Readonly<Point>, from = 1e-6): Hit | null {
  let best = Infinity;
  let face = -1;
  const stack: Array<number> = tree.links.length > 0 ? [0] : [];
  const t = tree.triangles;
  const [ox, oy, oz] = origin;
  const [dx, dy, dz] = direction;
  while (stack.length > 0) {
    const node = stack.pop() ?? 0;
    let near = from;
    let far = best;
    let inside = true;
    for (let axis = 0; axis < 3 && inside; axis += 1) {
      const o = origin[axis] ?? 0;
      const d = direction[axis] ?? 0;
      const low = tree.boxes[node * 6 + axis] ?? 0;
      const high = tree.boxes[node * 6 + 3 + axis] ?? 0;
      if (d === 0) {
        inside = o >= low && o <= high;
      } else {
        const a = (low - o) / d;
        const b = (high - o) / d;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
      }
    }
    if (!inside || near > far + 1e-9) { continue; }
    const left = tree.links[node * 4] ?? -1;
    if (left >= 0) {
      stack.push(left, tree.links[node * 4 + 1] ?? -1);
      continue;
    }
    const end = tree.links[node * 4 + 3] ?? 0;
    for (let i = tree.links[node * 4 + 2] ?? 0; i < end; i += 1) {
      const f = tree.order[i] ?? 0;
      const o = f * 9;
      const ax = t[o] ?? 0, ay = t[o + 1] ?? 0, az = t[o + 2] ?? 0;
      const e1x = (t[o + 3] ?? 0) - ax, e1y = (t[o + 4] ?? 0) - ay, e1z = (t[o + 5] ?? 0) - az;
      const e2x = (t[o + 6] ?? 0) - ax, e2y = (t[o + 7] ?? 0) - ay, e2z = (t[o + 8] ?? 0) - az;
      const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
      const det = e1x * hx + e1y * hy + e1z * hz;
      if (Math.abs(det) < 1e-14) { continue; }
      const sx = ox - ax, sy = oy - ay, sz = oz - az;
      const u = (sx * hx + sy * hy + sz * hz) / det;
      if (u < -1e-9 || u > 1 + 1e-9) { continue; }
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
      const v = (dx * qx + dy * qy + dz * qz) / det;
      if (v < -1e-9 || u + v > 1 + 1e-9) { continue; }
      const at = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (at >= from && at < best) {
        best = at;
        face = f;
      }
    }
  }
  return face < 0 ? null : { t: best, face };
}
