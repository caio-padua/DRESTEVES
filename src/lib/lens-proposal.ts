// Proposição de lentes: a lente não copia o dente, propõe o sorriso. A partir das medidas de cada coroa,
// calcula borda, gengiva, largura, linha média e espessura de cada peça. Tudo sai como ESTIMADO: o dentista decide na consulta e no ato.
import { z } from "zod";

export const LENS_PROPOSAL_CONTRACT = "pax-proposta-lentes/1";

/** One crown read from the arch, in millimetres. Heights grow toward the incisal edge; `facial` is how far the face sits in front of the smooth arch curve. */
export type ToothMeasure = { fdi: number; width: number; gapMesial: number; incisal: number; gingival: number; facial: number };

export const roles = ["lente", "coroa", "mantida", "fora"] as const;
/** What the case map decided for the tooth: new lens, crown, kept piece used as reference, or outside the plan. */
export type ToothRole = (typeof roles)[number];
export type ToothInput = ToothMeasure & { role: ToothRole };

export const styles = ["conservadora", "nivelada", "gengivoplastia"] as const;
/** The three proposals the screen offers side by side. */
export type ProposalStyle = (typeof styles)[number];
export const styleLabels: Readonly<Record<ProposalStyle, string>> = { conservadora: "Só lente", nivelada: "Lente com nivelamento", gengivoplastia: "Lente com gengivoplastia" };
export const styleHints: Readonly<Record<ProposalStyle, string>> = {
  conservadora: "Segue o dente de hoje · sem mexer na gengiva",
  nivelada: "Alinha borda, face e largura · gengiva só iguala o par",
  gengivoplastia: "Alinha tudo e sobe a gengiva para dar proporção",
};

/** Clinic defaults of the proposal. They are starting values to adjust, never measurements. */
export type ProposalSettings = {
  midlineLimit: number;
  gumLimit: number;
  lengthLimit: number;
  minThickness: number;
  maxThickness: number;
  facialLimit: number;
  ratio: number;
  lateralStep: number;
  flossGap: number;
  stumpRatio: number;
  prepLimit: number;
};

export const exampleSettings: ProposalSettings = { midlineLimit: 2, gumLimit: 2, lengthLimit: 2, minThickness: 0.3, maxThickness: 1.5, facialLimit: 1, ratio: 0.8, lateralStep: 0.5, flossGap: 0.05, stumpRatio: 0.55, prepLimit: 0.5 };

/** Shape of the incisal edge and of the contacts of one piece. */
export type EdgeDesign = { chamferMesial: number; chamferDistal: number; lobes: number; serration: number; translucency: number; wrap: "topo" | "envolve"; contact: "ponto" };

export type ToothProposal = {
  fdi: number;
  piece: "lente" | "coroa" | "mantida";
  widthNow: number;
  heightNow: number;
  width: number;
  height: number;
  incisalAdd: number;
  incisalCut: number;
  gumCut: number;
  cervicalCover: number;
  thickness: number;
  prepFacial: number;
  mesialAdd: number;
  distalAdd: number;
  prepProximal: number;
  edge: EdgeDesign;
  notes: Array<string>;
};

export type ProposalSummary = { pieces: number; lenses: number; crowns: number; kept: number; gumTeeth: number; gumTotal: number; maxThickness: number; midlineShift: number; alerts: number };
export type ArchProposal = { style: ProposalStyle; teeth: Array<ToothProposal>; summary: ProposalSummary; midlineNote: string | null };

const round = (value: number): number => Math.round(value * 100) / 100;
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const position = (fdi: number): number => fdi % 10;
const isLeft = (fdi: number): boolean => Math.floor(fdi / 10) === 2 || Math.floor(fdi / 10) === 3;
const mm = (value: number): string => `${round(value).toFixed(2).replace(".", ",")} mm`;

function median(values: ReadonlyArray<number>): number {
  if (values.length === 0) { return 0; }
  const sorted = values.toSorted((a, b): number => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

export const profiles = ["masculino", "feminino"] as const;
/** Smile character the dentist picks: it shapes corners and the lateral step, never sizes read from the mouth. */
export type ProposalProfile = (typeof profiles)[number];
export const profileLabels: Readonly<Record<ProposalProfile, string>> = { masculino: "Homem", feminino: "Mulher" };
export const profileHints: Readonly<Record<ProposalProfile, string>> = { masculino: "Quinas mais retas · borda mais plana · canino marcado", feminino: "Quinas arredondadas · lateral mais curto · borda em curva" };
/** How much of the corner rounding and of the lateral step the masculine profile keeps. Example values, adjustable. */
export const masculineEdge = { chamfer: 0.5, lateralStep: 0.5 } as const;

export const models = ["suave", "natural", "marcante", "oval", "jovem"] as const;
/** Lens design the dentist picks from the menu: it shapes the corners and how far the centrals stand over the laterals, never sizes read from the mouth. */
export type ProposalModel = (typeof models)[number];
export const modelLabels: Readonly<Record<ProposalModel, string>> = { suave: "Suave", natural: "Natural", marcante: "Marcante", oval: "Oval clássico", jovem: "Jovem" };
export const modelHints: Readonly<Record<ProposalModel, string>> = {
  suave: "Cantos redondos · transição contínua",
  natural: "Proporção intermediária · combina com os outros dentes",
  marcante: "Borda mais reta · ângulos definidos",
  oval: "Contorno alongado · quinas em curva",
  jovem: "Centrais um pouco mais compridos que os laterais",
};
/** Corner rounding kept by each model and the extra step, in millimetres, between central and lateral. Menu values shared with the Manager; examples, adjustable. */
export const modelEdge: Readonly<Record<ProposalModel, { corner: number; central: number }>> = {
  suave: { corner: 1.15, central: 0 }, natural: { corner: 1, central: 0 }, marcante: { corner: 0.75, central: 0 }, oval: { corner: 1.3, central: 0 }, jovem: { corner: 0.9, central: 0.25 },
};
/** Order in which the models are offered for each smile profile; the profile never hides a model. */
export const modelOrder: Readonly<Record<ProposalProfile, ReadonlyArray<ProposalModel>>> = {
  masculino: ["marcante", "natural", "jovem", "oval", "suave"], feminino: ["suave", "oval", "jovem", "natural", "marcante"],
};

/**
 * Edge and contact pattern of a tooth position: chamfered corners, a finely serrated edge and a contact that only touches.
 * @param fdi - FDI number.
 * @param biteClear - Whether the bite was measured and leaves room for the edge to wrap.
 * @param profile - Smile character; the masculine one squares the corners.
 * @param model - Lens design from the menu; it scales the corner rounding.
 * @returns Pattern of the piece.
 */
export function edgeFor(fdi: number, biteClear: boolean, profile: ProposalProfile = "feminino", model: ProposalModel = "natural"): EdgeDesign {
  const p = position(fdi);
  const wrap = biteClear && p <= 3 ? "envolve" : "topo";
  const k = (profile === "masculino" ? masculineEdge.chamfer : 1) * modelEdge[model].corner;
  if (p === 1) { return { chamferMesial: round(0.3 * k), chamferDistal: round(0.6 * k), lobes: 3, serration: 0.1, translucency: 1.5, wrap, contact: "ponto" }; }
  if (p === 2) { return { chamferMesial: round(0.4 * k), chamferDistal: round(0.9 * k), lobes: 3, serration: 0.08, translucency: 1.2, wrap, contact: "ponto" }; }
  if (p === 3) { return { chamferMesial: round(0.5 * k), chamferDistal: round(0.8 * k), lobes: 1, serration: 0.05, translucency: 0.8, wrap, contact: "ponto" }; }
  return { chamferMesial: 0.3, chamferDistal: 0.3, lobes: 0, serration: 0, translucency: 0, wrap: "topo", contact: "ponto" };
}

/** Space kept between the new edge and the opposing tooth when the bite was read on the scan. Example value, adjustable. */
export const BITE_CLEARANCE = 0.3;
/** How far an edge may rise before the read bite stops it; infinite while the bite of that tooth was not read. */
type BiteCap = (fdi: number) => number;

/** Crown height each position should reach, taken from another arch. */
export type ArchGuide = ReadonlyMap<number, number>;

/** Lower crown height for each millimetre of upper crown width at the same position, central to second premolar. Textbook averages used as an example, not measures.
 * The upper width carries the proportion because the gum line read on the scan is not reliable enough to carry the upper height. */
export const lowerHeightPerUpperWidth: ReadonlyArray<number> = [1.06, 1.46, 1.47, 1.21, 1.14];

/**
 * Heights the lower teeth should reach so the lower arch follows the proportion of the upper one.
 * @param upper - Crowns of the upper arch as they are today, kept pieces included.
 * @returns Wanted crown height for each lower position that has an upper tooth to follow.
 */
export function guideFromUpper(upper: ReadonlyArray<ToothMeasure>): Map<number, number> {
  const out = new Map<number, number>();
  for (const [index, factor] of lowerHeightPerUpperWidth.entries()) {
    const widths = upper.flatMap((t): Array<number> => (Math.floor(t.fdi / 10) <= 2 && position(t.fdi) === index + 1 && t.width > 0 ? [t.width] : []));
    if (widths.length > 0) { out.set(index + 1, round((widths.reduce((sum, v): number => sum + v, 0) / widths.length) * factor)); }
  }
  return out;
}

type Work = { input: ToothInput; piece: ToothProposal["piece"]; stump: boolean };

function heightOf(tooth: ToothMeasure): number { return tooth.incisal - tooth.gingival; }

// A stump is far shorter than its mirror tooth, or than the arch when the mirror is missing or is a stump too.
function findStumps(teeth: ReadonlyArray<ToothInput>, ratio: number): Set<number> {
  const out = new Set<number>();
  for (const tooth of teeth) {
    const mirror = teeth.find((other): boolean => other.fdi !== tooth.fdi && position(other.fdi) === position(tooth.fdi));
    const family = teeth.flatMap((other): Array<number> => (other.fdi !== tooth.fdi && Math.abs(position(other.fdi) - position(tooth.fdi)) <= 1 ? [heightOf(other)] : []));
    const arch = median(family);
    const reference = mirror !== undefined && heightOf(mirror) >= arch * ratio ? heightOf(mirror) : arch;
    if (reference > 0 && heightOf(tooth) < reference * ratio) { out.add(tooth.fdi); }
  }
  return out;
}

function pairOf(work: ReadonlyArray<Work>, p: number): Array<Work> { return work.filter((w): boolean => position(w.input.fdi) === p); }

// Incisal level each position should reach: kept pieces set it, otherwise the longer tooth of the mirrored pair, then the smile curve.
function incisalTargets(work: ReadonlyArray<Work>, style: ProposalStyle, settings: ProposalSettings, guide: ArchGuide | undefined, canineStep: number, cap: BiteCap): Map<number, number> {
  const out = new Map<number, number>();
  const follows = guide !== undefined && style !== "conservadora";
  for (let p = 1; p <= 8; p += 1) {
    const pair = pairOf(work, p);
    const kept = pair.filter((w): boolean => w.piece === "mantida");
    const sound = pair.filter((w): boolean => w.piece !== "mantida" && !w.stump);
    if (kept.length > 0) { out.set(p, kept.reduce((sum, w): number => sum + w.input.incisal, 0) / kept.length); }
    else if (sound.length > 0) { out.set(p, Math.max(...sound.map((w): number => w.input.incisal))); }
  }
  if (follows) {
    // The other arch gives the height; the mirrored pair shares one gum level, so both edges end level.
    for (const [p, height] of guide) {
      const pair = pairOf(work, p);
      if (pair.length > 0 && pair.every((w): boolean => w.piece !== "mantida")) { out.set(p, pair.reduce((sum, w): number => sum + w.input.gingival, 0) / pair.length + height); }
    }
  }
  const central = out.get(1);
  if (style !== "conservadora" && central !== undefined && !follows) {
    for (const p of [2, 3]) {
      const own = out.get(p);
      const keptHere = pairOf(work, p).some((w): boolean => w.piece === "mantida");
      // A lateral never passes the central; a canine keeps its own tip when it is longer.
      if (own !== undefined && !keptHere) { out.set(p, p === 2 ? Math.min(central, Math.max(own, central - settings.lateralStep)) : Math.max(own, central - settings.lateralStep)); }
    }
  }
  // A stump with no sound mirror follows its neighbours.
  for (let p = 1; p <= 8; p += 1) {
    if (out.has(p) || pairOf(work, p).length === 0) { continue; }
    const near = [out.get(p - 1), out.get(p + 1)].filter((v): v is number => v !== undefined);
    if (near.length > 0) { out.set(p, near.reduce((sum, v): number => sum + v, 0) / near.length); }
  }
  if (style !== "conservadora") { edgeLine(out, work, settings.lengthLimit, canineStep, cap); }
  return out;
}

// A lens is never left out of line. The two teeth of a pair end level, at what the shorter one can reach; in the lower arch the four incisors share one plane,
// the canine tip rises at most one step above it and the line never climbs again toward the back.
function edgeLine(out: Map<number, number>, work: ReadonlyArray<Work>, lengthLimit: number, canineStep: number, cap: BiteCap): void {
  const open = (p: number): boolean => { const pair = pairOf(work, p); return pair.length > 0 && pair.every((w): boolean => w.piece !== "mantida"); };
  for (const [p, target] of out) {
    if (!open(p)) { continue; }
    // A lens reaches as far as its limit and the bite allow; a crown only stops at the bite.
    const reach = Math.min(...pairOf(work, p).flatMap((w): Array<number> => (w.piece === "mantida" ? [] : [w.input.incisal + Math.min(w.piece === "lente" ? lengthLimit : Number.POSITIVE_INFINITY, cap(w.input.fdi))])));
    out.set(p, Math.min(target, reach));
  }
  if (!work.some((w): boolean => w.input.fdi >= 30)) { return; }
  const incisors = [1, 2].filter((p): boolean => out.has(p));
  const free = incisors.filter((p): boolean => open(p));
  let plane = Math.min(...incisors.map((p): number => out.get(p) ?? 0));
  if (free.length > 0) {
    // The plane sits where no incisor has to be cut, unless a lens cannot reach that far.
    const tallest = Math.max(...free.flatMap((p): Array<number> => pairOf(work, p).map((w): number => w.input.incisal)));
    const reach = Math.min(...free.map((p): number => out.get(p) ?? 0));
    plane = Math.min(Math.max(plane, tallest), incisors.length === free.length ? reach : plane);
  }
  const canine = out.get(3);
  if (canine !== undefined && open(3) && incisors.length > 0) {
    const tip = Math.min(canine, plane + canineStep);
    out.set(3, tip);
    if (tip < plane && free.length === incisors.length) { plane = Math.max(tip, Math.max(...free.flatMap((p): Array<number> => pairOf(work, p).map((w): number => w.input.incisal)))); }
  }
  for (const p of free) { out.set(p, plane); }
  for (const p of [4, 5]) {
    const own = out.get(p);
    const before = out.get(p - 1);
    if (own !== undefined && before !== undefined && open(p)) { out.set(p, Math.min(own, before)); }
  }
}

type Gum = { cut: number; cover: number; capped: boolean };

// Gingival level of each position. The gum is only ever lowered toward the root, never grafted; one very receded tooth does not drag the others.
function gumPlan(work: ReadonlyArray<Work>, style: ProposalStyle, settings: ProposalSettings, incisal: ReadonlyMap<number, number>, widths: ReadonlyMap<number, number>): Map<number, Gum> {
  const out = new Map<number, Gum>();
  const active = work.filter((w): boolean => w.piece !== "mantida");
  if (style === "conservadora") {
    for (const w of active) { out.set(w.input.fdi, { cut: 0, cover: 0, capped: false }); }
    return out;
  }
  const limit = style === "gengivoplastia" ? settings.gumLimit : settings.gumLimit / 2;
  const floor = median(active.flatMap((w): Array<number> => (w.stump ? [] : [w.input.gingival]))) - limit;
  const levels = new Map<number, number>();
  for (let p = 1; p <= 8; p += 1) {
    const pair = pairOf(active, p).filter((w): boolean => !w.stump);
    if (pair.length === 0) { continue; }
    const kept = pairOf(work, p).filter((w): boolean => w.piece === "mantida");
    let level = Math.min(...pair.map((w): number => w.input.gingival), ...kept.map((w): number => w.input.gingival));
    if (style === "gengivoplastia" && p <= 3) {
      const wanted = pair.reduce((sum, w): number => sum + (incisal.get(p) ?? w.input.incisal) - (widths.get(w.input.fdi) ?? w.input.width) / settings.ratio, 0) / pair.length;
      level = Math.min(level, wanted);
    }
    levels.set(p, Math.max(level, floor));
  }
  const central = levels.get(1);
  const canine = levels.get(3);
  const lateral = levels.get(2);
  // The lateral zenith sits a little toward the edge of its neighbours'.
  if (lateral !== undefined && central !== undefined) { levels.set(2, Math.max(lateral, Math.min(central, canine ?? central) + settings.lateralStep)); }
  for (const w of active) {
    const level = levels.get(position(w.input.fdi));
    if (level === undefined || w.stump) { out.set(w.input.fdi, { cut: 0, cover: 0, capped: false }); continue; }
    const wanted = w.input.gingival - level;
    out.set(w.input.fdi, { cut: clamp(wanted, 0, limit), cover: Math.max(0, -wanted), capped: wanted > limit + 1e-6 });
  }
  return out;
}

type Span = { width: number; mesialAdd: number; distalAdd: number };

// Mirrored widths inside the block of pieces that starts at the midline; the planned midline moves the two centrals' meeting point.
function widthPlan(teeth: ReadonlyArray<Work>, style: ProposalStyle, settings: ProposalSettings, shift: number): Map<number, Span> {
  const out = new Map<number, Span>();
  for (const w of teeth) { out.set(w.input.fdi, { width: w.input.width, mesialAdd: 0, distalAdd: 0 }); }
  if (style === "conservadora") { return out; }
  const sides = [false, true].map((left): Array<Work> => {
    const block: Array<Work> = [];
    const side = teeth.filter((w): boolean => isLeft(w.input.fdi) === left).toSorted((a, b): number => position(a.input.fdi) - position(b.input.fdi));
    for (const [index, w] of side.entries()) {
      // The block ends at a kept piece, at a missing tooth or past the premolars.
      if (w.piece === "mantida" || position(w.input.fdi) !== index + 1 || position(w.input.fdi) > 5 || w.input.gapMesial > 3) { break; }
      block.push(w);
    }
    return block;
  });
  for (const [index, block] of sides.entries()) {
    if (block.length === 0) { continue; }
    const left = index === 1;
    const mirror = sides[left ? 0 : 1] ?? [];
    const weights = block.map((w): number => {
      const twin = mirror.find((other): boolean => position(other.input.fdi) === position(w.input.fdi));
      return w.stump && twin !== undefined ? twin.input.width : twin === undefined || twin.stump ? w.input.width : (w.input.width + twin.input.width) / 2;
    });
    const total = weights.reduce((sum, v): number => sum + v, 0);
    const end = block.reduce((sum, w): number => sum + w.input.gapMesial + w.input.width, 0);
    const span = end + (left ? -shift : shift);
    let oldEdge = 0;
    let newEdge = left ? shift : -shift;
    for (const [i, w] of block.entries()) {
      const oldMesial = oldEdge + w.input.gapMesial;
      const oldDistal = oldMesial + w.input.width;
      const share = (span * (weights[i] ?? 0)) / total;
      const newMesial = newEdge + settings.flossGap / 2;
      const newDistal = newEdge + share - settings.flossGap / 2;
      out.set(w.input.fdi, { width: newDistal - newMesial, mesialAdd: oldMesial - newMesial, distalAdd: newDistal - oldDistal });
      oldEdge = oldDistal;
      newEdge += share;
    }
  }
  return out;
}

/**
 * Proposal for one arch in one of the three styles.
 * @param teeth - Crowns of the arch with what the case map decided for each.
 * @param style - Só lente, nivelamento or gengivoplastia.
 * @param settings - Clinic defaults.
 * @param midline - Planned midline against the dental one, millimetres toward the patient's left.
 * @param biteClear - Whether the bite was measured and leaves room at the edges.
 * @param guide - Crown heights taken from the other arch, when this arch follows its proportion.
 * @param profile - Smile character chosen by the dentist.
 * @param bite - Room read on the scan between each edge and the opposing arch; an edge never rises past it.
 * @param model - Lens design from the menu; it shapes corners and the step of the lateral.
 * @returns What each piece adds, removes and covers, with the alerts the dentist decides on.
 */
export function proposeArch(teeth: ReadonlyArray<ToothInput>, style: ProposalStyle, settings: ProposalSettings, midline: number, biteClear: boolean, guide?: ArchGuide, profile: ProposalProfile = "feminino", bite?: ReadonlyMap<number, number>, model: ProposalModel = "natural"): ArchProposal {
  const cap: BiteCap = (fdi): number => Math.max(0, (bite?.get(fdi) ?? Number.POSITIVE_INFINITY) - BITE_CLEARANCE);
  const tuned: ProposalSettings = { ...settings, lateralStep: round(settings.lateralStep * (profile === "masculino" ? masculineEdge.lateralStep : 1) + modelEdge[model].central) };
  const stumps = findStumps(teeth, settings.stumpRatio);
  const work = teeth.flatMap((input): Array<Work> => {
    if (input.role === "fora") { return []; }
    const stump = input.role !== "mantida" && stumps.has(input.fdi);
    return [{ input, stump, piece: input.role === "mantida" ? "mantida" : stump || input.role === "coroa" ? "coroa" : "lente" }];
  });
  const centrals = pairOf(work, 1);
  const free = centrals.length === 2 && centrals.every((w): boolean => w.piece !== "mantida");
  const shift = style === "conservadora" || !free ? 0 : clamp(midline, -settings.midlineLimit, settings.midlineLimit);
  let midlineNote: string | null = null;
  if (style !== "conservadora" && !free && Math.abs(midline) > 0.05) { midlineNote = "Linha média presa: um incisivo central não entra na troca"; }
  else if (Math.abs(midline) > settings.midlineLimit + 1e-6 && style !== "conservadora") { midlineNote = `Linha média pedida ${mm(midline)} · usada ${mm(shift)} pelo limite`; }

  const widths = widthPlan(work, style, settings, shift);
  const incisal = incisalTargets(work, style, tuned, guide, settings.lateralStep, cap);
  const gums = gumPlan(work, style, tuned, incisal, new Map([...widths].map(([fdi, span]): [number, number] => [fdi, span.width])));
  const active = work.filter((w): boolean => w.piece !== "mantida");
  const faces = active.map((w): number => w.input.facial);
  const keptFace = work.flatMap((w): Array<number> => (w.piece === "mantida" ? [w.input.facial] : []));
  const face = faces.length === 0 ? 0 : Math.max(Math.min(Math.max(...faces), median(faces) + settings.facialLimit), ...keptFace);

  const out = work.map((w): ToothProposal => {
    const t = w.input;
    const heightNow = heightOf(t);
    if (w.piece === "mantida") {
      return { fdi: t.fdi, piece: "mantida", widthNow: round(t.width), heightNow: round(heightNow), width: round(t.width), height: round(heightNow), incisalAdd: 0, incisalCut: 0, gumCut: 0, cervicalCover: 0, thickness: 0, prepFacial: 0, mesialAdd: 0, distalAdd: 0, prepProximal: 0, edge: edgeFor(t.fdi, false, profile, model), notes: ["Peça mantida · referência de forma e altura"] };
    }
    const notes: Array<string> = [];
    const target = style === "conservadora" ? t.incisal : incisal.get(position(t.fdi)) ?? t.incisal;
    const wanted = target - t.incisal;
    // A crown rebuilds the tooth, so the lens limit does not hold its edge.
    const lengthLimit = w.piece === "coroa" ? Number.POSITIVE_INFINITY : settings.lengthLimit;
    const room = bite?.get(t.fdi);
    const incisalAdd = clamp(wanted, 0, Math.min(lengthLimit, cap(t.fdi)));
    const incisalCut = wanted < -0.1 ? -wanted : 0;
    const gum = gums.get(t.fdi) ?? { cut: 0, cover: 0, capped: false };
    const span = widths.get(t.fdi) ?? { width: t.width, mesialAdd: 0, distalAdd: 0 };
    const thickness = style === "conservadora" ? settings.minThickness : settings.minThickness + Math.max(0, face - t.facial);
    const prepFacial = style === "conservadora" ? 0 : Math.max(0, t.facial - face);
    const prepProximal = Math.max(0, -span.mesialAdd) + Math.max(0, -span.distalAdd);
    if (guide?.has(position(t.fdi)) === true && style !== "conservadora") { notes.push(`Altura pela proporção dos dentes de cima · ${mm(guide.get(position(t.fdi)) ?? 0)}`); }
    if (w.stump) { notes.push("Dente em toco · coroa, não lente · altura pelo dente espelhado"); }
    if (wanted > lengthLimit + 1e-6) { notes.push(`Borda pedia ${mm(wanted)} · limitada a ${mm(lengthLimit)}`); }
    if (incisalCut > 0) { notes.push(`Borda ${mm(incisalCut)} acima da linha · ajuste de borda a decidir`); }
    if (gum.cut > 0) { notes.push(`Gengivoplastia ${mm(gum.cut)} · confirmar sondagem e osso no ato`); }
    if (gum.capped) { notes.push("Gengiva no limite · dente fica mais curto que o par"); }
    if (gum.cover > 0.1) { notes.push(`Cervical ${mm(gum.cover)} além da linha · cobertura decidida no ato`); }
    if (thickness > settings.maxThickness + 1e-6) { notes.push(`Lente espessa ${mm(thickness)} · avaliar alinhamento antes`); }
    if (prepFacial > settings.prepLimit + 1e-6) { notes.push(`Dente à frente ${mm(prepFacial)} · desgaste acima do padrão`); }
    else if (prepFacial > 0.05) { notes.push(`Desgaste da face ${mm(prepFacial)}`); }
    if (prepProximal > settings.prepLimit + 1e-6) { notes.push(`Desgaste lateral ${mm(prepProximal)} · acima do padrão`); }
    if (position(t.fdi) <= 3 && heightNow > 0 && t.width / heightNow > 1.15) { notes.push("Dente largo e curto na leitura · conferir a linha da gengiva em boca"); }
    if (room !== undefined && Number.isFinite(room)) { notes.push(incisalAdd >= cap(t.fdi) - 0.005 && cap(t.fdi) < lengthLimit ? `Borda parada pela mordida · folga lida ${mm(room)}` : `Mordida lida · folga ${mm(room)} até o dente oposto`); }
    else if (room !== undefined) { notes.push("Mordida lida · nenhum dente oposto sobre a borda"); }
    else if (!biteClear && position(t.fdi) <= 3) { notes.push("Mordida não medida · borda reta, sem gancho"); }
    // The edge wraps behind only where the read bite leaves the clearance after the edge rises.
    const clear = biteClear || (room !== undefined && room - incisalAdd >= BITE_CLEARANCE - 0.005);
    return {
      fdi: t.fdi, piece: w.piece, widthNow: round(t.width), heightNow: round(heightNow), width: round(span.width), height: round(heightNow + incisalAdd - incisalCut + gum.cut),
      incisalAdd: round(incisalAdd), incisalCut: round(incisalCut), gumCut: round(gum.cut), cervicalCover: round(gum.cover), thickness: round(thickness), prepFacial: round(prepFacial),
      mesialAdd: round(span.mesialAdd), distalAdd: round(span.distalAdd), prepProximal: round(prepProximal), edge: edgeFor(t.fdi, clear, profile, model), notes,
    };
  });
  const pieces = out.filter((t): boolean => t.piece !== "mantida");
  const alertWords = ["limit", "espessa", "acima do padrão", "toco", "decidida no ato"];
  const summary: ProposalSummary = {
    pieces: pieces.length,
    lenses: pieces.filter((t): boolean => t.piece === "lente").length,
    crowns: pieces.filter((t): boolean => t.piece === "coroa").length,
    kept: out.length - pieces.length,
    gumTeeth: pieces.filter((t): boolean => t.gumCut > 0).length,
    gumTotal: round(pieces.reduce((sum, t): number => sum + t.gumCut, 0)),
    maxThickness: pieces.reduce((max, t): number => Math.max(max, t.thickness), 0),
    midlineShift: round(shift),
    alerts: pieces.filter((t): boolean => t.notes.some((note): boolean => alertWords.some((word): boolean => note.includes(word)))).length,
  };
  return { style, teeth: out, summary, midlineNote };
}

/**
 * The dentist's own gum decision for single teeth, over what the proposal suggested.
 * @param proposal - Proposal of the arch.
 * @param cuts - Gingivoplasty the dentist asks per tooth, millimetres toward the root.
 * @param limit - Clinic limit for one tooth.
 * @returns The proposal with those teeth changed and the summary counted again.
 */
export function withGumCuts(proposal: ArchProposal, cuts: Readonly<Record<number, number>>, limit: number): ArchProposal {
  const teeth = proposal.teeth.map((t): ToothProposal => {
    const asked = cuts[t.fdi];
    if (asked === undefined || t.piece === "mantida") { return t; }
    const gumCut = round(clamp(asked, 0, limit));
    const notes = t.notes.filter((note): boolean => !note.startsWith("Gengivoplastia"));
    if (gumCut > 0) { notes.push(`Gengivoplastia ${mm(gumCut)} · escolha do dentista · confirmar sondagem e osso no ato`); }
    return { ...t, gumCut, height: round(t.height - t.gumCut + gumCut), notes };
  });
  const pieces = teeth.filter((t): boolean => t.piece !== "mantida");
  return { ...proposal, teeth, summary: { ...proposal.summary, gumTeeth: pieces.filter((t): boolean => t.gumCut > 0).length, gumTotal: round(pieces.reduce((sum, t): number => sum + t.gumCut, 0)) } };
}

export const anchorIds = ["comissuras", "caninos_superiores", "caninos_inferiores", "nariz", "filtro", "queixo"] as const;
export type AnchorId = (typeof anchorIds)[number];
export const anchorLabels: Readonly<Record<AnchorId, string>> = { comissuras: "Cantos da boca", caninos_superiores: "Caninos de cima", caninos_inferiores: "Caninos de baixo", nariz: "Base do nariz", filtro: "Arco do lábio", queixo: "Ângulos do queixo" };
const anchorWeights: Readonly<Record<AnchorId, number>> = { comissuras: 2, caninos_superiores: 2, caninos_inferiores: 1, nariz: 1, filtro: 2, queixo: 1 };

/** One estimate of where the middle of the face falls, in millimetres from the dental midline toward the patient's left. */
export type Anchor = { id: AnchorId; x: number };
export type Midline = { target: number; raw: number; used: Array<AnchorId>; dropped: Array<AnchorId>; spread: number; confidence: "alta" | "média" | "baixa" | "sem âncoras" };

/**
 * Planned midline: the weighted mean of the anchors that agree, kept inside the clinic's limit.
 * @param anchors - Estimates of the facial middle.
 * @param limit - How far the planned midline may leave the dental one.
 * @returns Planned midline, the anchors used and how much they disagree.
 */
export function facialMidline(anchors: ReadonlyArray<Anchor>, limit: number): Midline {
  if (anchors.length === 0) { return { target: 0, raw: 0, used: [], dropped: [], spread: 0, confidence: "sem âncoras" }; }
  const middle = median(anchors.map((a): number => a.x));
  // With three or more anchors, one that sits far from the others is a bad reading, not a face.
  const used = anchors.length < 3 ? [...anchors] : anchors.filter((a): boolean => Math.abs(a.x - middle) <= 3);
  const weight = used.reduce((sum, a): number => sum + anchorWeights[a.id], 0);
  const raw = used.reduce((sum, a): number => sum + a.x * anchorWeights[a.id], 0) / weight;
  const xs = used.map((a): number => a.x);
  const spread = Math.max(...xs) - Math.min(...xs);
  const confidence = used.length >= 4 && spread <= 1.5 ? "alta" : used.length >= 3 && spread <= 3 ? "média" : "baixa";
  return { target: round(clamp(raw, -limit, limit)), raw: round(raw), used: used.map((a): AnchorId => a.id), dropped: anchors.flatMap((a): Array<AnchorId> => (used.includes(a) ? [] : [a.id])), spread: round(spread), confidence };
}

export const photoPoints = ["canto_direito", "canto_esquerdo", "canino_direito", "canino_esquerdo", "canino_inferior_direito", "canino_inferior_esquerdo", "nariz", "filtro", "queixo_direito", "queixo_esquerdo", "linha_dental"] as const;
export type PhotoPointId = (typeof photoPoints)[number];
export const photoPointLabels: Readonly<Record<PhotoPointId, string>> = {
  canto_direito: "Canto da boca · direito do paciente", canto_esquerdo: "Canto da boca · esquerdo", canino_direito: "Ponta do canino de cima · direito", canino_esquerdo: "Ponta do canino de cima · esquerdo",
  canino_inferior_direito: "Ponta do canino de baixo · direito", canino_inferior_esquerdo: "Ponta do canino de baixo · esquerdo", nariz: "Base do nariz", filtro: "Meio do arco do lábio",
  queixo_direito: "Ângulo do queixo · direito", queixo_esquerdo: "Ângulo do queixo · esquerdo", linha_dental: "Encontro dos dois incisivos centrais de cima",
};
/** Points marked on the front photo, as fractions of its width and height. */
export type PhotoMarks = Partial<Record<PhotoPointId, { x: number; y: number }>>;

/**
 * Turns points marked on the front photo into midline anchors. The scan gives the scale: the distance between the upper canines is known in millimetres.
 * @param marks - Marked points, as fractions of the photo.
 * @param aspect - Photo width divided by its height.
 * @param intercanine - Distance between the upper canine tips on the scan, millimetres.
 * @returns Anchors, or none while the scale or the dental midline is not marked.
 */
export function anchorsFromPhoto(marks: PhotoMarks, aspect: number, intercanine: number): Array<Anchor> {
  const point = (id: PhotoPointId): [number, number] | null => { const m = marks[id]; return m === undefined ? null : [m.x * aspect, m.y]; };
  const right = point("canino_direito");
  const left = point("canino_esquerdo");
  const origin = point("linha_dental");
  if (right === null || left === null || origin === null || intercanine <= 0) { return []; }
  const length = Math.hypot(left[0] - right[0], left[1] - right[1]);
  if (length < 1e-6) { return []; }
  // The face may be tilted in the photo: the canine line, not the picture edge, says what is horizontal.
  const ux = (left[0] - right[0]) / length;
  const uy = (left[1] - right[1]) / length;
  const scale = intercanine / length;
  const along = (p: [number, number]): number => ((p[0] - origin[0]) * ux + (p[1] - origin[1]) * uy) * scale;
  const mid = (a: PhotoPointId, b: PhotoPointId): number | null => { const pa = point(a); const pb = point(b); return pa === null || pb === null ? null : (along(pa) + along(pb)) / 2; };
  const single = (a: PhotoPointId): number | null => { const p = point(a); return p === null ? null : along(p); };
  const found: Array<[AnchorId, number | null]> = [["comissuras", mid("canto_direito", "canto_esquerdo")], ["caninos_superiores", mid("canino_direito", "canino_esquerdo")], ["caninos_inferiores", mid("canino_inferior_direito", "canino_inferior_esquerdo")], ["nariz", single("nariz")], ["filtro", single("filtro")], ["queixo", mid("queixo_direito", "queixo_esquerdo")]];
  return found.flatMap(([id, x]): Array<Anchor> => (x === null ? [] : [{ id, x: round(x) }]));
}

const toothSchema = z.object({
  fdi: z.number(), piece: z.enum(["lente", "coroa", "mantida"]), widthNow: z.number(), heightNow: z.number(), width: z.number(), height: z.number(), incisalAdd: z.number(), incisalCut: z.number(), gumCut: z.number(),
  cervicalCover: z.number(), thickness: z.number(), prepFacial: z.number(), mesialAdd: z.number(), distalAdd: z.number(), prepProximal: z.number(),
  edge: z.object({ chamferMesial: z.number(), chamferDistal: z.number(), lobes: z.number(), serration: z.number(), translucency: z.number(), wrap: z.enum(["topo", "envolve"]), contact: z.literal("ponto") }), notes: z.array(z.string()),
});
const settingsSchema = z.object({ midlineLimit: z.number(), gumLimit: z.number(), lengthLimit: z.number(), minThickness: z.number(), maxThickness: z.number(), facialLimit: z.number(), ratio: z.number(), lateralStep: z.number(), flossGap: z.number(), stumpRatio: z.number(), prepLimit: z.number() });
export const lensProposalSchema = z.object({
  versao: z.literal(LENS_PROPOSAL_CONTRACT),
  feitoEm: z.string(),
  arcada: z.enum(["upper", "lower"]),
  estilo: z.enum(styles),
  cor: z.string(),
  origemDasMedidas: z.enum(["exame", "exemplo"]),
  origemDosNumeros: z.literal("estimado"),
  linhaMedia: z.object({ planejada: z.number(), usada: z.number(), ancoras: z.array(z.object({ id: z.enum(anchorIds), x: z.number() })), confianca: z.string() }),
  padroes: settingsSchema,
  dentes: z.array(toothSchema),
  escolhidaPeloDentista: z.boolean(),
  perfil: z.enum(profiles).optional(),
  modelo: z.enum(models).optional(),
  guia: z.object({ origem: z.literal("arcada de cima"), alturas: z.array(z.object({ posicao: z.number(), altura: z.number() })) }).optional(),
});
export type LensProposalRecord = z.infer<typeof lensProposalSchema>;

/**
 * Private file name of a proposal stored at a given moment.
 * @param iso - Moment it was stored.
 * @param jaw - Arch of the proposal.
 * @returns File name.
 */
export function proposalFile(iso: string, jaw: "upper" | "lower"): string {
  return `proposta-lentes-${jaw === "upper" ? "superior" : "inferior"}-${iso.replaceAll(/[:.]/gu, "-")}.json`;
}
