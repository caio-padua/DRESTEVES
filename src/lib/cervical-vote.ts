// Cervical de referência por voto: cada fonte (pintura, geometria do motor, separação de referência) traça onde o dente encontra a gengiva;
// onde duas concordam dentro do limite, o trecho vira referência proposta (ESTIMADO); onde nenhuma dupla concorda, o trecho fica INCERTO.
export type Point = [number, number, number];
export type VoteSource = "pintura" | "motor" | "referencia";
/** One source's reading: for every original triangle, the tooth it belongs to, GUM, or NONE where the source says nothing. */
export type SourceLabels = { source: VoteSource; labels: Uint8Array };
export type VoteBin = { at: Point; lengthMm: number; agreed: boolean; sources: Array<VoteSource> };
export type ToothVote = {
  tooth: number;
  /** Sources that traced this tooth's border at all. */
  traced: Array<VoteSource>;
  referenceMm: number;
  uncertainMm: number;
  /** Proposed reference points, in order around the tooth. */
  reference: Array<Point>;
  /** Midpoints of the stretches no two sources agree on. */
  uncertain: Array<Point>;
  complete: boolean;
  /** Middle value, over the sectors two or more sources traced, of the distance between the two closest sources; null when no sector has two. */
  gapMm: number | null;
  /** Middle distance between each pair of sources, over the sectors both traced. */
  pairs: Array<{ a: VoteSource; b: VoteSource; medianMm: number; sectors: number }>;
};

export const VOTE_TOLERANCE_MM = 0.25;
export const VOTE_BINS = 96;
export const VOTE_GUM = 255;
export const VOTE_NONE = 0;
const REACH = 4;
const ISLAND_MM = 1.5;

type Edge = { a: Point; b: Point; ka: string; kb: string };

function corner(positions: Float32Array, face: number, k: number): Point {
  const o = face * 9 + k * 3;
  return [positions[o] ?? 0, positions[o + 1] ?? 0, positions[o + 2] ?? 0];
}

const name = (p: Point): string => `${String(p[0])},${String(p[1])},${String(p[2])}`;

/**
 * Edges where triangles of one tooth meet gum triangles, per tooth, for one source.
 * @param positions Nine numbers per original triangle.
 * @param labels Tooth, VOTE_GUM or VOTE_NONE per triangle.
 * @returns Border edges per tooth.
 */
export function toothBorders(positions: Float32Array, labels: Uint8Array): Map<number, Array<Edge>> {
  const first = new Map<string, number>();
  const borders = new Map<number, Array<Edge>>();
  for (let face = 0; face < labels.length; face += 1) {
    const mine = labels[face] ?? VOTE_NONE;
    if (mine === VOTE_NONE) { continue; }
    for (let k = 0; k < 3; k += 1) {
      const a = corner(positions, face, k);
      const b = corner(positions, face, (k + 1) % 3);
      const ka = name(a); const kb = name(b);
      const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const other = first.get(key);
      if (other === undefined) { first.set(key, face); continue; }
      const theirs = labels[other] ?? VOTE_NONE;
      const tooth = mine === VOTE_GUM ? theirs : mine;
      if (tooth === VOTE_GUM || (mine !== VOTE_GUM && theirs !== VOTE_GUM)) { continue; }
      const list = borders.get(tooth);
      if (list === undefined) { borders.set(tooth, [{ a, b, ka, kb }]); } else { list.push({ a, b, ka, kb }); }
    }
  }
  for (const [tooth, edges] of borders) { borders.set(tooth, mainLoop(edges)); }
  return borders;
}

// The long connected lines of a tooth's border; islands of the other tissue inside the crown or out in the gum are not its cervical line.
function mainLoop(edges: Array<Edge>): Array<Edge> {
  const parent = new Map<string, string>();
  const root = (key: string): string => {
    let at = key;
    for (let up = parent.get(at); up !== undefined && up !== at; up = parent.get(at)) { at = up; }
    parent.set(key, at);
    return at;
  };
  for (const edge of edges) {
    if (!parent.has(edge.ka)) { parent.set(edge.ka, edge.ka); }
    if (!parent.has(edge.kb)) { parent.set(edge.kb, edge.kb); }
    parent.set(root(edge.ka), root(edge.kb));
  }
  const length = new Map<string, number>();
  for (const edge of edges) {
    const r = root(edge.ka);
    length.set(r, (length.get(r) ?? 0) + Math.hypot(edge.b[0] - edge.a[0], edge.b[1] - edge.a[1], edge.b[2] - edge.a[2]));
  }
  // The cheek side and the tongue side are separate lines when the tooth touches its neighbours, so every long line stays; only short islands go.
  const longest = Math.max(0, ...length.values());
  const floor = Math.max(ISLAND_MM, longest * 0.15);
  return edges.filter((edge): boolean => (length.get(root(edge.ka)) ?? 0) >= floor);
}

const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

type Ring = { points: Array<Point | null>; lengths: Float64Array };

// One source's border folded into angular sectors around the tooth: the mean point and the traced length of each sector.
function ring(edges: ReadonlyArray<Edge>, centre: Point): Ring {
  const sum = new Float64Array(VOTE_BINS * 4);
  const lengths = new Float64Array(VOTE_BINS);
  for (const { a, b } of edges) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const angle = Math.atan2(mid[1] - centre[1], mid[0] - centre[0]);
    const bin = Math.min(VOTE_BINS - 1, Math.floor(((angle + Math.PI) / (2 * Math.PI)) * VOTE_BINS));
    const weight = Math.max(length, 1e-6);
    sum[bin * 4] = (sum[bin * 4] ?? 0) + mid[0] * weight;
    sum[bin * 4 + 1] = (sum[bin * 4 + 1] ?? 0) + mid[1] * weight;
    sum[bin * 4 + 2] = (sum[bin * 4 + 2] ?? 0) + mid[2] * weight;
    sum[bin * 4 + 3] = (sum[bin * 4 + 3] ?? 0) + weight;
    lengths[bin] = (lengths[bin] ?? 0) + length;
  }
  const points = Array.from({ length: VOTE_BINS }, (_, bin): Point | null => {
    const w = sum[bin * 4 + 3] ?? 0;
    return w === 0 ? null : [(sum[bin * 4] ?? 0) / w, (sum[bin * 4 + 1] ?? 0) / w, (sum[bin * 4 + 2] ?? 0) / w];
  });
  // The length a sector stands for is measured along the line through the sector points, so the zigzag of triangle edges does not count twice.
  const span = (from: Point, bin: number, step: number): number => {
    // The next traced sector, a few sectors away at most; further than that is a real gap in the line.
    for (let k = 1; k <= REACH; k += 1) {
      const next = points[(bin + step * k + VOTE_BINS * REACH) % VOTE_BINS] ?? null;
      if (next !== null) { return apart(from, next) / 2; }
    }
    return 0;
  };
  points.forEach((point, bin): void => { lengths[bin] = point === null ? 0 : Math.max(span(point, bin, 1) + span(point, bin, -1), Math.min(lengths[bin] ?? 0, 0.05)); });
  return { points, lengths };
}

/**
 * Votes one tooth's cervical line among the sources that traced it.
 * @param tooth FDI number.
 * @param traces Border edges of this tooth per source, in priority order (the first agreeing source gives the reference point).
 * @param toleranceMm Largest distance at which two sources count as agreeing.
 * @returns Agreed and uncertain lengths with their points.
 */
export function voteTooth(tooth: number, traces: ReadonlyArray<{ source: VoteSource; edges: ReadonlyArray<Edge> }>, toleranceMm = VOTE_TOLERANCE_MM): ToothVote {
  const present = traces.filter((t): boolean => t.edges.length > 0);
  const all = present.flatMap((t) => t.edges);
  const centre: Point = [0, 0, 0];
  for (const { a, b } of all) { centre[0] += (a[0] + b[0]) / 2 / all.length; centre[1] += (a[1] + b[1]) / 2 / all.length; centre[2] += (a[2] + b[2]) / 2 / all.length; }
  const rings = present.map((t) => ({ source: t.source, ...ring(t.edges, centre) }));
  const vote: ToothVote = { tooth, traced: present.map((t) => t.source), referenceMm: 0, uncertainMm: 0, reference: [], uncertain: [], complete: false, gapMm: null, pairs: [] };
  const gaps: Array<number> = [];
  const between = new Map<string, { a: VoteSource; b: VoteSource; list: Array<number> }>();
  for (let bin = 0; bin < VOTE_BINS; bin += 1) {
    const here = rings.flatMap((r) => { const p = r.points[bin] ?? null; return p === null ? [] : [{ source: r.source, at: p, lengthMm: r.lengths[bin] ?? 0 }]; });
    const lead = here[0];
    if (lead === undefined) { continue; }
    const closest = here.flatMap((one, i) => here.slice(i + 1).map((two) => apart(one.at, two.at))).toSorted((a, b) => a - b)[0];
    if (closest !== undefined) { gaps.push(closest); }
    here.forEach((one, i): void => {
      for (const two of here.slice(i + 1)) {
        const key = `${one.source}|${two.source}`;
        const row = between.get(key) ?? { a: one.source, b: two.source, list: [] };
        row.list.push(apart(one.at, two.at));
        between.set(key, row);
      }
    });
    const agreeing = here.find((one) => here.some((two) => two !== one && apart(one.at, two.at) <= toleranceMm));
    if (agreeing === undefined) {
      vote.uncertainMm += lead.lengthMm;
      vote.uncertain.push(lead.at);
    } else {
      vote.referenceMm += agreeing.lengthMm;
      vote.reference.push(agreeing.at);
    }
  }
  vote.complete = vote.referenceMm > 0 && vote.uncertain.length === 0;
  vote.pairs = [...between.values()].map((row) => ({ a: row.a, b: row.b, medianMm: row.list.toSorted((x, y) => x - y)[Math.floor(row.list.length / 2)] ?? 0, sectors: row.list.length }));
  vote.gapMm = gaps.toSorted((a, b) => a - b)[Math.floor(gaps.length / 2)] ?? null;
  return vote;
}

/**
 * Votes every tooth of one arch.
 * @param positions Nine numbers per original triangle.
 * @param sources Readings in priority order.
 * @param toleranceMm Agreement limit.
 * @returns One vote per tooth any source traced, by FDI number.
 */
export function voteCervical(positions: Float32Array, sources: ReadonlyArray<SourceLabels>, toleranceMm = VOTE_TOLERANCE_MM): Array<ToothVote> {
  const borders = sources.map((s) => ({ source: s.source, borders: toothBorders(positions, s.labels) }));
  const teeth = new Set(borders.flatMap((b) => [...b.borders.keys()]));
  return [...teeth].toSorted((a, b) => a - b).map((tooth) => voteTooth(tooth, borders.map((b) => ({ source: b.source, edges: b.borders.get(tooth) ?? [] })), toleranceMm));
}
