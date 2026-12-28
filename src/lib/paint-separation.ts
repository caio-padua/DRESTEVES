// Voto da cervical sobre a arcada do exame. A separação e o preenchimento são do motor, os mesmos do Odontograma;
// a pintura por IA entra como uma das fontes do voto e nunca recorta a arcada.
import { compileScan } from "./arch-compiler";
import type { ArchCompilation } from "./arch-compiler";
import { engineLabels } from "./arch-split";
import { VOTE_GUM, voteCervical } from "./cervical-vote";
import type { SourceLabels, ToothVote, VoteSource } from "./cervical-vote";
import { cleanSpeckle, doubtfulTeeth, fillUnvoted, paintDoubt, projectPaint } from "./painted-tissue";
import type { PaintView } from "./painted-tissue";
import { cleanFaceIndices } from "./scan-inspection";
import { faceCentroids, GINGIVA } from "./scan-marking";
import { toothSegmentation } from "./scan-simulation";
import type { SimJaw } from "./scan-simulation";

export type SeparationJob = {
  positions: Float32Array;
  normals: Float32Array;
  jaw: SimJaw;
  gumLine: number;
  paint: { views: Array<PaintView>; toothColor: string } | null;
  /** Stored reference separation: one tooth per original triangle, zero for gum. */
  reference: Uint8Array | null;
};
/** Vote count of the painting on one arch and what is left in disagreement with the separation in use. */
export type PaintNumbers = { faces: number; voted: number; unvoted: number; filled: number; blank: number; uncertain: number; uncertainMm2: number; doubtful: Array<number> };
export type JawSeparation = {
  compiled: ArchCompilation;
  /** Painted tissue per original triangle after the neighbourhood fill; null without a painting. */
  marks: Uint8Array | null;
  /** Triangles where the painting and the separation in use still disagree. */
  uncertain: Uint8Array | null;
  numbers: PaintNumbers | null;
  votes: Array<ToothVote>;
  sources: Array<VoteSource>;
};
export type SeparationMessage = { kind: "phase"; completed: number } | { kind: "done"; data: JawSeparation } | { kind: "error"; message: string };
export const SEPARATION_PHASES = 9;

/**
 * The engine's own reading of the scan, with no outside marks: one tooth per original triangle, zero for gum.
 * @param job Scan triangles, arch and contour adjustment.
 * @returns Tooth per original triangle.
 */
export function engineTeeth(job: Pick<SeparationJob, "positions" | "normals" | "jaw" | "gumLine">): Uint8Array {
  const kept = cleanFaceIndices(job.positions);
  const positions = new Float32Array(kept.length * 9);
  const normals = new Float32Array(kept.length * 3);
  kept.forEach((face, i): void => {
    positions.set(job.positions.subarray(face * 9, face * 9 + 9), i * 9);
    normals.set(job.normals.subarray(face * 9, face * 9 + 3), i * 3);
  });
  const seg = toothSegmentation(faceCentroids(positions), normals, job.jaw, job.gumLine);
  const teeth = new Uint8Array(job.positions.length / 9);
  kept.forEach((face, i): void => { teeth[face] = seg.faceTooth[i] ?? 0; });
  return teeth;
}

/**
 * Renames the teeth of an outside separation to the engine's numbers, by the engine tooth each one shares the most triangles with.
 * @param reference Outside tooth per triangle, zero for gum.
 * @param engine Engine tooth per triangle, zero for gum.
 * @returns The outside separation speaking the engine's numbers; an outside tooth with no engine tooth under it keeps its own number.
 */
export function alignTeeth(reference: Uint8Array, engine: Uint8Array): Uint8Array {
  const shared = new Map<number, Map<number, number>>();
  for (let f = 0; f < reference.length; f += 1) {
    const theirs = reference[f] ?? 0; const ours = engine[f] ?? 0;
    if (theirs === 0 || ours === 0) { continue; }
    const row = shared.get(theirs) ?? new Map<number, number>();
    row.set(ours, (row.get(ours) ?? 0) + 1);
    shared.set(theirs, row);
  }
  const rename = new Map<number, number>();
  for (const [theirs, row] of shared) {
    rename.set(theirs, [...row].reduce((best, next) => (next[1] > best[1] ? next : best))[0]);
  }
  return reference.map((label): number => rename.get(label) ?? label);
}

/**
 * Separates one arch with the engine alone, exactly as the Odontograma does, and takes the saved painting only as one source of the cervical vote.
 * @param job Scan, saved painting (or null) and stored reference separation (or null).
 * @param advance Called as each phase ends.
 * @returns The separation in use, the painting's vote count and the cervical vote per tooth.
 */
export function separateJaw(job: SeparationJob, advance?: (completed: number) => void): JawSeparation {
  const faces = job.positions.length / 9;
  const scan = { positions: job.positions, normals: job.normals, jaw: job.jaw, gumLine: job.gumLine };
  const engine = engineTeeth(scan);
  advance?.(1);
  let marks: Uint8Array | null = null;
  let voted = 0;
  let filled = 0;
  if (job.paint !== null) {
    const projected = projectPaint({ [job.jaw]: { positions: job.positions, auto: engine } }, job.paint.views, job.paint.toothColor)[job.jaw];
    marks = projected?.marks ?? new Uint8Array(faces);
    voted = projected?.voted ?? 0;
    advance?.(2);
    filled = fillUnvoted(job.positions, marks);
    cleanSpeckle(job.positions, marks);
  }
  advance?.(3);
  const compiled = compileScan(scan, (completed): void => { advance?.(3 + completed); });
  const final = engineLabels(compiled.parts, faces);
  const sources: Array<SourceLabels> = [];
  let uncertain: Uint8Array | null = null;
  let numbers: PaintNumbers | null = null;
  if (marks !== null) {
    const doubt = paintDoubt(job.positions, final, marks);
    uncertain = doubt.uncertain;
    numbers = { faces, voted, unvoted: faces - voted, filled, blank: marks.reduce((sum, mark) => sum + (mark === 0 ? 1 : 0), 0), uncertain: doubt.faces, uncertainMm2: doubt.areaMm2, doubtful: doubtfulTeeth(doubt) };
    // The painting speaks for itself: its own marks, completed by the engine only where no painted pixel reached.
    const painted = marks;
    sources.push({ source: "pintura", labels: final.map((tooth, face): number => { const mark = painted[face] ?? 0; const own = mark === 0 ? tooth : mark === GINGIVA ? 0 : mark > 100 ? mark - 100 : mark; return own === 0 ? VOTE_GUM : own; }) });
  }
  sources.push({ source: "motor", labels: engine.map((tooth): number => (tooth === 0 ? VOTE_GUM : tooth)) });
  if (job.reference !== null && job.reference.length === faces) {
    sources.push({ source: "referencia", labels: alignTeeth(job.reference, engine).map((tooth): number => (tooth === 0 ? VOTE_GUM : tooth)) });
  }
  const votes = voteCervical(job.positions, sources);
  advance?.(SEPARATION_PHASES);
  return { compiled, marks, uncertain, numbers, votes, sources: sources.map((s) => s.source) };
}
