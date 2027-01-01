// Medidas de cada coroa da arcada do exame para a proposição de lentes: largura, borda, gengiva e o quanto a face está à frente ou atrás da curva da arcada.
import type { ToothMeasure } from "./lens-proposal";

type Vec = readonly [number, number, number];
/** One crown of the scan: its original vertices and the frame the engine gave it (x mesio-distal, y buccal, z toward the edge). */
export type CrownInput = { fdi: number; points: ArrayLike<number>; origin: Vec; x: Vec; y: Vec; z: Vec };

const isLeft = (fdi: number): boolean => Math.floor(fdi / 10) === 2 || Math.floor(fdi / 10) === 3;

function quantile(sorted: ReadonlyArray<number>, fraction: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(fraction * (sorted.length - 1))))] ?? 0;
}

/**
 * Least squares through a small basis, by normal equations and elimination.
 * @param rows - Basis terms of each sample.
 * @param values - Value of each sample.
 * @returns One coefficient per basis term; zeros when the system is singular.
 */
export function fit(rows: ReadonlyArray<ReadonlyArray<number>>, values: ReadonlyArray<number>): Array<number> {
  const n = rows[0]?.length ?? 0;
  const a = Array.from({ length: n }, (_, i): Array<number> => Array.from({ length: n + 1 }, (__, j): number => rows.reduce((sum, row, k): number => sum + (row[i] ?? 0) * (j === n ? (values[k] ?? 0) : (row[j] ?? 0)), 0)));
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) { if (Math.abs(a[row]?.[col] ?? 0) > Math.abs(a[pivot]?.[col] ?? 0)) { pivot = row; } }
    const top = a[pivot];
    const current = a[col];
    if (top === undefined || current === undefined || Math.abs(top[col] ?? 0) < 1e-12) { return Array.from({ length: n }, (): number => 0); }
    a[pivot] = current;
    a[col] = top;
    for (let row = 0; row < n; row += 1) {
      const line = a[row];
      if (row === col || line === undefined) { continue; }
      const factor = (line[col] ?? 0) / (top[col] ?? 1);
      for (let k = col; k <= n; k += 1) { line[k] = (line[k] ?? 0) - factor * (top[k] ?? 0); }
    }
  }
  return a.map((line, i): number => (line[n] ?? 0) / (line[i] ?? 1));
}

type Read = { fdi: number; width: number; incisal: number; gingival: number; centre: [number, number]; face: [number, number]; tangent: [number, number] };

function read(crown: CrownInput): Read | null {
  const count = Math.floor(crown.points.length / 3);
  if (count < 30) { return null; }
  const sign = crown.z[2] >= 0 ? 1 : -1;
  const m: Array<number> = [];
  const b: Array<number> = [];
  const h: Array<number> = [];
  for (let i = 0; i < count; i += 1) {
    const dx = (crown.points[i * 3] ?? 0) - crown.origin[0];
    const dy = (crown.points[i * 3 + 1] ?? 0) - crown.origin[1];
    const dz = (crown.points[i * 3 + 2] ?? 0) - crown.origin[2];
    m.push(dx * crown.x[0] + dy * crown.x[1] + dz * crown.x[2]);
    b.push(dx * crown.y[0] + dy * crown.y[1] + dz * crown.y[2]);
    h.push(sign * (crown.points[i * 3 + 2] ?? 0));
  }
  const ms = m.toSorted((p, q): number => p - q);
  const bs = b.toSorted((p, q): number => p - q);
  const hs = h.toSorted((p, q): number => p - q);
  const incisal = quantile(hs, 0.98);
  // The gum line that matters to a lens is the one on the face of the tooth.
  const faceSide = quantile(bs, 0.6);
  const facial = h.filter((_, i): boolean => (b[i] ?? 0) >= faceSide).toSorted((p, q): number => p - q);
  const gingival = quantile(facial, 0.03);
  const low = gingival + (incisal - gingival) * 0.4;
  const high = gingival + (incisal - gingival) * 0.8;
  const band = b.filter((_, i): boolean => (h[i] ?? 0) >= low && (h[i] ?? 0) <= high).toSorted((p, q): number => p - q);
  const out = band.length === 0 ? quantile(bs, 0.95) : quantile(band, 0.95);
  const mid = (quantile(ms, 0.02) + quantile(ms, 0.98)) / 2;
  const at = (along: number, across: number): [number, number] => [crown.origin[0] + crown.x[0] * along + crown.y[0] * across, crown.origin[1] + crown.x[1] * along + crown.y[1] * across];
  const length = Math.hypot(crown.x[0], crown.x[1]);
  return { fdi: crown.fdi, width: quantile(ms, 0.98) - quantile(ms, 0.02), incisal, gingival, centre: at(mid, (quantile(bs, 0.02) + quantile(bs, 0.98)) / 2), face: at(mid, out), tangent: length < 1e-9 ? [1, 0] : [crown.x[0] / length, crown.x[1] / length] };
}

const mean = (list: ReadonlyArray<Read>, axis: 0 | 1): number => list.reduce((sum, r): number => sum + r.centre[axis], 0) / list.length;

type Layout = { reads: Array<Read>; flat: (p: readonly [number, number]) => [number, number]; unflat: (p: readonly [number, number]) => [number, number]; value: (x: number) => number };

// Left and right of the patient come from the teeth themselves, so the scan may sit at any angle. The curve is the smooth arch through the faces of the smile teeth.
function layoutOf(crowns: ReadonlyArray<CrownInput>): Layout | null {
  const reads = crowns.flatMap((crown): Array<Read> => { const r = read(crown); return r === null ? [] : [r]; });
  const rights = reads.filter((r): boolean => !isLeft(r.fdi));
  const lefts = reads.filter((r): boolean => isLeft(r.fdi));
  if (rights.length === 0 || lefts.length === 0) { return null; }
  const sx = mean(lefts, 0) - mean(rights, 0);
  const sy = mean(lefts, 1) - mean(rights, 1);
  const span = Math.hypot(sx, sy);
  const ux: [number, number] = [sx / span, sy / span];
  const front = reads.filter((r): boolean => r.fdi % 10 <= 2);
  const back = reads.filter((r): boolean => r.fdi % 10 >= 4);
  const forward = front.length > 0 && back.length > 0 ? (mean(front, 0) - mean(back, 0)) * -ux[1] + (mean(front, 1) - mean(back, 1)) * ux[0] : 1;
  const uy: [number, number] = forward >= 0 ? [-ux[1], ux[0]] : [ux[1], -ux[0]];
  const cx = mean(reads, 0);
  const cy = mean(reads, 1);
  const flat = (p: readonly [number, number]): [number, number] => [(p[0] - cx) * ux[0] + (p[1] - cy) * ux[1], (p[0] - cx) * uy[0] + (p[1] - cy) * uy[1]];
  const unflat = (p: readonly [number, number]): [number, number] => [cx + p[0] * ux[0] + p[1] * uy[0], cy + p[0] * ux[1] + p[1] * uy[1]];
  const smile = reads.filter((r): boolean => r.fdi % 10 <= 5);
  const basis = (x: number): Array<number> => (smile.length >= 8 ? [x ** 4, x * x, x, 1] : [x * x, x, 1]);
  const faces = smile.map((r): [number, number] => flat(r.face));
  const curve = fit(faces.map(([x]): Array<number> => basis(x)), faces.map(([, y]): number => y));
  const value = (x: number): number => basis(x).reduce((sum, term, i): number => sum + term * (curve[i] ?? 0), 0);
  return { reads, flat, unflat, value };
}

/** The smooth curve of one arch seen from above: `flat` turns scan x,y into arch coordinates (x toward the patient's left, y forward), `value` is the curve there. */
export type ArchCurve = Omit<Layout, "reads">;

/**
 * Smooth horseshoe of one arch, through the faces of its smile teeth.
 * @param crowns - Crowns of one arch, as the engine separated them.
 * @returns The curve and the change of coordinates, or null without teeth on both sides.
 */
export function archCurve(crowns: ReadonlyArray<CrownInput>): ArchCurve | null {
  const layout = layoutOf(crowns);
  return layout === null ? null : { flat: layout.flat, unflat: layout.unflat, value: layout.value };
}

/**
 * Reads every crown of one arch and places it against the smooth curve of that arch.
 * @param crowns - Crowns of one arch, as the engine separated them.
 * @returns Width, gap to the mesial neighbour, edge and gum heights, and how far each face is in front of the curve.
 */
export function measureArch(crowns: ReadonlyArray<CrownInput>): Array<ToothMeasure> {
  const layout = layoutOf(crowns);
  if (layout === null) { return []; }
  const { reads, flat, value } = layout;
  const order = reads.toSorted((p, q): number => flat(p.centre)[0] - flat(q.centre)[0]);
  return reads.map((r): ToothMeasure => {
    const [x, y] = flat(r.face);
    const slope = (value(x + 0.5) - value(x - 0.5));
    const index = order.indexOf(r);
    // The mesial neighbour is the next tooth toward the midline.
    const neighbour = order[isLeft(r.fdi) ? index - 1 : index + 1];
    let gap = 0;
    if (neighbour !== undefined) {
      const along = Math.abs((neighbour.centre[0] - r.centre[0]) * r.tangent[0] + (neighbour.centre[1] - r.centre[1]) * r.tangent[1]);
      const open = Math.max(0, along - (r.width + neighbour.width) / 2);
      gap = isLeft(neighbour.fdi) === isLeft(r.fdi) ? open : open / 2;
    }
    return { fdi: r.fdi, width: r.width, gapMesial: gap, incisal: r.incisal, gingival: r.gingival, facial: r.fdi % 10 <= 5 ? (y - value(x)) / Math.hypot(1, slope) : 0 };
  });
}

/**
 * Distance between the two upper canine tips, which gives the scale to a front photo.
 * @param crowns - Crowns of the upper arch.
 * @returns Millimetres, or null without both canines.
 */
export function intercanineOf(crowns: ReadonlyArray<CrownInput>): number | null {
  const tips = crowns.filter((c): boolean => c.fdi === 13 || c.fdi === 23).flatMap((c): Array<[number, number]> => { const r = read(c); return r === null ? [] : [r.centre]; });
  const [a, b] = tips;
  return a === undefined || b === undefined ? null : Math.hypot(a[0] - b[0], a[1] - b[1]);
}
