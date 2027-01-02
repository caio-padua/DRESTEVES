// Folga da mordida: quanto a borda de cada dente pode subir até encostar no dente da outra arcada, lida no escaneamento como a mordida foi registrada.
// É leitura vertical de superfície: não mede força, guia de movimento nem contato de lado. Sai como ESTIMADO.
import type { CrownInput } from "./arch-measure";

/** Vertical room above the edge of each tooth, in millimetres; infinite where no opposing tooth stands over the edge. */
export type BiteRoom = ReadonlyMap<number, number>;

const CELL = 0.5;
const BAND = 1;
const UNDER = 0.3;
const key = (x: number, y: number): number => Math.floor(x / CELL) * 100_003 + Math.floor(y / CELL);

function quantile(values: Array<number>, fraction: number): number {
  values.sort((a, b): number => a - b);
  return values[Math.min(values.length - 1, Math.max(0, Math.round(fraction * (values.length - 1))))] ?? 0;
}

/**
 * Reads, for each crown, how far its edge is from the opposing arch straight along the bite.
 * @param crowns - Crowns of the arch being planned.
 * @param opposing - Surfaces of the other arch, in the same scan millimetres, as loose points.
 * @returns Room per tooth: zero where the scan already shows contact, infinite where nothing stands over the edge.
 */
export function biteRoom(crowns: ReadonlyArray<CrownInput>, opposing: ReadonlyArray<ArrayLike<number>>): Map<number, number> {
  const out = new Map<number, number>();
  const first = crowns[0];
  if (first === undefined || opposing.length === 0) { return out; }
  const sign = first.z[2] >= 0 ? 1 : -1;
  for (const crown of crowns) {
    const count = Math.floor(crown.points.length / 3);
    if (count < 30) { continue; }
    const levels: Array<number> = [];
    for (let i = 0; i < count; i += 1) { levels.push(sign * (crown.points[i * 3 + 2] ?? 0)); }
    const edge = quantile([...levels], 0.98);
    const band: Array<number> = [];
    let left = Number.POSITIVE_INFINITY; let right = Number.NEGATIVE_INFINITY; let near = Number.POSITIVE_INFINITY; let far = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < count; i += 1) {
      if ((levels[i] ?? 0) < edge - BAND) { continue; }
      const x = crown.points[i * 3] ?? 0;
      const y = crown.points[i * 3 + 1] ?? 0;
      band.push(i);
      left = Math.min(left, x); right = Math.max(right, x); near = Math.min(near, y); far = Math.max(far, y);
    }
    // Over each cell of the edge, the opposing surface nearest to it. A surface beside the tooth and under its edge is not over it.
    const nearest = new Map<number, number>();
    for (const points of opposing) {
      for (let i = 0; i + 2 < points.length; i += 3) {
        const x = points[i] ?? 0;
        const y = points[i + 1] ?? 0;
        const level = sign * (points[i + 2] ?? 0);
        if (x < left || x > right || y < near || y > far || level < edge - UNDER) { continue; }
        const cell = key(x, y);
        const known = nearest.get(cell);
        if (known === undefined || level < known) { nearest.set(cell, level); }
      }
    }
    const gaps: Array<number> = [];
    for (const i of band) {
      const over = nearest.get(key(crown.points[i * 3] ?? 0, crown.points[i * 3 + 1] ?? 0));
      // What rises is the edge itself: the room of every point of the band is counted from the edge.
      if (over !== undefined) { gaps.push(over - edge); }
    }
    // An edge with almost nothing over it stands in front of, or outside, the other arch.
    out.set(crown.fdi, gaps.length < Math.max(5, band.length * 0.05) ? Number.POSITIVE_INFINITY : Math.max(0, quantile(gaps, 0.1)));
  }
  return out;
}
