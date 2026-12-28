// Mapa do caso: o que cada dente tem hoje e o que será feito. Regras puras, sem tela.
import { z } from "zod";

export const CASE_MAP_CONTRACT = "pax-mapa-caso/1";

export const toothStates = ["natural", "lente", "coroa", "restauracao", "implante", "ausente"] as const;
export type ToothState = (typeof toothStates)[number];

export const decisions = ["nao_mexer", "manter", "lente_nova", "trocar_lente", "coroa", "trocar_coroa", "pilar_ponte", "ortodontia", "implante", "pontico", "deixar_espaco"] as const;
export type Decision = (typeof decisions)[number];

export const lockModes = ["fechado", "parcial", "delegado"] as const;
export type LockMode = (typeof lockModes)[number];
export const lockItems = ["margem", "comprimento", "face_vestibular", "contato", "oclusal", "cor"] as const;
export type LockItem = (typeof lockItems)[number];
export type Limits = { toleranciaMm: number; trancados: Array<LockItem> };

export type CaseTooth = { fdi: number; estadoAtual: ToothState; decisao: Decision; trava: LockMode | null; limites: Limits | null; observacao: string };
export type Bridge = { pilares: Array<number>; ponticos: Array<number> };
export type CaseMap = {
  contrato: typeof CASE_MAP_CONTRACT;
  versao: number;
  criadoEm: string;
  confirmadoPeloDentista: boolean;
  origem: "paciente" | "dentista";
  dentes: Array<CaseTooth>;
  pontes: Array<Bridge>;
  /** Teeth whose proposed cervical line the dentist checked; absent in maps recorded before this existed. */
  cervicalConferida?: Array<CervicalCheck> | undefined;
};

/** Working copy on screen: 32 teeth, the smile zone, the teeth the patient reported and the absences the exam suggested that nobody confirmed yet.
 * `examStart` names the exam scans the map started from, so the suggestion is made once per exam. */
export type CaseDraft = { teeth: ReadonlyArray<CaseTooth>; smileZone: ReadonlyArray<number>; reported: ReadonlyArray<number>; estimated: ReadonlyArray<number>; examStart: string | null; cervical: ReadonlyArray<CervicalCheck> };
/** The dentist looked at one tooth's proposed cervical line and accepted it: who, when, and whether it was only a test of the screen. */
export type CervicalCheck = { fdi: number; por: string; em: string; teste: boolean };

export type PieceKind = "lens" | "crown" | "bridge";
export type LockDefault = { trava: LockMode; limites: Limits };
export type LockDefaults = Record<PieceKind, LockDefault>;

/** Starting lock per piece type; an example value the dentist edits in Configuração. */
export const exampleLockDefaults: LockDefaults = {
  lens: { trava: "parcial", limites: { toleranciaMm: 0.1, trancados: ["margem", "cor"] } },
  crown: { trava: "parcial", limites: { toleranciaMm: 0.1, trancados: ["margem", "cor"] } },
  bridge: { trava: "delegado", limites: { toleranciaMm: 0.1, trancados: [] } },
};

export const allowedDecisions: Readonly<Record<ToothState, ReadonlyArray<Decision>>> = {
  natural: ["nao_mexer", "lente_nova", "coroa", "pilar_ponte", "ortodontia"],
  lente: ["manter", "trocar_lente", "coroa"],
  coroa: ["manter", "trocar_coroa"],
  restauracao: ["manter", "coroa", "lente_nova"],
  implante: ["manter", "trocar_coroa"],
  ausente: ["implante", "pontico", "deixar_espaco"],
};

const resting: ReadonlySet<Decision> = new Set(["nao_mexer", "manter", "deixar_espaco"]);
const upperRow = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const lowerRow = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
/** Teeth in the order they sit in the mouth, right to left, upper then lower. */
export const archRows: ReadonlyArray<ReadonlyArray<number>> = [upperRow, lowerRow];
export const defaultSmileZone: ReadonlyArray<number> = [15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35];

/**
 * Whether a decision may be chosen for a tooth in a given state.
 * @param state What the tooth has today.
 * @param decision What would be done.
 * @returns True when the pair is allowed.
 */
export function isAllowed(state: ToothState, decision: Decision): boolean {
  return allowedDecisions[state].includes(decision);
}

/**
 * The decision that leaves a tooth out of the work list.
 * @param state What the tooth has today.
 * @returns nao_mexer, manter or deixar_espaco.
 */
export function restingDecision(state: ToothState): Decision {
  if (state === "natural") { return "nao_mexer"; }
  return state === "ausente" ? "deixar_espaco" : "manter";
}

/**
 * Laboratory piece a decision produces, used to pick the lock default.
 * @param decision What will be done.
 * @returns Piece type, or null when no laboratory piece is made.
 */
export function pieceKind(decision: Decision): PieceKind | null {
  if (decision === "lente_nova" || decision === "trocar_lente") { return "lens"; }
  if (decision === "coroa" || decision === "trocar_coroa" || decision === "implante") { return "crown"; }
  return decision === "pilar_ponte" || decision === "pontico" ? "bridge" : null;
}

function lockFor(decision: Decision, defaults: LockDefaults): Pick<CaseTooth, "trava" | "limites"> {
  const kind = pieceKind(decision);
  if (kind === null) { return { trava: null, limites: null }; }
  const d = defaults[kind];
  return { trava: d.trava, limites: d.trava === "parcial" ? { toleranciaMm: d.limites.toleranciaMm, trancados: [...d.limites.trancados] } : null };
}

/**
 * A mouth with 32 natural teeth and nothing planned.
 * @returns Empty working copy.
 */
export function emptyDraft(): CaseDraft {
  const teeth = [...upperRow, ...lowerRow].map((fdi): CaseTooth => ({ fdi, estadoAtual: "natural", decisao: "nao_mexer", trava: null, limites: null, observacao: "" }));
  return { teeth, smileZone: defaultSmileZone, reported: [], estimated: [], examStart: null, cervical: [] };
}

/**
 * Reads one tooth of the working copy.
 * @param draft Working copy.
 * @param fdi FDI number.
 * @returns The tooth, or undefined for a number outside 11 to 48.
 */
export function toothOf(draft: Pick<CaseDraft, "teeth">, fdi: number): CaseTooth | undefined {
  return draft.teeth.find((t): boolean => t.fdi === fdi);
}

function patch(draft: CaseDraft, fdi: number, change: (tooth: CaseTooth) => CaseTooth): CaseDraft {
  return { ...draft, teeth: draft.teeth.map((t): CaseTooth => (t.fdi === fdi ? change(t) : t)) };
}

/**
 * Records what a tooth has today; the decision goes back to the one that leaves it alone.
 * @param draft Working copy.
 * @param fdi FDI number.
 * @param state New current state.
 * @returns Updated copy; the tooth no longer waits for confirmation of the patient's report.
 */
export function setState(draft: CaseDraft, fdi: number, state: ToothState): CaseDraft {
  const next = patch(draft, fdi, (t): CaseTooth => ({ ...t, estadoAtual: state, decisao: restingDecision(state), trava: null, limites: null }));
  return { ...next, reported: draft.reported.filter((t): boolean => t !== fdi), estimated: draft.estimated.filter((t): boolean => t !== fdi), cervical: draft.cervical.filter((c): boolean => c.fdi !== fdi) };
}

/** Teeth the separation of the exam found in each scanned arch; null for an arch the exam does not have. */
export type ExamTeeth = { upper: ReadonlyArray<number> | null; lower: ReadonlyArray<number> | null };

/**
 * Starts the map from the exam, once per exam: a tooth the separation did not find becomes a suggested absence (ESTIMADO) for the dentist to confirm.
 * A found tooth stays natural, and a tooth somebody already described is never overwritten.
 * @param draft Working copy.
 * @param exam Name of the exam scans, so the same exam never suggests twice.
 * @param found Teeth found per scanned arch.
 * @returns Updated copy; unchanged when this map already started from an exam.
 */
export function startFromExam(draft: CaseDraft, exam: string, found: ExamTeeth): CaseDraft {
  if (draft.examStart !== null) { return draft; }
  const missing = archRows.flatMap((row, index): Array<number> => {
    const present = index === 0 ? found.upper : found.lower;
    return present === null ? [] : row.filter((fdi): boolean => !present.includes(fdi));
  });
  const untouched = missing.filter((fdi): boolean => { const t = toothOf(draft, fdi); return t !== undefined && t.estadoAtual === "natural" && t.decisao === "nao_mexer" && !draft.reported.includes(fdi); });
  const next = untouched.reduce((d, fdi): CaseDraft => setState(d, fdi, "ausente"), draft);
  return { ...next, estimated: untouched, examStart: exam };
}

/**
 * The dentist accepts the absences the exam suggested.
 * @param draft Working copy.
 * @returns Copy with no estimated absence waiting.
 */
export function confirmEstimated(draft: CaseDraft): CaseDraft {
  return { ...draft, estimated: [] };
}

/**
 * Chooses what will be done on a tooth. A pair that is not allowed changes nothing.
 * @param draft Working copy.
 * @param fdi FDI number.
 * @param decision What will be done.
 * @param defaults Lock per piece type.
 * @returns Updated copy, or the same copy when the pair is not allowed.
 */
export function setDecision(draft: CaseDraft, fdi: number, decision: Decision, defaults: LockDefaults): CaseDraft {
  const tooth = toothOf(draft, fdi);
  if (tooth === undefined || !isAllowed(tooth.estadoAtual, decision)) { return draft; }
  return patch(draft, fdi, (t): CaseTooth => ({ ...t, decisao: decision, ...lockFor(decision, defaults) }));
}

/**
 * Sets how far the laboratory may change one piece.
 * @param draft Working copy.
 * @param fdi FDI number.
 * @param lock Mode and, for parcial, the limits.
 * @returns Updated copy; teeth without a laboratory piece are left untouched.
 */
export function setLock(draft: CaseDraft, fdi: number, lock: LockDefault): CaseDraft {
  return patch(draft, fdi, (t): CaseTooth => {
    if (pieceKind(t.decisao) === null) { return t; }
    return { ...t, trava: lock.trava, limites: lock.trava === "parcial" ? { toleranciaMm: lock.limites.toleranciaMm, trancados: [...lock.limites.trancados] } : null };
  });
}

/**
 * Applies one lock to every piece of the plan.
 * @param draft Working copy.
 * @param lock Mode and limits.
 * @returns Updated copy.
 */
export function lockAll(draft: CaseDraft, lock: LockDefault): CaseDraft {
  return draft.teeth.reduce((d, t): CaseDraft => setLock(d, t.fdi, lock), draft);
}

/**
 * "Trocar todas as lentes": every tooth that has a lens gets a new one.
 * @param draft Working copy.
 * @param defaults Lock per piece type.
 * @returns Updated copy.
 */
export function replaceAllLenses(draft: CaseDraft, defaults: LockDefaults): CaseDraft {
  return draft.teeth.reduce((d, t): CaseDraft => (t.estadoAtual === "lente" ? setDecision(d, t.fdi, "trocar_lente", defaults) : d), draft);
}

/**
 * "Manter as que tem e completar": lenses stay; untouched natural teeth of the smile zone get a new lens.
 * @param draft Working copy.
 * @param defaults Lock per piece type.
 * @returns Updated copy.
 */
export function keepAndComplete(draft: CaseDraft, defaults: LockDefaults): CaseDraft {
  return draft.teeth.reduce((d, t): CaseDraft => {
    if (t.estadoAtual === "lente") { return setDecision(d, t.fdi, "manter", defaults); }
    // A natural tooth the dentist already decided on (pillar, crown, orthodontics) keeps its decision.
    return t.estadoAtual === "natural" && t.decisao === "nao_mexer" && draft.smileZone.includes(t.fdi) ? setDecision(d, t.fdi, "lente_nova", defaults) : d;
  }, draft);
}

/**
 * The only list of teeth the engine and the paid steps may work on.
 * @param map Working copy or confirmed map.
 * @returns FDI numbers with work to do, in mouth order.
 */
export function teethInPlan(map: { teeth: ReadonlyArray<CaseTooth> } | { dentes: ReadonlyArray<CaseTooth> }): Array<number> {
  const list = "teeth" in map ? map.teeth : map.dentes;
  return list.flatMap((t): Array<number> => (resting.has(t.decisao) ? [] : [t.fdi]));
}

/**
 * Whether a tooth may receive a new lens under a confirmed map.
 * @param map Confirmed map.
 * @param fdi FDI number.
 * @returns True only for lente_nova and trocar_lente.
 */
export function allowsLens(map: Pick<CaseMap, "dentes">, fdi: number): boolean {
  const tooth = map.dentes.find((t): boolean => t.fdi === fdi);
  return tooth !== undefined && pieceKind(tooth.decisao) === "lens";
}

/**
 * Kept lenses: the colour and shape reference for the new ones.
 * @param map Working copy or confirmed map.
 * @returns FDI numbers of lenses that stay.
 */
export function referenceTeeth(map: { teeth: ReadonlyArray<CaseTooth> } | { dentes: ReadonlyArray<CaseTooth> }): Array<number> {
  const list = "teeth" in map ? map.teeth : map.dentes;
  return list.flatMap((t): Array<number> => (t.estadoAtual === "lente" && t.decisao === "manter" ? [t.fdi] : []));
}

const isPontic = (t: CaseTooth): boolean => t.decisao === "pontico";
const isPillar = (t: CaseTooth): boolean => t.decisao === "pilar_ponte";
const isImplantSupport = (t: CaseTooth): boolean => t.decisao === "implante" || (t.estadoAtual === "implante" && t.decisao === "trocar_coroa");
const supports = (t: CaseTooth | undefined): boolean => t !== undefined && (isPillar(t) || isImplantSupport(t));

export type BridgePlan = { bridges: Array<Bridge>; issues: Array<string> };

function rowBridges(row: ReadonlyArray<CaseTooth>): BridgePlan {
  const bridges: Array<Bridge> = [];
  const issues: Array<string> = [];
  const used = new Set<number>();
  let i = 0;
  while (i < row.length) {
    const here = row[i];
    if (here === undefined || !isPontic(here)) { i += 1; continue; }
    // A span runs from the first to the last pontic that are linked by pontics or supports.
    let last = i;
    let scan = i + 1;
    while (scan < row.length) {
      const t = row[scan];
      if (t === undefined || !(isPontic(t) || supports(t))) { break; }
      if (isPontic(t)) { last = scan; }
      scan += 1;
    }
    const before = row[i - 1];
    const after = row[last + 1];
    const span = row.slice(i, last + 1);
    const names = span.flatMap((t): Array<number> => (isPontic(t) ? [t.fdi] : [])).join(", ");
    if (!supports(before) || !supports(after)) {
      const missing = [supports(before) ? null : before, supports(after) ? null : after].flatMap((t): Array<string> => {
        if (t === null) { return []; }
        return [t === undefined ? "não há dente vizinho na arcada" : `marque o ${String(t.fdi)} como pilar ou implante`];
      });
      issues.push(`Pôntico ${names}: ${missing.join(" e ")}.`);
    } else {
      let start = i - 1;
      let end = last + 1;
      while (isPillarAt(row, start - 1)) { start -= 1; }
      while (isPillarAt(row, end + 1)) { end += 1; }
      const members = row.slice(start, end + 1);
      for (const t of members) { used.add(t.fdi); }
      bridges.push({ pilares: members.flatMap((t): Array<number> => (isPontic(t) ? [] : [t.fdi])), ponticos: members.flatMap((t): Array<number> => (isPontic(t) ? [t.fdi] : [])) });
    }
    i = last + 1;
  }
  for (const t of row) {
    if (isPillar(t) && !used.has(t.fdi)) { issues.push(`Pilar ${String(t.fdi)}: falta um pôntico vizinho para formar a ponte.`); }
  }
  return { bridges, issues };
}

function isPillarAt(row: ReadonlyArray<CaseTooth>, index: number): boolean {
  const t = row[index];
  return t !== undefined && isPillar(t);
}

/**
 * Assembles each bridge as one item: pontics between supports (pilar_ponte, a new implant or an implant whose crown is replaced).
 * @param teeth The 32 teeth.
 * @returns Bridges and what is missing for the ones that cannot be built.
 */
export function assembleBridges(teeth: ReadonlyArray<CaseTooth>): BridgePlan {
  const out: BridgePlan = { bridges: [], issues: [] };
  for (const order of archRows) {
    const row = order.flatMap((fdi): Array<CaseTooth> => { const t = teeth.find((x): boolean => x.fdi === fdi); return t === undefined ? [] : [t]; });
    const r = rowBridges(row);
    out.bridges.push(...r.bridges);
    out.issues.push(...r.issues);
  }
  return out;
}

function toothIssues(t: CaseTooth): Array<string> {
  const issues: Array<string> = [];
  const name = `Dente ${String(t.fdi)}`;
  if (!isAllowed(t.estadoAtual, t.decisao)) { issues.push(`${name}: ${t.decisao} não vale para ${t.estadoAtual}.`); }
  const piece = pieceKind(t.decisao) !== null;
  if (piece && t.trava === null) { issues.push(`${name}: escolha a trava do design.`); }
  if (!piece && (t.trava !== null || t.limites !== null)) { issues.push(`${name}: trava em dente sem peça.`); }
  if (t.trava === "parcial" && (t.limites === null || !(t.limites.toleranciaMm > 0) || t.limites.toleranciaMm > 2)) { issues.push(`${name}: informe a tolerância entre 0,01 e 2 mm.`); }
  if (t.trava !== "parcial" && t.trava !== null && t.limites !== null) { issues.push(`${name}: limites só valem para trava parcial.`); }
  return issues;
}

/**
 * Everything that stops the map from being confirmed.
 * @param draft Working copy.
 * @returns Messages for the dentist; empty when the map can be confirmed.
 */
export function draftIssues(draft: CaseDraft): Array<string> {
  const issues = draft.teeth.flatMap((t): Array<string> => toothIssues(t));
  issues.push(...assembleBridges(draft.teeth).issues);
  if (draft.reported.length > 0) { issues.push(`Informado pelo paciente, confirmar: ${draft.reported.join(", ")}.`); }
  if (draft.estimated.length > 0) { issues.push(`Ausência estimada pelo exame, confirmar: ${draft.estimated.join(", ")}.`); }
  return issues;
}

/**
 * Builds the contract the final system records.
 * @param draft Working copy.
 * @param meta Version, date, who confirmed and where the states came from.
 * @returns The pax-mapa-caso/1 object.
 */
export function toCaseMap(draft: CaseDraft, meta: Pick<CaseMap, "versao" | "criadoEm" | "confirmadoPeloDentista" | "origem">): CaseMap {
  const map: CaseMap = { contrato: CASE_MAP_CONTRACT, ...meta, dentes: draft.teeth.map((t): CaseTooth => ({ ...t, limites: t.limites === null ? null : { ...t.limites, trancados: [...t.limites.trancados] } })), pontes: assembleBridges(draft.teeth).bridges };
  if (draft.cervical.length > 0) { map.cervicalConferida = [...draft.cervical]; }
  return map;
}

const fdiSchema = z.number().int().refine((v): boolean => { const q = Math.floor(v / 10); const p = v % 10; return q >= 1 && q <= 4 && p >= 1 && p <= 8; }, "Dente FDI inválido");
const toothSchema = z.object({
  fdi: fdiSchema,
  estadoAtual: z.enum(toothStates),
  decisao: z.enum(decisions),
  trava: z.enum(lockModes).nullable(),
  limites: z.object({ toleranciaMm: z.number(), trancados: z.array(z.enum(lockItems)) }).nullable(),
  observacao: z.string().max(500),
});
const cervicalSchema = z.object({ fdi: fdiSchema, por: z.string().min(1).max(120), em: z.string().refine((v): boolean => !Number.isNaN(Date.parse(v)), "Data inválida"), teste: z.boolean() });
/** Shape of a pax-mapa-caso/1 file; the clinical rules are checked by checkCaseMap. */
export const caseMapSchema = z.object({
  contrato: z.literal(CASE_MAP_CONTRACT),
  versao: z.number().int().positive(),
  criadoEm: z.string().refine((v): boolean => !Number.isNaN(Date.parse(v)), "Data inválida"),
  confirmadoPeloDentista: z.boolean(),
  origem: z.enum(["paciente", "dentista"]),
  dentes: z.array(toothSchema).min(1).max(32),
  pontes: z.array(z.object({ pilares: z.array(fdiSchema), ponticos: z.array(fdiSchema) })),
  cervicalConferida: z.array(cervicalSchema).max(32).optional(),
});
/** Shape of the working copy the browser keeps: the 32 teeth, each once. */
export const caseDraftSchema = z.object({ teeth: z.array(toothSchema).length(32).refine((teeth): boolean => new Set(teeth.map((t): number => t.fdi)).size === 32, "Dente repetido"), smileZone: z.array(fdiSchema).max(32), reported: z.array(fdiSchema).max(32), estimated: z.array(fdiSchema).max(32).default([]), examStart: z.string().max(200).nullable().default(null), cervical: z.array(cervicalSchema).max(32).default([]) });

export type CaseMapCheck = { ok: true; map: CaseMap } | { ok: false; errors: Array<string> };

function bridgeSignature(list: ReadonlyArray<Bridge>): string {
  const sorted = list.map((b): Bridge => ({ pilares: b.pilares.toSorted((a, c): number => a - c), ponticos: b.ponticos.toSorted((a, c): number => a - c) }));
  return JSON.stringify(sorted.toSorted((a, c): number => (a.ponticos[0] ?? 0) - (c.ponticos[0] ?? 0)));
}

/**
 * Checks the rules of a map: allowed pairs, locks and every bridge with its supports.
 * @param map Map in the contract shape.
 * @returns The map, or every reason it was refused.
 */
export function checkCaseMap(map: CaseMap): CaseMapCheck {
  const errors = map.dentes.flatMap((t): Array<string> => toothIssues(t));
  if (new Set(map.dentes.map((t): number => t.fdi)).size !== map.dentes.length) { errors.push("Dente repetido."); }
  const built = assembleBridges(map.dentes);
  errors.push(...built.issues);
  if (bridgeSignature(built.bridges) !== bridgeSignature(map.pontes)) { errors.push("As pontes informadas não correspondem aos pilares e pônticos dos dentes."); }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, map };
}

/**
 * Reads a pax-mapa-caso/1 file: shape first, then the rules.
 * @param text File content.
 * @returns The map, or every reason it was refused.
 */
export function readCaseMap(text: string): CaseMapCheck {
  let parsed: ReturnType<typeof caseMapSchema.safeParse>;
  try { parsed = caseMapSchema.safeParse(JSON.parse(text)); } catch { return { ok: false, errors: ["O arquivo não é um JSON válido."] }; }
  if (!parsed.success) { return { ok: false, errors: parsed.error.issues.map((i): string => `${i.path.join(".")}: ${i.message}`) }; }
  return checkCaseMap(parsed.data);
}

/**
 * Reopens a recorded map as a working copy.
 * @param map Validated map.
 * @param smileZone Smile zone to keep on screen.
 * @returns Working copy with the 32 teeth.
 */
export function fromCaseMap(map: CaseMap, smileZone: ReadonlyArray<number>): CaseDraft {
  const base = emptyDraft();
  return { teeth: base.teeth.map((t): CaseTooth => map.dentes.find((d): boolean => d.fdi === t.fdi) ?? t), smileZone, reported: [], estimated: [], examStart: null, cervical: [...(map.cervicalConferida ?? [])] };
}

export const patientStates = ["lente", "coroa", "implante", "ausente"] as const;
export type PatientState = (typeof patientStates)[number];
export type PatientReport = Array<{ fdi: number; estado: PatientState }>;
const reportSchema = z.array(z.object({ fdi: fdiSchema, estado: z.enum(patientStates) })).max(32);

/**
 * Reads what the patient marked in the evaluation form.
 * @param text Content of the `existingDentalWork` field.
 * @returns The report, or null when it is not valid.
 */
export function parsePatientReport(text: string): PatientReport | null {
  try {
    const parsed = reportSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

/**
 * Pre-fills the map with what the patient reported; each tooth waits for the dentist to confirm.
 * @param draft Working copy.
 * @param report Teeth the patient marked.
 * @returns Updated copy with those teeth listed as "informado pelo paciente, confirmar".
 */
export function applyPatientReport(draft: CaseDraft, report: PatientReport): CaseDraft {
  const next = report.reduce((d, r): CaseDraft => setState(d, r.fdi, r.estado), draft);
  return { ...next, reported: [...new Set(report.map((r): number => r.fdi))] };
}

/**
 * The dentist accepts what the patient reported.
 * @param draft Working copy.
 * @returns Copy with no tooth waiting for confirmation.
 */
export function confirmReported(draft: CaseDraft): CaseDraft {
  return { ...draft, reported: [] };
}

/**
 * Records that the dentist checked one tooth's cervical line.
 * @param draft Working copy.
 * @param check Tooth, who checked, when, and whether it is only a test.
 * @returns Copy with that tooth checked; an earlier check of the same tooth is replaced.
 */
export function confirmCervical(draft: CaseDraft, check: CervicalCheck): CaseDraft {
  return { ...draft, cervical: [...draft.cervical.filter((c): boolean => c.fdi !== check.fdi), check].toSorted((a, b): number => a.fdi - b.fdi) };
}

/**
 * Withdraws the cervical check of one tooth.
 * @param draft Working copy.
 * @param fdi FDI number.
 * @returns Copy without that check.
 */
export function clearCervical(draft: CaseDraft, fdi: number): CaseDraft {
  return { ...draft, cervical: draft.cervical.filter((c): boolean => c.fdi !== fdi) };
}

/**
 * The cervical check a confirmed map carries for one tooth.
 * @param map Confirmed map.
 * @param fdi FDI number.
 * @returns The check, or undefined when the dentist has not checked that tooth.
 */
export function cervicalCheckOf(map: Pick<CaseMap, "cervicalConferida">, fdi: number): CervicalCheck | undefined {
  return map.cervicalConferida?.find((c): boolean => c.fdi === fdi);
}

/**
 * Whether a map carries a cervical check made only to test the screen; such a map is never recorded in the patient's exam.
 * @param map Confirmed map.
 * @returns True when any check is a test.
 */
export function hasTestCheck(map: Pick<CaseMap, "cervicalConferida">): boolean {
  return (map.cervicalConferida ?? []).some((c): boolean => c.teste);
}
