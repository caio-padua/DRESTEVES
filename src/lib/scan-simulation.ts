import { GINGIVA, UNMARKED } from "@/lib/scan-marking";

/** Arch side of a surface scan: the upper arch carries its base above the teeth. */
export type SimJaw = "upper" | "lower";

/** Appearance the clinician paints over the original scan surface. */
export type Simulation = {
  enabled: boolean;
  gumLine: number;
  gumColor: string;
  toothColor: string;
  roots: boolean;
};

export const defaultSimulation: Simulation = { enabled: false, gumLine: 0.45, gumColor: "#c9767f", toothColor: "#f2ead8", roots: false };

export const gumSwatches: ReadonlyArray<{ color: string; label: string }> = [
  { color: "#c9767f", label: "Coral" },
  { color: "#a8545f", label: "Vinho" },
  { color: "#e0a3a3", label: "Rosa" },
  { color: "#8d5a52", label: "Parda" },
];

export const toothSwatches: ReadonlyArray<{ color: string; label: string }> = [
  { color: "#f7f4ec", label: "BL1" },
  { color: "#f2ead8", label: "BL2" },
  { color: "#e9dcc2", label: "A1" },
  { color: "#ddc9a6", label: "A2" },
];

const ROOT_BINS = 64;
const ROOT_COUNT = 14;
const ROOT_BAND = 0.08;
const ROOT_MIN_PER_BIN = 24;

/**
 * Normalises every triangle centroid to the arch axis: 0 at the biting surface, 1 at the base.
 * @param centroids - xyz per triangle, in scan millimetres.
 * @param jaw - Upper arches put their base above the teeth, lower arches below.
 * @returns One normalised height per triangle.
 */
export function archHeights(centroids: Float32Array, jaw: SimJaw): Float32Array {
  const count = Math.floor(centroids.length / 3);
  const out = new Float32Array(count);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let f = 0; f < count; f++) {
    const z = centroids[f * 3 + 2] ?? 0;
    if (z < min) { min = z; }
    if (z > max) { max = z; }
  }
  const span = max - min === 0 ? 1 : max - min;
  for (let f = 0; f < count; f++) {
    const z = centroids[f * 3 + 2] ?? 0;
    out[f] = jaw === "upper" ? (z - min) / span : (max - z) / span;
  }
  return out;
}

/**
 * Labels every triangle as gingiva or tooth using the gum line.
 * @param centroids - xyz per triangle, in scan millimetres.
 * @param jaw - Upper or lower scan.
 * @param gumLine - Normalised height where the gingiva starts, 0 to 1.
 * @returns One label per triangle.
 */
export function simulateLabels(centroids: Float32Array, jaw: SimJaw, gumLine: number): Uint8Array {
  const heights = archHeights(centroids, jaw);
  const labels = new Uint8Array(heights.length);
  for (let f = 0; f < heights.length; f++) {
    labels[f] = (heights[f] ?? 0) >= gumLine ? GINGIVA : UNMARKED;
  }
  return labels;
}

/** One illustrative root standing on the arch centreline at the gum line. */
export type RootPlacement = { position: [number, number, number]; theta: number; length: number; radius: number };

/**
 * Traces the arch centreline just below the gum line and spreads illustrative roots along it.
 * @param centroids - xyz per triangle, in scan millimetres.
 * @param jaw - Upper or lower scan.
 * @param gumLine - Normalised height where the gingiva starts, 0 to 1.
 * @returns Root placements in scan millimetres.
 */
export function rootPlacements(centroids: Float32Array, jaw: SimJaw, gumLine: number): Array<RootPlacement> {
  const heights = archHeights(centroids, jaw);
  const inBand = (f: number): boolean => {
    const h = heights[f] ?? 0;
    return h < gumLine && h >= gumLine - ROOT_BAND;
  };
  let cx = 0;
  let cy = 0;
  let seen = 0;
  for (let f = 0; f < heights.length; f++) {
    if (!inBand(f)) { continue; }
    cx += centroids[f * 3] ?? 0;
    cy += centroids[f * 3 + 1] ?? 0;
    seen += 1;
  }
  if (seen === 0) { return []; }
  cx /= seen;
  cy /= seen;
  const bins: Array<{ x: number; y: number; z: number; n: number }> = Array.from({ length: ROOT_BINS }, () => ({ x: 0, y: 0, z: 0, n: 0 }));
  for (let f = 0; f < heights.length; f++) {
    if (!inBand(f)) { continue; }
    const dx = (centroids[f * 3] ?? 0) - cx;
    const dy = (centroids[f * 3 + 1] ?? 0) - cy;
    const index = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * ROOT_BINS) % ROOT_BINS;
    const bin = bins[index];
    if (bin === undefined) { continue; }
    bin.x += centroids[f * 3] ?? 0;
    bin.y += centroids[f * 3 + 1] ?? 0;
    bin.z += centroids[f * 3 + 2] ?? 0;
    bin.n += 1;
  }
  const occupied = bins.filter((b) => b.n > ROOT_MIN_PER_BIN);
  if (occupied.length === 0) { return []; }
  const out: Array<RootPlacement> = [];
  for (let k = 0; k < ROOT_COUNT; k++) {
    const bin = occupied[Math.round((k * (occupied.length - 1)) / (ROOT_COUNT - 1))];
    if (bin === undefined || bin.n === 0) { continue; }
    const x = bin.x / bin.n;
    const y = bin.y / bin.n;
    const z = bin.z / bin.n;
    out.push({ position: [x, y, z], theta: Math.atan2(y - cy, x - cx), length: 11, radius: 2.1 });
  }
  return out;
}
