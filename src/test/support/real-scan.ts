// Apoio das vistorias no escaneamento real: leitura do STL, régua independente do motor e conferência de peça fechada.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Matrix4, Vector3 } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import type { ArchCompilation } from "../../lib/arch-compiler";
import type { SimJaw } from "../../lib/scan-simulation";
import { toLocal } from "../../lib/tooth-reconstruction";
import type { SolidMesh, ToothFrame, ToothSolid } from "../../lib/tooth-reconstruction";

export type Spread = { medianaMm: number; p95Mm: number; maxMm: number };

export const round = (value: number, digits = 2): number => {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

export function openEdges(mesh: SolidMesh): number {
  const uses = new Map<number, number>();
  const count = mesh.positions.length / 3;
  for (let i = 0; i < mesh.index.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = mesh.index[i + k] ?? 0;
      const b = mesh.index[i + ((k + 1) % 3)] ?? 0;
      const key = Math.min(a, b) * count + Math.max(a, b);
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const n of uses.values()) {
    if (n !== 2) {
      open += 1;
    }
  }
  return open;
}

export function soup(mesh: SolidMesh): Float32Array {
  const out = new Float32Array(mesh.index.length * 3);
  for (let i = 0; i < mesh.index.length; i += 1) {
    const v = (mesh.index[i] ?? 0) * 3;
    out[i * 3] = mesh.positions[v] ?? 0;
    out[i * 3 + 1] = mesh.positions[v + 1] ?? 0;
    out[i * 3 + 2] = mesh.positions[v + 2] ?? 0;
  }
  return out;
}

// Exact distance from points to a triangle soup (nine numbers per triangle), with a box reject.
export function distances(points: ArrayLike<number>, triangles: Float32Array): Array<number> {
  const count = triangles.length / 9;
  const boxes = new Float32Array(count * 6);
  for (let t = 0; t < count; t += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      const a = triangles[t * 9 + axis] ?? 0;
      const b = triangles[t * 9 + 3 + axis] ?? 0;
      const c = triangles[t * 9 + 6 + axis] ?? 0;
      boxes[t * 6 + axis] = Math.min(a, b, c);
      boxes[t * 6 + 3 + axis] = Math.max(a, b, c);
    }
  }
  const p = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const ab = new Vector3();
  const ac = new Vector3();
  const ap = new Vector3();
  const closest = new Vector3();
  const out: Array<number> = [];
  for (let i = 0; i < points.length; i += 3) {
    p.set(points[i] ?? 0, points[i + 1] ?? 0, points[i + 2] ?? 0);
    let best = Infinity;
    for (let t = 0; t < count; t += 1) {
      let reject = 0;
      for (let axis = 0; axis < 3; axis += 1) {
        const v = p.getComponent(axis);
        const gap = Math.max((boxes[t * 6 + axis] ?? 0) - v, v - (boxes[t * 6 + 3 + axis] ?? 0), 0);
        reject += gap * gap;
      }
      if (reject >= best) {
        continue;
      }
      a.fromArray(triangles, t * 9);
      b.fromArray(triangles, t * 9 + 3);
      c.fromArray(triangles, t * 9 + 6);
      ab.subVectors(b, a);
      ac.subVectors(c, a);
      ap.subVectors(p, a);
      const d1 = ab.dot(ap);
      const d2 = ac.dot(ap);
      const d00 = ab.dot(ab);
      const d01 = ab.dot(ac);
      const d11 = ac.dot(ac);
      const denom = d00 * d11 - d01 * d01;
      let u = denom === 0 ? 0 : (d11 * d1 - d01 * d2) / denom;
      let v = denom === 0 ? 0 : (d00 * d2 - d01 * d1) / denom;
      if (u < 0 || v < 0 || u + v > 1) {
        // Outside the face: the closest point lies on one of the three edges.
        let edgeBest = Infinity;
        const edges: ReadonlyArray<readonly [Vector3, Vector3]> = [[a, b], [b, c], [c, a]];
        for (const [from, to] of edges) {
          const dir = ab.subVectors(to, from);
          const len = dir.dot(dir);
          const s = len === 0 ? 0 : Math.min(1, Math.max(0, ac.subVectors(p, from).dot(dir) / len));
          closest.copy(from).addScaledVector(dir, s);
          edgeBest = Math.min(edgeBest, closest.distanceToSquared(p));
        }
        best = Math.min(best, edgeBest);
        continue;
      }
      u = Math.max(0, u);
      v = Math.max(0, v);
      closest.copy(a).addScaledVector(ab, u).addScaledVector(ac, v);
      best = Math.min(best, closest.distanceToSquared(p));
    }
    out.push(Math.sqrt(best));
  }
  return out;
}

export function spread(values: Array<number>): Spread | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = values.toSorted((x, y): number => x - y);
  const at = (q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
  return { medianaMm: round(at(0.5), 3), p95Mm: round(at(0.95), 3), maxMm: round(sorted.at(-1) ?? 0, 3) };
}

export function frameMatrix(frame: ToothFrame): Matrix4 {
  return new Matrix4()
    .makeBasis(new Vector3(...frame.x), new Vector3(...frame.y), new Vector3(...frame.z))
    .setPosition(...frame.origin);
}

export type Loaded = { positions: Float32Array; normals: Float32Array; sha256: string };
export function load(dir: string, jaw: SimJaw): Loaded {
  const file = readFileSync(path.join(dir, jaw + ".stl"));
  const geometry = new STLLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  geometry.computeVertexNormals();
  return {
    positions: Float32Array.from(geometry.getAttribute("position").array),
    normals: Float32Array.from(geometry.getAttribute("normal").array),
    sha256: createHash("sha256").update(file).digest("hex"),
  };
}

// Original scan triangles of one tooth, expressed in that tooth's frame.
export function scanTooth(scan: Loaded, compiled: ArchCompilation, solid: ToothSolid): Float32Array {
  const faces = compiled.parts.find((part): boolean => part.label === solid.tooth)?.faces ?? [];
  const arch = new Float32Array(faces.length * 9);
  faces.forEach((face, i): void => {
    arch.set(scan.positions.subarray(face * 9, face * 9 + 9), i * 9);
  });
  return toLocal(arch, solid.frame);
}

