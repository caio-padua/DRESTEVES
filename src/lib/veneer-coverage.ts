import { Triangle, Vector3 } from "three";
import type { BufferGeometry, Matrix4 } from "three";

export type MarginCoverage = { within: number; sampled: number; worstMm: number };
// Compare measured buccal seam with the intaglio triangles of the actual export geometry.
export function measureMargin(
  points: ReadonlyArray<[number, number, number]>,
  geometry: BufferGeometry,
  toScan: Matrix4,
): MarginCoverage | null {
  const pos = geometry.getAttribute("position");
  const index = geometry.index;
  if (points.length === 0 || index === null || pos.count % 2 !== 0) {
    return null;
  }
  const inverse = toScan.clone().invert();
  const count = Math.min(32, points.length);
  const samples: Array<{ point: Vector3; squared: number }> = [];
  for (let i = 0; i < count; i++) {
    const p = points[Math.round((i * (points.length - 1)) / Math.max(1, count - 1))];
    if (p !== undefined) {
      samples.push({ point: new Vector3(...p).applyMatrix4(inverse), squared: Infinity });
    }
  }
  const tri = new Triangle();
  const nearest = new Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    if (Math.max(a, b, c) >= pos.count / 2) {
      continue;
    }
    tri.a.fromBufferAttribute(pos, a);
    tri.b.fromBufferAttribute(pos, b);
    tri.c.fromBufferAttribute(pos, c);
    for (const sample of samples) {
      tri.closestPointToPoint(sample.point, nearest);
      sample.squared = Math.min(sample.squared, sample.point.distanceToSquared(nearest));
    }
  }
  const worstMm = Math.sqrt(Math.max(...samples.map((s): number => s.squared)));
  return Number.isFinite(worstMm)
    ? {
        within: samples.filter((s): boolean => s.squared <= 0.25 ** 2).length,
        sampled: samples.length,
        worstMm,
      }
    : null;
}
