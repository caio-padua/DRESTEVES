// Peças alinhadas sobre a arcada do exame. Cada peça é o próprio dente escaneado, levado à curva da arcada (vista de cima, em ferradura)
// e à linha das bordas (vista de frente). Nenhum dente de modelo entra aqui. É apresentação: não é malha de fabricação.
import { archCurve, fit } from "./arch-measure";
import type { CrownInput } from "./arch-measure";
import type { ToothProposal } from "./lens-proposal";

/** How far the planned teeth are from one line, before and after, in millimetres. */
export type AlignmentReport = { faceBefore: number; faceAfter: number; edgeBefore: number; edgeAfter: number; pieces: number };
/** Moved surfaces keyed by the engine's label: each planned tooth, plus the gum and any other non-tooth surface that follows them. */
export type AlignedArch = { pieces: Map<number, Float32Array>; report: AlignmentReport };

const isLeft = (fdi: number): boolean => Math.floor(fdi / 10) === 2 || Math.floor(fdi / 10) === 3;
const position = (fdi: number): number => fdi % 10;
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const ease = (t: number): number => { const v = clamp(t, 0, 1); return v * v * (3 - 2 * v); };
// How much of its own edge outline a tooth gives up for the straight line: incisors fully, the canine keeps most of its tip, back teeth keep their cusps.
const levelling = (fdi: number): number => (position(fdi) <= 2 ? 1 : position(fdi) === 3 ? 0.4 : 0);
const BINS = 12;
const TILT_AT = 0.6;

function quantile(values: ReadonlyArray<number>, fraction: number): number {
  const sorted = values.toSorted((a, b): number => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(fraction * (sorted.length - 1))))] ?? 0;
}

type Rail = { along: (x: number, y: number) => [number, number]; back: (s: number, d: number) => [number, number] };

// Coordinates that follow the horseshoe: s runs along the curve, d is the distance in front of it.
function railOf(value: (x: number) => number, reach: number): Rail {
  const step = 0.25;
  const count = Math.ceil((2 * reach) / step) + 1;
  const arc = new Float64Array(count);
  for (let i = 1; i < count; i += 1) { arc[i] = (arc[i - 1] ?? 0) + Math.hypot(step, value(-reach + i * step) - value(-reach + (i - 1) * step)); }
  const slope = (x: number): number => (value(x + 0.01) - value(x - 0.01)) / 0.02;
  const lengthAt = (x: number): number => { const f = clamp((x + reach) / step, 0, count - 1); const i = Math.min(count - 2, Math.floor(f)); return (arc[i] ?? 0) + ((arc[i + 1] ?? 0) - (arc[i] ?? 0)) * (f - i); };
  const xAt = (s: number): number => {
    let low = 0;
    let high = count - 1;
    while (high - low > 1) { const mid = (low + high) >> 1; if ((arc[mid] ?? 0) <= s) { low = mid; } else { high = mid; } }
    const a = arc[low] ?? 0;
    const b = arc[high] ?? a;
    return -reach + (low + (b - a < 1e-9 ? 0 : clamp((s - a) / (b - a), 0, 1))) * step;
  };
  return {
    along: (x, y): [number, number] => {
      let foot = clamp(x, -reach, reach);
      for (let i = 0; i < 12; i += 1) { const m = slope(foot); foot = clamp(foot - ((foot - x) + (value(foot) - y) * m) / (1 + m * m), -reach, reach); }
      const m = slope(foot);
      return [lengthAt(foot), ((foot - x) * m + (y - value(foot))) / Math.hypot(1, m)];
    },
    back: (s, d): [number, number] => { const foot = xAt(s); const m = slope(foot); const n = Math.hypot(1, m); return [foot - (d * m) / n, value(foot) + d / n]; },
  };
}

type CrownRead = { fdi: number; gum: number; edge: number; mesial: number; distal: number; face: [number, number, number]; top: Array<number> };

// The face of one tooth as a plane over its width and height: where it sits, how it is turned and how it leans.
function faceOf(u: ReadonlyArray<number>, level: ReadonlyArray<number>, d: ArrayLike<number>): [number, number, number] {
  const cells = new Map<number, Array<number>>();
  for (const [i, ui] of u.entries()) {
    const li = level[i] ?? 0;
    if (ui < 0.2 || ui > 0.8 || li < 0.35 || li > 0.95) { continue; }
    const key = Math.floor(ui * 10) * 10 + Math.floor(li * 8);
    const cell = cells.get(key) ?? [];
    cell.push(d[i] ?? 0);
    cells.set(key, cell);
  }
  const rows: Array<Array<number>> = [];
  const values: Array<number> = [];
  for (const [key, cell] of cells) {
    if (cell.length < 4) { continue; }
    rows.push([1, (Math.floor(key / 10) + 0.5) / 10 - 0.5, ((key % 10) + 0.5) / 8 - TILT_AT]);
    values.push(quantile(cell, 0.9));
  }
  if (rows.length < 6) { return [quantile(Array.from(d), 0.9), 0, 0]; }
  const [a, b, c] = fit(rows, values);
  return [a ?? 0, clamp(b ?? 0, -2, 2), clamp(c ?? 0, -4, 4)];
}

type Coords = { s: Float64Array; d: Float64Array; h: Float64Array };

function coordsOf(points: ArrayLike<number>, sign: number, flat: (p: readonly [number, number]) => [number, number], rail: Rail): Coords {
  const count = Math.floor(points.length / 3);
  const s = new Float64Array(count);
  const d = new Float64Array(count);
  const h = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const [x, y] = flat([points[i * 3] ?? 0, points[i * 3 + 1] ?? 0]);
    const [along, out] = rail.along(x, y);
    s[i] = along; d[i] = out; h[i] = sign * (points[i * 3 + 2] ?? 0);
  }
  return { s, d, h };
}

function readCrown(fdi: number, { s, d, h }: Coords): CrownRead | null {
  if (s.length < 30) { return null; }
  const edge = quantile(Array.from(h), 0.98);
  const side = quantile(Array.from(d), 0.6);
  const gum = quantile(Array.from(h).filter((_, i): boolean => (d[i] ?? 0) >= side), 0.03);
  const body = Array.from(s).filter((_, i): boolean => (h[i] ?? 0) > gum + (edge - gum) * 0.25);
  const low = quantile(body, 0.02);
  const high = quantile(body, 0.98);
  if (high - low < 1 || edge - gum < 1) { return null; }
  const mesial = isLeft(fdi) ? low : high;
  const distal = isLeft(fdi) ? high : low;
  const u = Array.from(s, (v): number => (v - mesial) / (distal - mesial));
  const level = Array.from(h, (v): number => (v - gum) / (edge - gum));
  const bins = Array.from({ length: BINS }, (): number => Number.NEGATIVE_INFINITY);
  for (const [i, ui] of u.entries()) { const k = clamp(Math.floor(ui * BINS), 0, BINS - 1); bins[k] = Math.max(bins[k] ?? 0, h[i] ?? 0); }
  const filled = bins.map((v): number => (Number.isFinite(v) ? Math.min(v, edge) : edge));
  const top = filled.map((v, k): number => ((filled[k - 1] ?? v) + 2 * v + (filled[k + 1] ?? v)) / 4);
  return { fdi, gum, edge, mesial, distal, face: faceOf(u, level, d), top };
}

function topAt(read: CrownRead, u: number): number {
  const f = clamp(u, 0.12, 0.88) * BINS - 0.5;
  const k = clamp(Math.floor(f), 0, BINS - 2);
  return (read.top[k] ?? read.edge) + ((read.top[k + 1] ?? read.edge) - (read.top[k] ?? read.edge)) * clamp(f - k, 0, 1);
}

// Quarter-round taken off a corner of the edge, over the chamfer length.
function cornerDrop(distance: number, chamfer: number): number {
  if (chamfer <= 0 || distance >= chamfer) { return 0; }
  const t = 1 - Math.max(0, distance) / chamfer;
  return chamfer * (1 - Math.sqrt(1 - t * t));
}

type Goal = { face: number; lean: number; edge: number; mesial: number; distal: number; piece: ToothProposal };
type Tooth = { read: CrownRead; goal: Goal };
// What one tooth's rule asks of a point: where it goes along the arch and in height, and the face it is measured against.
type Ask = { s: number; h: number; line: number; own: number; wanted: number; grip: number; depth: number; bulge: number };
const SEAM = 0.8;
const ABOVE = 0.15;

function ask({ read, goal }: Tooth, s: number, h: number): Ask {
  const u = (s - read.mesial) / (read.distal - read.mesial);
  const rise = clamp((h - read.gum) / (read.edge - read.gum), 0, 1);
  // The piece ends at the gum: nothing moves there, everything is in place a quarter of the way up.
  const grip = ease(rise / 0.25);
  const width = Math.abs(goal.distal - goal.mesial);
  const span = clamp(u, 0, 1) * width;
  const level = levelling(read.fdi);
  const line = goal.edge - cornerDrop(span, goal.piece.edge.chamferMesial) - cornerDrop(width - span, goal.piece.edge.chamferDistal) - (1 - level) * (Math.max(...read.top) - topAt(read, u));
  const stretch = clamp((line - read.gum) / Math.max(0.5, topAt(read, u) - read.gum), 0.7, 2.4);
  return {
    s: s + grip * (goal.mesial + u * (goal.distal - goal.mesial) - s),
    h: h <= read.gum ? h : read.gum + (h - read.gum) * stretch,
    line,
    own: read.face[0] + read.face[1] * (clamp(u, 0, 1) - 0.5) + read.face[2] * (rise - TILT_AT),
    wanted: goal.face + goal.lean * (rise - TILT_AT),
    grip,
    // A lens changes the face and the edge; a crown rebuilds the tooth almost to the tongue side.
    depth: goal.piece.piece === "coroa" ? 7 : 4,
    // The natural roundness a face keeps in front of its own plane: little on an incisor, more on a canine or a premolar.
    bulge: position(read.fdi) <= 2 ? 0.25 : 0.7,
  };
}

type Blend = Ask;
const pressed = (value: number, limit: number): number => (value > limit ? limit + ABOVE * (value - limit) : value);

// Across a contact the two teeth's rules melt into each other, and what is measured is the lower of the two faces and the higher of the two edges.
function across(a: Ask, b: Ask, offset: number): Blend {
  const share = clamp(0.5 - (0.5 * offset) / SEAM, 0, 1);
  const close = clamp(1 - Math.abs(offset) / SEAM, 0, 1);
  const mix = (x: number, y: number): number => x * share + y * (1 - share);
  const own = mix(a.own, b.own);
  const h = mix(a.h, b.h);
  const line = mix(a.line, b.line);
  return { s: mix(a.s, b.s), depth: mix(a.depth, b.depth), bulge: mix(a.bulge, b.bulge) * (1 - close), grip: mix(a.grip, b.grip), wanted: mix(a.wanted, b.wanted), own: own + (Math.min(a.own, b.own) - own) * close, h: h + (Math.max(a.h, b.h) - h) * close, line: line + (Math.max(a.line, b.line) - line) * close };
}

// At the end of the plan the tooth comes back to where it is, so it stays attached to the neighbour that does not change.
function fading(rule: Ask, s: number, h: number, offset: number): Blend {
  const keep = 1 - clamp(1 - Math.abs(offset) / SEAM, 0, 1);
  const full = pressed(rule.h, rule.line);
  return { s: s + keep * (rule.s - s), depth: rule.depth, bulge: rule.bulge, grip: rule.grip * keep, wanted: rule.wanted, own: rule.own, h: h + keep * (full - h), line: Number.POSITIVE_INFINITY };
}

// One rule for the whole planned stretch of the arch, so two neighbours never tear apart. What stands in front of the face or above the edge line
// is pressed onto it, which is what removes a step between two teeth.
function moved(teeth: ReadonlyArray<Tooth>, seams: ReadonlyArray<number>, joined: ReadonlyArray<boolean>, at: Coords, sign: number, rail: Rail, unflat: (p: readonly [number, number]) => [number, number]): Float32Array {
  const out = new Float32Array(at.s.length * 3);
  for (let i = 0; i < at.s.length; i += 1) {
    const s = at.s[i] ?? 0;
    const d = at.d[i] ?? 0;
    const h = at.h[i] ?? 0;
    let near = 0;
    for (const [k, seam] of seams.entries()) { if (Math.abs(s - seam) < Math.abs(s - (seams[near] ?? 0))) { near = k; } }
    const offset = s - (seams[near] ?? 0);
    const low = teeth[near - 1];
    const high = teeth[near];
    const inside = offset < 0 ? low : high;
    let blend: Blend = { s, h, line: Number.POSITIVE_INFINITY, own: d, wanted: d, grip: 0, depth: 4, bulge: 0 };
    if (joined[near] === true && low !== undefined && high !== undefined) { blend = across(ask(low, s, h), ask(high, s, h), offset); }
    else if (inside !== undefined) { blend = fading(ask(inside, s, h), s, h, offset); }
    const above = d - blend.own;
    // The face and what lies just behind it move together; the tongue side of the tooth, and its gum, stay where they are.
    const facial = ease((above + blend.depth) / (blend.depth * 0.6));
    const newD = d + blend.grip * facial * clamp(blend.wanted - blend.own - (above > blend.bulge ? (1 - ABOVE) * (above - blend.bulge) : 0), -4, 4);
    const [x, y] = unflat(rail.back(s + facial * (blend.s - s), newD));
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = sign * (h + facial * (pressed(blend.h, blend.line) - h));
  }
  return out;
}

const median = (values: ReadonlyArray<number>): number => quantile(values, 0.5);
const spread = (values: ReadonlyArray<number>): number => (values.length === 0 ? 0 : Math.max(...values) - Math.min(...values));

type Line = { face: number; edge: number };

// Largest difference between the faces of the pieces, and largest step between the edges of a mirrored pair and of the incisors.
function lineOf(reads: ReadonlyArray<CrownRead>): Line {
  const edges = (keep: (p: number) => boolean): Array<number> => reads.flatMap((read): Array<number> => (keep(position(read.fdi)) ? [read.edge] : []));
  const pairs = [1, 2, 3, 4, 5].map((p): number => spread(edges((q): boolean => q === p)));
  return { face: spread(reads.map((read): number => read.face[0])), edge: Math.max(spread(edges((q): boolean => q <= 2)), ...pairs) };
}

/**
 * The planned pieces of one arch, drawn on the patient's own scanned teeth and brought to one line.
 * @param crowns - Crowns of the arch, as the engine separated them.
 * @param teeth - The stored proposal of that arch.
 * @param soft - The gum and the other non-tooth surfaces of the same arch, by label; they follow the teeth they touch, so no gap opens at the gum line.
 * @returns The moved surface of each planned tooth, in scan millimetres, and how far from one line the teeth were and are.
 */
export function alignArch(crowns: ReadonlyArray<CrownInput>, teeth: ReadonlyArray<ToothProposal>, soft?: ReadonlyMap<number, ArrayLike<number>>): AlignedArch {
  const empty: AlignedArch = { pieces: new Map(), report: { faceBefore: 0, faceAfter: 0, edgeBefore: 0, edgeAfter: 0, pieces: 0 } };
  const curve = archCurve(crowns);
  const plan = teeth.filter((t): boolean => t.piece !== "mantida");
  if (curve === null || plan.length === 0) { return empty; }
  const rail = railOf(curve.value, 45);
  const found = plan.flatMap((piece): Array<{ piece: ToothProposal; read: CrownRead; at: Coords; sign: number }> => {
    const crown = crowns.find((c): boolean => c.fdi === piece.fdi);
    if (crown === undefined) { return []; }
    const sign = crown.z[2] >= 0 ? 1 : -1;
    const at = coordsOf(crown.points, sign, curve.flat, rail);
    const read = readCrown(piece.fdi, at);
    return read === null ? [] : [{ piece, read, at, sign }];
  }).toSorted((a, b): number => a.read.mesial + a.read.distal - b.read.mesial - b.read.distal);
  if (found.length === 0) { return empty; }
  // One face for every piece: each tooth asks for its own position plus its lens, and the arch takes the middle of what they ask.
  const face = median(found.map(({ piece, read }): number => read.face[0] + piece.thickness - piece.prepFacial));
  const lean = median(found.map(({ read }): number => read.face[2]));
  // A short tooth gives a poor reading of its own lean: it may differ from the arch only a little.
  for (const { read } of found) { read.face[2] = clamp(read.face[2], lean - 1.2, lean + 1.2); }
  const ends = found.map(({ piece, read }): [number, number] => {
    const outward = isLeft(piece.fdi) ? 1 : -1;
    return [read.mesial - outward * piece.mesialAdd, read.distal + outward * piece.distalAdd];
  });
  // Where two neighbours of the plan touch today, and where that contact goes: one contact, with no step and no overlap.
  const spans = found.map(({ read }): [number, number] => [Math.min(read.mesial, read.distal), Math.max(read.mesial, read.distal)]);
  const seams = [spans[0]?.[0] ?? 0];
  const joined = [false];
  for (let i = 0; i + 1 < found.length; i += 1) {
    const a = ends[i];
    const b = ends[i + 1];
    const touch = Math.abs((spans[i]?.[1] ?? 0) - (spans[i + 1]?.[0] ?? 0)) <= 2.5;
    seams.push(((spans[i]?.[1] ?? 0) + (spans[i + 1]?.[0] ?? 0)) / 2);
    joined.push(touch);
    if (a === undefined || b === undefined || !touch) { continue; }
    const ia = a[0] > a[1] ? 0 : 1;
    const ib = b[0] < b[1] ? 0 : 1;
    const contact = ((a[ia] ?? 0) + (b[ib] ?? 0)) / 2;
    a[ia] = contact; b[ib] = contact;
  }
  seams.push(spans.at(-1)?.[1] ?? 0);
  joined.push(false);
  const rules = found.map(({ piece, read }, i): Tooth => {
    const end = ends[i] ?? [read.mesial, read.distal];
    return { read, goal: { face, lean, edge: read.edge + piece.incisalAdd - piece.incisalCut, mesial: end[0], distal: end[1], piece } };
  });
  const pieces = new Map<number, Float32Array>();
  const after: Array<CrownRead> = [];
  for (const { piece, at, sign } of found) {
    const skin = moved(rules, seams, joined, at, sign, rail, curve.unflat);
    pieces.set(piece.fdi, skin);
    const again = readCrown(piece.fdi, coordsOf(skin, sign, curve.flat, rail));
    if (again !== null) { after.push(again); }
  }
  const was = lineOf(found.map(({ read }): CrownRead => read));
  const is = lineOf(after);
  const sign = found[0]?.sign ?? 1;
  for (const [label, points] of soft ?? []) {
    if (!pieces.has(label)) { pieces.set(label, moved(rules, seams, joined, coordsOf(points, sign, curve.flat, rail), sign, rail, curve.unflat)); }
  }
  return { pieces, report: { faceBefore: was.face, faceAfter: is.face, edgeBefore: was.edge, edgeAfter: is.edge, pieces: found.length } };
}
