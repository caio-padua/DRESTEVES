// Peças alinhadas sobre a arcada do exame. Cada peça é o próprio dente escaneado, levado à curva da arcada (vista de cima, em ferradura)
// e à linha das bordas (vista de frente). Nenhum dente de modelo entra aqui. É apresentação: não é malha de fabricação.
import { archCurve, fit } from "./arch-measure";
import type { CrownInput } from "./arch-measure";
import type { ToothProposal } from "./lens-proposal";

/** How far the planned teeth are from one line, before and after, in millimetres. */
export type AlignmentReport = { faceBefore: number; faceAfter: number; edgeBefore: number; edgeAfter: number; pieces: number };
/** Moved surfaces keyed by the engine's label: each planned tooth, plus the gum and any other non-tooth surface that follows them. */
export type AlignedArch = { pieces: Map<number, Float32Array>; tones: Map<number, Uint8Array>; report: AlignmentReport };

const isLeft = (fdi: number): boolean => Math.floor(fdi / 10) === 2 || Math.floor(fdi / 10) === 3;
const position = (fdi: number): number => fdi % 10;
const twinOf = (fdi: number): number => (Math.floor(fdi / 10) % 2 === 1 ? fdi + 10 : fdi - 10);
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

const median = (values: ReadonlyArray<number>): number => quantile(values, 0.5);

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
type Ask = { s: number; h: number; line: number; own: number; wanted: number; grip: number; depth: number; bulge: number; rise: number };
const SEAM = 0.8;
const ABOVE = 0.05;
const OVER = 0.15;

// The designed face of a piece: on the line of the arch, rounded toward the two contacts and toward the gum and the edge.
function envelope(fdi: number, goal: Goal, u: number, rise: number): number {
  const round = position(fdi) <= 2 ? 0.7 : position(fdi) === 3 ? 1.1 : 1.3;
  // Two shallow grooves between the three lobes of an incisor, in the half toward the edge, and the edge third leaning toward the tongue.
  const lobes = goal.piece.edge.lobes >= 3 ? 0.09 * (Math.exp(-(((u - 0.34) / 0.07) ** 2)) + Math.exp(-(((u - 0.66) / 0.07) ** 2))) * ease((rise - 0.4) / 0.4) : 0;
  return goal.face + goal.lean * (rise - TILT_AT) - round * Math.abs(2 * u - 1) ** 2.5 - 0.35 * (2 * (rise - 0.55)) ** 2 - lobes - 0.25 * ease((rise - 0.72) / 0.28);
}

// How much narrower than at its contacts a piece is at the gum line: a tooth is widest near the edge and tapers to its neck, which opens the room for the papilla.
const taperOf = (fdi: number): number => (position(fdi) <= 2 ? (fdi >= 30 ? 0.24 : 0.16) : position(fdi) === 3 ? 0.24 : 0.18);
const TAPER_UP = 0.6;

// Edge line of a piece across its width: the planned edge, its two softened corners, and the cusp outline a back tooth keeps.
function edgeAt({ read, goal }: Tooth, u: number): number {
  const width = Math.abs(goal.distal - goal.mesial);
  const span = clamp(u, 0, 1) * width;
  return goal.edge - cornerDrop(span, goal.piece.edge.chamferMesial) - cornerDrop(width - span, goal.piece.edge.chamferDistal) - (1 - levelling(read.fdi)) * (Math.max(...read.top) - topAt(read, u));
}

const turned = (column: ReadonlyArray<[number, number, number]>): Array<[number, number, number]> => column.map(([s, d, h]): [number, number, number] => [s, d - 0.7, h]);
const ACROSS = 24;
const UP = 20;

// The piece itself, as one clean surface over the patient's tooth: from the gum line, arched between the two papillae, up to the edge line, from contact to contact.
// Its neck comes out of the tooth where the tooth is; the rest is the designed face. Two neighbours end on the same contact, so a fine groove separates them and no space is left.
// Lowest point of the gum margin on the face of one tooth, read across the middle of the tooth so a stray strip at one side does not pull it down.
function zenithOf({ read }: Tooth, at: Coords): number {
  const side = quantile(Array.from(at.d), 0.6);
  const lows = Array.from({ length: 8 }, (): number => Number.POSITIVE_INFINITY);
  for (let i = 0; i < at.s.length; i += 1) {
    const u = ((at.s[i] ?? 0) - read.mesial) / (read.distal - read.mesial);
    if (u < 0.2 || u >= 0.8 || (at.d[i] ?? 0) < side) { continue; }
    const k = Math.floor((u - 0.2) / 0.075);
    lows[k] = Math.min(lows[k] ?? 0, at.h[i] ?? 0);
  }
  const seen = lows.filter((v): boolean => Number.isFinite(v));
  return seen.length === 0 ? read.gum : quantile(seen, 0.5);
}

// The gum line of a piece: lowest at the middle of the tooth, rising to the papilla at each contact.
function neckOf({ goal }: Tooth, zenith: number): (u: number) => number {
  const papilla = clamp(0.28 * (goal.edge - zenith), 1, 2.8);
  return (u): number => zenith + papilla * Math.abs(2 * clamp(u, 0, 1) - 1) ** 2;
}

function shellOf(tooth: Tooth, at: Coords, neckAt: (u: number) => number, sign: number, rail: Rail, unflat: (p: readonly [number, number]) => [number, number]): Array<number> {
  const { read, goal } = tooth;
  const uOf = (s: number): number => (s - read.mesial) / (read.distal - read.mesial);
  // Where the tooth's own surface is at the gum line, so the piece comes out of the tooth and not out of the air.
  const necks = Array.from({ length: ACROSS + 1 }, (): number => Number.NEGATIVE_INFINITY);
  const taper = taperOf(read.fdi);
  // Where the gum is to be lowered the tooth has no scanned surface yet: the piece then comes out of the tooth at the lowest level the scan shows.
  const floor = quantile(Array.from(at.h), 0.03) + 0.3;
  for (let i = 0; i < at.s.length; i += 1) {
    const u = uOf(at.s[i] ?? 0);
    // The piece is narrower at the gum line, so each of its columns stands over a point a little nearer the middle of the tooth.
    const k = Math.round((0.5 + (u - 0.5) / (1 - taper)) * ACROSS);
    if (k < 0 || k > ACROSS || Math.abs((at.h[i] ?? 0) - Math.max(neckAt(u), floor)) > 0.6) { continue; }
    necks[k] = Math.max(necks[k] ?? 0, at.d[i] ?? 0);
  }
  const grid: Array<Array<[number, number, number]>> = [];
  for (let iu = 0; iu <= ACROSS; iu += 1) {
    const u = iu / ACROSS;
    const foot = neckAt(u);
    const top = Math.max(foot + 0.5, edgeAt(tooth, u));
    const middle = (goal.mesial + goal.distal) / 2;
    let s = middle;
    const column: Array<[number, number, number]> = [];
    for (let iv = 0; iv <= UP; iv += 1) {
      const v = iv / UP;
      const face = envelope(read.fdi, goal, u, v) + OVER;
      const own = necks[iu] ?? Number.NEGATIVE_INFINITY;
      // The margin comes out of the tooth, never from deep behind the face: a stray reading of the neck does not cave the piece in.
      const neck = Number.isFinite(own) ? Math.max(face - 1, Math.min(own + 0.05, face)) : face - 0.5;
      // Full width from the contact up; narrower toward the gum.
      s = middle + (u - 0.5) * (goal.distal - goal.mesial) * (1 - taper * (1 - ease(v / TAPER_UP)));
      // A thin margin at the gum that gains its thickness over the first third of the tooth.
      column.push([s, neck + (face - neck) * ease(v / 0.34), foot + v * (top - foot)]);
    }
    // The edge turns toward the tongue side, so the piece has a thickness seen from above. Where the bite leaves room it goes over the edge
    // and a short way down behind it: the small hook that seats the piece on the tip of the tooth.
    const last = column[UP] ?? [s, 0, top];
    if (goal.piece.edge.wrap === "envolve") { column.push([s, last[1] - 0.5, top + 0.05], [s, last[1] - 1.2, top - 0.1], [s, last[1] - 1.5, top - 0.9]); }
    else { column.push([s, last[1] - 0.5, top + 0.03], [s, last[1] - 1.1, top - 0.3], [s, last[1] - 1.1, top - 0.3]); }
    grid.push(column);
  }
  // The two ends turn toward the tongue side too, closing the piece against its neighbour.
  const columns = [turned(grid[0] ?? []), ...grid, turned(grid[ACROSS] ?? [])];
  const out: Array<number> = [];
  const put = ([s, d, h]: [number, number, number]): void => { const [x, y] = unflat(rail.back(s, d)); out.push(x, y, sign * h); };
  for (let c = 0; c + 1 < columns.length; c += 1) {
    const a = columns[c] ?? [];
    const b = columns[c + 1] ?? [];
    for (let r = 0; r + 1 < a.length; r += 1) {
      const p00 = a[r]; const p01 = a[r + 1]; const p10 = b[r]; const p11 = b[r + 1];
      if (p00 === undefined || p01 === undefined || p10 === undefined || p11 === undefined) { continue; }
      put(p00); put(p10); put(p11); put(p00); put(p11); put(p01);
    }
  }
  return out;
}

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
    wanted: envelope(read.fdi, goal, clamp(u, 0, 1), rise),
    grip,
    // A lens changes the face and the edge; a crown rebuilds the tooth almost to the tongue side.
    depth: goal.piece.piece === "coroa" ? 7 : 4,
    // The natural roundness a face keeps in front of its own plane: little on an incisor, more on a canine or a premolar.
    // The tooth itself stays under the face its piece is designed with.
    bulge: 0,
    rise,
  };
}

type Blend = Ask;
// A moved surface: its points in scan millimetres and the same points along the arch.
type Moved = { out: Float32Array; now: Coords };
const GROOVE = 0.3;
const FILL_REACH = 1.8;

// How far behind the face line a point near a contact may stay: a fine groove at the contact itself, a little more toward the gum (where the papilla sits)
// and at the edge (the small notch between two corners), and nothing asked away from the contact.
function closed(behind: number, fromContact: number, rise: number): number {
  if (fromContact >= FILL_REACH) { return behind; }
  const deep = 4.5 - 2.7 * ease((rise - 0.6) / 0.4);
  const groove = GROOVE + 0.9 * (1 - ease(rise / 0.3)) + 0.7 * ease((rise - 0.85) / 0.15);
  const floor = -(groove + (deep - GROOVE) * (fromContact / FILL_REACH) ** 2);
  if (behind >= floor || behind <= -deep || deep + floor <= 0) { return behind; }
  return floor - (floor - behind) ** 2 / (deep + floor);
}
const pressed = (value: number, limit: number): number => (value > limit ? limit + ABOVE * (value - limit) : value);

// Across a contact the two teeth's rules melt into each other, and what is measured is the lower of the two faces and the higher of the two edges.
function across(a: Ask, b: Ask, offset: number): Blend {
  const share = clamp(0.5 - (0.5 * offset) / SEAM, 0, 1);
  const close = clamp(1 - Math.abs(offset) / SEAM, 0, 1);
  const mix = (x: number, y: number): number => x * share + y * (1 - share);
  const own = mix(a.own, b.own);
  const h = mix(a.h, b.h);
  const line = mix(a.line, b.line);
  return { rise: mix(a.rise, b.rise), s: mix(a.s, b.s), depth: mix(a.depth, b.depth), bulge: mix(a.bulge, b.bulge) * (1 - close), grip: mix(a.grip, b.grip), wanted: mix(a.wanted, b.wanted), own: own + (Math.min(a.own, b.own) - own) * close, h: h + (Math.max(a.h, b.h) - h) * close, line: line + (Math.max(a.line, b.line) - line) * close };
}

// At the end of the plan the tooth comes back to where it is, so it stays attached to the neighbour that does not change.
function fading(rule: Ask, s: number, h: number, offset: number): Blend {
  const keep = 1 - clamp(1 - Math.abs(offset) / SEAM, 0, 1);
  const full = pressed(rule.h, rule.line);
  return { rise: rule.rise, s: s + keep * (rule.s - s), depth: rule.depth, bulge: rule.bulge, grip: rule.grip * keep, wanted: rule.wanted, own: rule.own, h: h + keep * (full - h), line: Number.POSITIVE_INFINITY };
}

// One rule for the whole planned stretch of the arch, so two neighbours never tear apart. What stands in front of the face or above the edge line
// is pressed onto it, which is what removes a step between two teeth.
function moved(teeth: ReadonlyArray<Tooth>, seams: ReadonlyArray<number>, joined: ReadonlyArray<boolean>, at: Coords, sign: number, rail: Rail, unflat: (p: readonly [number, number]) => [number, number]): Moved {
  const out = new Float32Array(at.s.length * 3);
  const now: Coords = { s: new Float64Array(at.s.length), d: new Float64Array(at.s.length), h: new Float64Array(at.s.length) };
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
    let blend: Blend = { s, h, line: Number.POSITIVE_INFINITY, own: d, wanted: d, grip: 0, depth: 4, bulge: 0, rise: 0 };
    const contact = joined[near] === true && low !== undefined && high !== undefined;
    if (joined[near] === true && low !== undefined && high !== undefined) { blend = across(ask(low, s, h), ask(high, s, h), offset); }
    else if (inside !== undefined) { blend = fading(ask(inside, s, h), s, h, offset); }
    const above = d - blend.own;
    // The face and what lies just behind it move together; the tongue side of the tooth, and its gum, stay where they are.
    const facial = ease((above + blend.depth) / (blend.depth * 0.6));
    const onLine = d + blend.grip * facial * clamp(blend.wanted - blend.own - (above > blend.bulge ? (1 - ABOVE) * (above - blend.bulge) : 0), -4, 4);
    // Two pieces meet in a contact: the crease between them is filled up to a fine groove, so no space is left between one piece and the next.
    const newD = contact ? onLine + blend.grip * facial * (closed(onLine - blend.wanted, Math.abs(offset), blend.rise) - (onLine - blend.wanted)) : onLine;
    now.s[i] = s + facial * (blend.s - s); now.d[i] = newD; now.h[i] = h + facial * (pressed(blend.h, blend.line) - h);
    const [x, y] = unflat(rail.back(now.s[i] ?? s, newD));
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = sign * (now.h[i] ?? h);
  }
  return { out, now };
}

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
  const empty: AlignedArch = { pieces: new Map(), tones: new Map(), report: { faceBefore: 0, faceAfter: 0, edgeBefore: 0, edgeAfter: 0, pieces: 0 } };
  const curve = archCurve(crowns);
  const planned = teeth.filter((t): boolean => t.piece !== "mantida");
  if (curve === null || planned.length === 0) { return empty; }
  const has = (fdi: number): boolean => crowns.some((c): boolean => c.fdi === fdi);
  // A crown over a stump is not the stump stretched: it is the patient's own tooth of the other side, mirrored into the place.
  const rebuilt = planned.filter((t): boolean => t.piece === "coroa" && has(t.fdi) && has(twinOf(t.fdi)));
  const plan = planned.filter((t): boolean => !rebuilt.includes(t));
  const rail = railOf(curve.value, 45);
  const found = plan.flatMap((piece): Array<{ piece: ToothProposal; read: CrownRead; at: Coords; sign: number }> => {
    const crown = crowns.find((c): boolean => c.fdi === piece.fdi);
    if (crown === undefined) { return []; }
    const sign = crown.z[2] >= 0 ? 1 : -1;
    const at = coordsOf(crown.points, sign, curve.flat, rail);
    const read = readCrown(piece.fdi, at);
    return read === null ? [] : [{ piece, read, at, sign }];
  }).toSorted((a, b): number => a.read.mesial + a.read.distal - b.read.mesial - b.read.distal);
  if (found.length === 0 && rebuilt.length === 0) { return empty; }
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
  const tones = new Map<number, Uint8Array>();
  const after: Array<CrownRead> = [];
  // One gum line for the pieces: a mirrored pair ends at the same height, and no piece goes far under the line of the others.
  const lowest = found.map(({ at }, i): number => { const rule = rules[i]; return rule === undefined ? 0 : zenithOf(rule, at); });
  const usual = median(lowest);
  const today = found.map(({ piece }, i): ((u: number) => number) => {
    const twin = found.findIndex((other): boolean => other.piece.fdi === twinOf(piece.fdi));
    const rule = rules[i];
    const zenith = Math.max(lowest[i] ?? usual, lowest[twin] ?? Number.NEGATIVE_INFINITY, usual - 1.2);
    return rule === undefined ? (): number => zenith : neckOf(rule, zenith);
  });
  // A planned gingivoplasty lowers the gum line of its piece toward the root by what the proposal asks.
  const necks = today.map((line, i): ((u: number) => number) => { const cut = found[i]?.piece.gumCut ?? 0; return (u): number => line(u) - cut; });
  // Under the gum line of its piece, on the face side, the surface is gum: that is what delimits the gum around every piece.
  const toneOf = (now: Coords, gum = false): Uint8Array => {
    const tone = new Uint8Array(Math.floor(now.s.length / 3));
    for (let f = 0; f < tone.length; f += 1) {
      const sAt = ((now.s[f * 3] ?? 0) + (now.s[f * 3 + 1] ?? 0) + (now.s[f * 3 + 2] ?? 0)) / 3;
      const k = rules.findIndex(({ goal }): boolean => sAt >= Math.min(goal.mesial, goal.distal) && sAt <= Math.max(goal.mesial, goal.distal));
      const goal = rules[k]?.goal;
      if (goal === undefined || ((now.d[f * 3] ?? 0) + (now.d[f * 3 + 1] ?? 0) + (now.d[f * 3 + 2] ?? 0)) / 3 < goal.face - 2.5) { continue; }
      const hAt = ((now.h[f * 3] ?? 0) + (now.h[f * 3 + 1] ?? 0) + (now.h[f * 3 + 2] ?? 0)) / 3;
      const uAt = (sAt - goal.mesial) / (goal.distal - goal.mesial);
      const under = hAt < (necks[k]?.(uAt) ?? Number.NEGATIVE_INFINITY);
      // Gum that a gingivoplasty takes away shows the tooth that was under it.
      const uncovered = gum && !under && goal.piece.gumCut > 0 && hAt < (today[k]?.(uAt) ?? Number.NEGATIVE_INFINITY) + 0.2;
      tone[f] = under ? 1 : uncovered ? 2 : 0;
    }
    return tone;
  };
  for (const [i, { piece, at, sign }] of found.entries()) {
    const skin = moved(rules, seams, joined, at, sign, rail, curve.unflat);
    const rule = rules[i];
    const neck = necks[i];
    const shell = rule === undefined || neck === undefined ? [] : shellOf(rule, at, neck, sign, rail, curve.unflat);
    const whole = new Float32Array(skin.out.length + shell.length);
    whole.set(skin.out);
    whole.set(shell, skin.out.length);
    pieces.set(piece.fdi, whole);
    const tone = new Uint8Array(whole.length / 9).fill(2);
    tone.set(toneOf(skin.now));
    tones.set(piece.fdi, tone);
    const again = readCrown(piece.fdi, coordsOf(whole, sign, curve.flat, rail));
    if (again !== null) { after.push(again); }
  }
  const was = lineOf(found.map(({ read }): CrownRead => read));
  const is = lineOf(after);
  const first = crowns.find((c): boolean => has(c.fdi));
  const sign = found[0]?.sign ?? ((first?.z[2] ?? 1) >= 0 ? 1 : -1);
  const readOf = (fdi: number): CrownRead | null => {
    const crown = crowns.find((c): boolean => c.fdi === fdi);
    return crown === undefined ? null : readCrown(fdi, coordsOf(crown.points, sign, curve.flat, rail));
  };
  let mirrored = 0;
  for (const piece of rebuilt) {
    const own = crowns.find((c): boolean => c.fdi === piece.fdi);
    const twin = twinOf(piece.fdi);
    const source = pieces.get(twin) ?? crowns.find((c): boolean => c.fdi === twin)?.points;
    if (own === undefined || source === undefined) { continue; }
    const at = coordsOf(source, sign, curve.flat, rail);
    const read = readCrown(twin, at);
    const side = Math.floor(piece.fdi / 10) * 10;
    const other = Math.floor(twin / 10) * 10;
    const centreA = readOf(side + 1)?.mesial;
    const centreB = readOf(other + 1)?.mesial;
    if (read === null || centreA === undefined || centreB === undefined) { continue; }
    const centre = centreA + centreB;
    const from = centre - read.mesial;
    const width = centre - read.distal - from;
    const before = rules.find((rule): boolean => rule.read.fdi === piece.fdi - 1)?.goal.distal ?? readOf(piece.fdi - 1)?.distal ?? from;
    const behind = readOf(piece.fdi + 1)?.mesial ?? before + width;
    // It fills its own place: from the neighbour in front to the neighbour behind, within what keeps its shape.
    const scale = clamp((behind - before) / width, 0.85, 1.2);
    const lift = (readOf(piece.fdi - 1)?.gum ?? 0) - (readOf(twin - 1)?.gum ?? readOf(piece.fdi - 1)?.gum ?? 0);
    const crown = Array.from(own.points);
    const twinTone = tones.get(twin);
    const tone: Array<number> = Array.from({ length: Math.floor(own.points.length / 9) }, (): number => 0);
    for (let i = 0; i + 2 < at.s.length; i += 3) {
      // The crown ends a little under the gum line of the tooth it comes from; the gum that came with that tooth stays out.
      if (Math.max(at.h[i] ?? 0, at.h[i + 1] ?? 0, at.h[i + 2] ?? 0) < read.gum - 0.8) { continue; }
      // Mirroring turns every triangle inside out, so two of its corners trade places.
      for (const k of [i, i + 2, i + 1]) {
        const [x, y] = curve.unflat(rail.back(before + (centre - (at.s[k] ?? 0) - from) * scale, at.d[k] ?? 0));
        crown.push(x, y, sign * ((at.h[k] ?? 0) + lift));
      }
      tone.push(twinTone?.[i / 3] === 1 ? 1 : 2);
    }
    pieces.set(piece.fdi, Float32Array.from(crown));
    tones.set(piece.fdi, Uint8Array.from(tone));
    mirrored += 1;
  }
  for (const [label, points] of soft ?? []) {
    if (pieces.has(label)) { continue; }
    const skin = moved(rules, seams, joined, coordsOf(points, sign, curve.flat, rail), sign, rail, curve.unflat);
    pieces.set(label, skin.out);
    tones.set(label, toneOf(skin.now, true));
  }
  return { pieces, tones, report: { faceBefore: was.face, faceAfter: is.face, edgeBefore: was.edge, edgeAfter: is.edge, pieces: found.length + mirrored } };
}
