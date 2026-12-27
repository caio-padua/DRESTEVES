// Prova de encaixe da lente contra o dente escaneado, em quatro medidores:
// FOLGA (cabe o cimento sem tocar no dente?), ENTRADA (entra e sai sem prender?), BORDA (a borda assenta no dente?) e BERÇO (tem lugar certo ou desliza?).
// Os limites vêm do perfil do laboratório. O programa mede; quem diz o que é aceitável é o protético. "Encaixa" aqui é conta sobre o arquivo, não prova em boca.
import { firstHit, nearest, surfaceTree } from "./mesh-query";
import type { SurfaceTree } from "./mesh-query";
import { seatDefaults, seatLens } from "./seated-lens";
import type { LensRecipe, SeatedLens, SeatOptions, SeatProfile, ToothSurfaces } from "./seated-lens";
import type { ToothFrame } from "./tooth-reconstruction";

type Point = [number, number, number];

/** Result of one gauge or of the whole proof. */
export type FitVerdict = "ENCAIXA" | "AJUSTA" | "NAO_ENCAIXA" | "SEM_PROVA";
/** Laboratory limits the measurements are judged against. */
export type FitLimits = {
  profile: string;
  cementMinMm: number;
  cementMaxMm: number;
  interferenceMaxMm: number;
  tightMaxPct: number;
  retentionMaxMm2: number;
  coneMinDeg: number;
  openingP95MaxMm: number;
  slideMaxMm: number;
};
type Gauge = { verdict: FitVerdict; reason: string };
/** The four gauges, the thickness actually built and the overall verdict. */
export type LensFit = {
  verdict: FitVerdict;
  profile: string;
  cement: Gauge & { p5Mm: number; p50Mm: number; p95Mm: number; worstInterferenceMm: number; tightPct: number };
  entry: Gauge & { retentionMm2: number; coneDeg: number; neighbourBlockMm2: number };
  edge: Gauge & { openingP95Mm: number; offTooth: number };
  cradle: Gauge & { slideMm: number; slideTowards: string; turnDeg: number };
  thicknessP5Mm: number;
  thicknessP50Mm: number;
};

/** Bench example limits, without clinical approval; the laboratory supplies its own. */
export const benchLimits: FitLimits = {
  profile: "exemplo de bancada, sem aval clínico",
  cementMinMm: 0.03,
  cementMaxMm: 0.12,
  interferenceMaxMm: 0.005,
  tightMaxPct: 2,
  retentionMaxMm2: 0.05,
  coneMinDeg: 4,
  openingP95MaxMm: 0.05,
  slideMaxMm: 0.5,
};

type Sample = { p: Point; area: number };
type Weighted = { x: number; weight: number };

const WEIGHTS: ReadonlyArray<readonly [number, number, number]> = [[1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]];
const unit = (a: Readonly<Point>): Point => {
  const length = Math.hypot(a[0], a[1], a[2]);
  return length > 0 ? [a[0] / length, a[1] / length, a[2] / length] : [0, 0, 0];
};
const cross = (a: Readonly<Point>, b: Readonly<Point>): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: Readonly<Point>, b: Readonly<Point>, k: number): Point => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mm = (value: number): string => value.toFixed(3).replace(".", ",");

// Four points per face, each worth a quarter of its area.
function sample(lens: SeatedLens, from: number, to: number): Array<Sample> {
  const { positions, index } = lens.mesh;
  const out: Array<Sample> = [];
  for (let f = from; f < to; f += 1) {
    const corners = [0, 1, 2].map((k): Point => {
      const v = (index[f * 3 + k] ?? 0) * 3;
      return [positions[v] ?? 0, positions[v + 1] ?? 0, positions[v + 2] ?? 0];
    });
    const [a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0]] = corners;
    const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const area = Math.hypot(n[0], n[1], n[2]) / 8;
    if (area <= 0) { continue; }
    for (const [x, y, z] of WEIGHTS) {
      out.push({ p: [a[0] * x + b[0] * y + c[0] * z, a[1] * x + b[1] * y + c[1] * z, a[2] * x + b[2] * y + c[2] * z], area });
    }
  }
  return out;
}

function quantile(values: ReadonlyArray<Weighted>, q: number): number {
  const sorted = values.toSorted((a, b): number => a.x - b.x);
  const target = sorted.reduce((sum, item): number => sum + item.weight, 0) * q;
  let sum = 0;
  for (const item of sorted) {
    sum += item.weight;
    if (sum >= target) { return item.x; }
  }
  return sorted.at(-1)?.x ?? Number.NaN;
}

function worst(verdicts: ReadonlyArray<FitVerdict>): FitVerdict {
  const order: ReadonlyArray<FitVerdict> = ["NAO_ENCAIXA", "SEM_PROVA", "AJUSTA", "ENCAIXA"];
  return order.find((item): boolean => verdicts.includes(item)) ?? "SEM_PROVA";
}

function innerTree(lens: SeatedLens): SurfaceTree {
  const { positions, index } = lens.mesh;
  const soup = new Float64Array(lens.innerFaces * 9);
  for (let i = 0; i < lens.innerFaces * 3; i += 1) {
    const v = (index[lens.outerFaces * 3 + i] ?? 0) * 3;
    soup[i * 3] = positions[v] ?? 0;
    soup[i * 3 + 1] = positions[v + 1] ?? 0;
    soup[i * 3 + 2] = positions[v + 2] ?? 0;
  }
  return surfaceTree(soup);
}

/**
 * Measures how a built lens sits on the scanned tooth and judges it against laboratory limits.
 * @param lens - Lens from seatLens.
 * @param surfaces - Scanned surfaces of the same tooth.
 * @param limits - Laboratory limits.
 * @param edgeBandMm - Width next to the edge where the cement space is smaller on purpose.
 * @returns The four gauges and the overall verdict.
 */
export function proveFit(lens: SeatedLens, surfaces: ToothSurfaces, limits: FitLimits, edgeBandMm: number): LensFit {
  if (lens.tooth !== surfaces.number) { throw new Error("A lente e a superfície de apoio pertencem a dentes diferentes."); }
  const values = [limits.cementMinMm, limits.cementMaxMm, limits.interferenceMaxMm, limits.tightMaxPct, limits.retentionMaxMm2, limits.coneMinDeg, limits.openingP95MaxMm, limits.slideMaxMm];
  if (values.some((value): boolean => !Number.isFinite(value) || value < 0) || limits.cementMaxMm < limits.cementMinMm) { throw new Error("O perfil de encaixe tem limites ausentes ou inválidos."); }
  const { support, around } = surfaces;
  const { axis } = lens;
  const inside = sample(lens, lens.outerFaces, lens.outerFaces + lens.innerFaces);
  const gaps = inside.map((item): number => nearest(support, item.p[0], item.p[1], item.p[2]).signed);
  const rim: Array<Point> = [];
  for (let i = 0; i < lens.border.length; i += 3) { rim.push([lens.border[i] ?? 0, lens.border[i + 1] ?? 0, lens.border[i + 2] ?? 0]); }

  // 1) FOLGA
  const core: Array<Weighted> = [];
  let worstInterferenceMm = 0;
  inside.forEach((item, i): void => {
    const gap = gaps[i] ?? 0;
    worstInterferenceMm = Math.max(worstInterferenceMm, -gap);
    let far = Infinity;
    for (const q of rim) { far = Math.min(far, (item.p[0] - q[0]) ** 2 + (item.p[1] - q[1]) ** 2 + (item.p[2] - q[2]) ** 2); }
    if (Math.sqrt(far) >= edgeBandMm) { core.push({ x: gap, weight: item.area }); }
  });
  const coreArea = core.reduce((sum, item): number => sum + item.weight, 0);
  const tightPct = coreArea > 0 ? (core.reduce((sum, item): number => sum + (item.x < limits.cementMinMm - 1e-3 ? item.weight : 0), 0) / coreArea) * 100 : 0;
  const spread = { p5Mm: quantile(core, 0.05), p50Mm: quantile(core, 0.5), p95Mm: quantile(core, 0.95), worstInterferenceMm, tightPct };
  let cementGauge: Gauge = { verdict: "ENCAIXA", reason: "Folga dentro do perfil, sem toque." };
  if (core.length === 0) {
    cementGauge = { verdict: "SEM_PROVA", reason: "Peça estreita demais para medir longe da borda." };
  } else if (worstInterferenceMm > limits.interferenceMaxMm) {
    cementGauge = { verdict: "NAO_ENCAIXA", reason: `A peça entra ${mm(worstInterferenceMm)} mm no dente.` };
  } else if (tightPct > limits.tightMaxPct) {
    cementGauge = { verdict: "NAO_ENCAIXA", reason: `${tightPct.toFixed(0)}% do miolo tem menos folga que o mínimo: não cabe cimento.` };
  } else if (spread.p95Mm > limits.cementMaxMm) {
    cementGauge = { verdict: "AJUSTA", reason: `Folga passa do máximo em parte do miolo (${mm(spread.p95Mm)} mm).` };
  }

  // 2) ENTRADA: o que fica na frente quando a peça sai pelo eixo
  const u = unit(cross(lens.towardsGum, axis));
  const v = cross(axis, u);
  const held = (direction: Point, stride: number): number => {
    let area = 0;
    for (let i = 0; i < inside.length; i += stride) {
      const item = inside[i];
      if (item !== undefined && firstHit(support, mix(item.p, direction, 1e-3), direction, 1e-3) !== null) { area += item.area * stride; }
    }
    return area;
  };
  const few = Math.max(1, Math.floor(inside.length / 2500)) | 1;
  const retentionMm2 = held(axis, 1);
  let coneDeg = 0;
  if (retentionMm2 <= limits.retentionMaxMm2) {
    for (let degrees = 2; degrees <= 20; degrees += 2) {
      const reach = Math.tan((degrees * Math.PI) / 180);
      let free = true;
      for (let k = 0; k < 8 && free; k += 1) {
        const angle = (k * Math.PI) / 4;
        free = held(unit(mix(mix(axis, u, reach * Math.cos(angle)), v, reach * Math.sin(angle))), few) <= limits.retentionMaxMm2;
      }
      if (!free) { break; }
      coneDeg = degrees;
    }
  }
  let neighbourBlockMm2 = 0;
  for (const item of sample(lens, 0, lens.outerFaces)) {
    if (firstHit(around, mix(item.p, axis, 1e-3), axis, 1e-3) !== null) { neighbourBlockMm2 += item.area; }
  }
  let entryGauge: Gauge = { verdict: "ENCAIXA", reason: `Entra livre com até ${String(coneDeg)} graus de erro de direção.` };
  if (retentionMm2 > limits.retentionMaxMm2) {
    entryGauge = { verdict: "NAO_ENCAIXA", reason: `${mm(retentionMm2)} mm² da face interna prendem no dente ao entrar.` };
  } else if (neighbourBlockMm2 > limits.retentionMaxMm2) {
    entryGauge = { verdict: "NAO_ENCAIXA", reason: `O dente vizinho ou a gengiva fecha o caminho em ${mm(neighbourBlockMm2)} mm² da peça.` };
  } else if (coneDeg < limits.coneMinDeg) {
    entryGauge = { verdict: "AJUSTA", reason: `Entra, mas só com até ${String(coneDeg)} graus de erro de direção.` };
  }

  // 3) BORDA: abertura da borda sobre o dente e pontos da borda que caem fora dele
  const openings: Array<Weighted> = [];
  let offTooth = 0;
  for (const q of rim) {
    openings.push({ x: Math.abs(nearest(support, q[0], q[1], q[2]).signed), weight: 1 });
    if (surfaces.owner[nearest(around, q[0], q[1], q[2]).face] !== surfaces.number) { offTooth += 1; }
  }
  const openingP95Mm = quantile(openings, 0.95);
  let edgeGauge: Gauge = { verdict: "ENCAIXA", reason: "Borda assentada sobre o dente." };
  if (rim.length === 0) {
    edgeGauge = { verdict: "SEM_PROVA", reason: "A peça não tem borda para medir." };
  } else if (offTooth > 0) {
    edgeGauge = { verdict: "AJUSTA", reason: `A borda cai fora do dente em ${String(offTooth)} ponto(s).` };
  } else if (openingP95Mm > limits.openingP95MaxMm) {
    edgeGauge = { verdict: "AJUSTA", reason: `A borda fica aberta ${mm(openingP95Mm)} mm.` };
  }

  // 4) BERÇO: empurra para os lados, sem levantar, até tocar
  const probes = inside.filter((_, i): boolean => i % few === 0).map((item): Point => item.p);
  const centre: Point = [0, 0, 0];
  for (const p of probes) {
    for (let k = 0; k < 3; k += 1) { centre[k] = (centre[k] ?? 0) + (p[k] ?? 0) / probes.length; }
  }
  const touches = (move: (p: Point) => Point): boolean =>
    probes.some((p): boolean => {
      const q = move(p);
      return nearest(support, q[0], q[1], q[2]).signed < -limits.interferenceMaxMm;
    });
  const until = (limit: number, step: number, make: (amount: number) => (p: Point) => Point): number => {
    let amount = 0;
    while (amount + step <= limit + 1e-9 && !touches(make(amount + step))) { amount += step; }
    return amount;
  };
  const names = ["para um lado", "na diagonal da gengiva", "para a gengiva", "na diagonal da gengiva", "para o outro lado", "na diagonal da borda", "para a borda incisal", "na diagonal da borda"];
  let slideMm = 0;
  let slideTowards = "nenhum lado";
  for (let k = 0; k < 8; k += 1) {
    const angle = (k * Math.PI) / 4;
    const direction = mix(mix([0, 0, 0], u, Math.cos(angle)), v, Math.sin(angle));
    const reached = until(1, 0.05, (amount): ((p: Point) => Point) => (p): Point => mix(p, direction, amount));
    if (reached > slideMm) {
      slideMm = reached;
      slideTowards = names[k] ?? slideTowards;
    }
  }
  const turn = (degrees: number): ((p: Point) => Point) => (p): Point => {
    const angle = (degrees * Math.PI) / 180;
    const r: Point = [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
    const x = cross(axis, r);
    const along = (axis[0] * r[0] + axis[1] * r[1] + axis[2] * r[2]) * (1 - Math.cos(angle));
    return [
      centre[0] + r[0] * Math.cos(angle) + x[0] * Math.sin(angle) + axis[0] * along,
      centre[1] + r[1] * Math.cos(angle) + x[1] * Math.sin(angle) + axis[1] * along,
      centre[2] + r[2] * Math.cos(angle) + x[2] * Math.sin(angle) + axis[2] * along,
    ];
  };
  const turnDeg = Math.max(until(10, 1, turn), until(10, 1, (degrees): ((p: Point) => Point) => turn(-degrees)));
  const cradleGauge: Gauge =
    slideMm > limits.slideMaxMm
      ? { verdict: "AJUSTA", reason: `A peça desliza ${mm(slideMm)} mm ${slideTowards} sem travar: precisa de guia de posição na cimentação.` }
      : { verdict: "ENCAIXA", reason: `Deslize de até ${mm(slideMm)} mm.` };

  // Espessura construída: da face externa até a interna
  const intaglio = innerTree(lens);
  const thickness = sample(lens, 0, lens.outerFaces).map((item): Weighted => ({ x: nearest(intaglio, item.p[0], item.p[1], item.p[2]).distance, weight: item.area }));
  return {
    verdict: worst([cementGauge.verdict, entryGauge.verdict, edgeGauge.verdict, cradleGauge.verdict]),
    profile: limits.profile,
    cement: { ...cementGauge, ...spread },
    entry: { ...entryGauge, retentionMm2, coneDeg, neighbourBlockMm2 },
    edge: { ...edgeGauge, openingP95Mm, offTooth },
    cradle: { ...cradleGauge, slideMm, slideTowards, turnDeg },
    thicknessP5Mm: quantile(thickness, 0.05),
    thicknessP50Mm: quantile(thickness, 0.5),
  };
}

/** The lens kept after trying more than one way in, with its proof and how many ways were tried. */
export type ProvenLens = { lens: SeatedLens; fit: LensFit; tried: number };
/** A proven lens, or the reason none could be built. */
export type ProvenResult = { ok: true; proven: ProvenLens } | { ok: false; reason: string };

const RANK: ReadonlyArray<FitVerdict> = ["ENCAIXA", "AJUSTA", "SEM_PROVA", "NAO_ENCAIXA"];
const TILT_SHARES: ReadonlyArray<number> = [0, 0.5, 1];

function better(a: LensFit, b: LensFit): boolean {
  const rank = RANK.indexOf(a.verdict) - RANK.indexOf(b.verdict);
  if (rank !== 0) { return rank < 0; }
  if (Math.abs(a.entry.retentionMm2 - b.entry.retentionMm2) > 1e-3) { return a.entry.retentionMm2 < b.entry.retentionMm2; }
  if (Math.abs(a.cement.worstInterferenceMm - b.cement.worstInterferenceMm) > 1e-3) { return a.cement.worstInterferenceMm < b.cement.worstInterferenceMm; }
  return a.cement.p95Mm < b.cement.p95Mm;
}

/**
 * Builds the lens along the arch radius, along the direction the face looks at and halfway, proves each and keeps the best.
 * @param surfaces - Scanned surfaces of the tooth.
 * @param frame - Tooth frame.
 * @param profile - Cement space of the laboratory.
 * @param recipe - Thickness asked by the dentist.
 * @param limits - Laboratory limits for the proof.
 * @param options - Grid step, setbacks and tilt limit.
 * @returns The best lens with its proof, or the reason none was built.
 */
export function seatProven(surfaces: ToothSurfaces, frame: ToothFrame, profile: SeatProfile, recipe: LensRecipe, limits: FitLimits, options: SeatOptions = seatDefaults): ProvenResult {
  let best: ProvenLens | null = null;
  let reason = "Nenhum eixo de entrada foi tentado.";
  let tried = 0;
  for (const tiltShare of TILT_SHARES) {
    const result = seatLens(surfaces, frame, profile, recipe, { ...options, tiltShare });
    tried += 1;
    if (!result.ok) {
      ({ reason } = result);
      continue;
    }
    const fit = proveFit(result.lens, surfaces, limits, profile.edgeBandMm);
    if (best === null || better(fit, best.fit)) { best = { lens: result.lens, fit, tried }; }
  }
  return best === null ? { ok: false, reason } : { ok: true, proven: { ...best, tried } };
}
