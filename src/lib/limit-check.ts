// Conferência de limite: quanto a peça ajustada pelo laboratório se afastou da peça original.
import type { Limits, LockMode } from "./case-map";
import { nearest, surfaceTree } from "./mesh-query";
import type { SolidMesh } from "./tooth-reconstruction";

export type Deviation = { maxMm: number; p95Mm: number; samples: number };
/** Below this the two files are the same piece: binary STL keeps 32-bit coordinates. */
export const SAME_PIECE_MM = 0.02;
const MAX_SAMPLES = 40_000;

function soup(mesh: SolidMesh): Float64Array {
  const out = new Float64Array(mesh.index.length * 3);
  for (let i = 0; i < mesh.index.length; i += 1) {
    const v = (mesh.index[i] ?? 0) * 3;
    out[i * 3] = mesh.positions[v] ?? 0;
    out[i * 3 + 1] = mesh.positions[v + 1] ?? 0;
    out[i * 3 + 2] = mesh.positions[v + 2] ?? 0;
  }
  return out;
}

function distances(from: SolidMesh, to: SolidMesh, into: Array<number>): void {
  const tree = surfaceTree(soup(to));
  const count = from.positions.length / 3;
  const step = Math.max(1, Math.ceil(count / MAX_SAMPLES));
  for (let v = 0; v < count; v += step) {
    into.push(nearest(tree, from.positions[v * 3] ?? 0, from.positions[v * 3 + 1] ?? 0, from.positions[v * 3 + 2] ?? 0).distance);
  }
  // Face centres catch a flat region that moved without moving any shared vertex.
  const faces = from.index.length / 3;
  const faceStep = Math.max(1, Math.ceil(faces / MAX_SAMPLES));
  for (let f = 0; f < faces; f += faceStep) {
    let x = 0; let y = 0; let z = 0;
    for (let k = 0; k < 3; k += 1) {
      const v = (from.index[f * 3 + k] ?? 0) * 3;
      x += from.positions[v] ?? 0; y += from.positions[v + 1] ?? 0; z += from.positions[v + 2] ?? 0;
    }
    into.push(nearest(tree, x / 3, y / 3, z / 3).distance);
  }
}

/**
 * Distance between two pieces in the same coordinates, measured both ways over the whole piece.
 * @param original Piece the dentist released.
 * @param adjusted Piece the laboratory returned.
 * @returns Largest distance, the distance 95% of the samples stay under, and the sample count.
 */
export function meshDeviation(original: SolidMesh, adjusted: SolidMesh): Deviation {
  if (original.index.length < 3 || adjusted.index.length < 3) { throw new Error("Peça sem triângulos."); }
  const all: Array<number> = [];
  distances(adjusted, original, all);
  distances(original, adjusted, all);
  all.sort((a, b): number => a - b);
  return { maxMm: all.at(-1) ?? 0, p95Mm: all[Math.min(all.length - 1, Math.floor(all.length * 0.95))] ?? 0, samples: all.length };
}

export type LimitVerdict = { status: "dentro" | "fora" | "sem_limite"; limitMm: number | null };

/**
 * Compares the deviation with what the dentist allowed for the piece.
 * @param deviation Measured deviation of the whole piece.
 * @param lock Lock of the piece, or null when no confirmed map covers it.
 * @returns Green inside the limit, red outside, or no limit for a delegated piece.
 */
export function judgeDeviation(deviation: Deviation, lock: { trava: LockMode; limites: Limits | null } | null): LimitVerdict {
  if (lock === null || lock.trava === "delegado") { return { status: "sem_limite", limitMm: null }; }
  const limitMm = lock.trava === "fechado" ? SAME_PIECE_MM : Math.max(SAME_PIECE_MM, lock.limites?.toleranciaMm ?? 0);
  return { status: deviation.maxMm <= limitMm ? "dentro" : "fora", limitMm };
}
