export type DicomSlice = {
  series: string; frame: string; description: string; modality: string;
  rows: number; columns: number; spacing: [number, number];
  orientation: Array<number>; position: Array<number>; location: number;
  pixels: Float32Array; calibrated: boolean;
};
export type TomographyVolume = { slices: Array<DicomSlice>; spacing: [number, number, number]; calibrated: boolean };

/**
 * Rejects mixed series, gaps and shifted grids.
 * @param input - Native slices from one series.
 * @returns Spatially ordered volume preserving original pixels.
 */
export function assembleVolume(input: ReadonlyArray<DicomSlice>): TomographyVolume {
  const slices = input.toSorted((a, b) => a.location - b.location);
  const first = slices[0];
  if (first === undefined || slices.length < 3) { throw new Error("Importe pelo menos três cortes da mesma série para reconstruir em 3D."); }
  for (const slice of slices) {
    if (slice.series !== first.series || slice.frame !== first.frame || slice.rows !== first.rows || slice.columns !== first.columns || slice.orientation.some((n, i) => Math.abs(n - (first.orientation[i] ?? 0)) > 0.001) || slice.spacing.some((n, i) => Math.abs(n - (first.spacing[i] ?? 0)) > 0.001)) { throw new Error("Os cortes devem pertencer à mesma série, orientação e grade de pixels."); }
  }
  const gap = (slices[1]?.location ?? first.location) - first.location;
  if (gap <= 0.001) { throw new Error("A série contém cortes duplicados."); }
  for (let i = 1; i < slices.length; i++) {
    const previous = slices[i-1]; const current = slices[i];
    if (current === undefined || previous === undefined) { continue; }
    if (Math.abs(current.location - previous.location - gap) > Math.max(0.05, gap * 0.05)) { throw new Error("Há cortes ausentes ou espaçamento irregular na série."); }
    const delta = current.position.map((n, j) => n - (previous.position[j] ?? 0));
    for (const start of [0, 3]) {
      if (Math.abs(delta.reduce((sum, n, j) => sum + n * (first.orientation[start+j] ?? 0), 0)) > 0.05) { throw new Error("Série inclinada ou deslocada: precisa de reamostragem especializada."); }
    }
  }
  return { slices, spacing: [first.spacing[1], first.spacing[0], gap], calibrated: slices.every((s) => s.calibrated) };
}

export function windowValue(value: number, center: number, width: number): number {
  return Math.round(Math.max(0, Math.min(255, (value - center + width / 2) / Math.max(1, width) * 255)));
}
