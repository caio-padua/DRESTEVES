// Mapa do caso em uso neste aparelho. Guarda só dentes, decisões e travas; nenhum dado que identifique o paciente.
import { useSyncExternalStore } from "react";
import { z } from "zod";
import { caseDraftSchema, caseMapSchema, checkCaseMap, draftIssues, emptyDraft, parsePatientReport, toCaseMap } from "./case-map";
import type { CaseDraft, CaseMap, CaseMapCheck, PatientReport } from "./case-map";
import { defaultCaseChoice } from "./case-map-quote";
import type { CaseChoice } from "./case-map-quote";

export type CaseMapState = { draft: CaseDraft; choice: CaseChoice; confirmed: CaseMap | null };

const KEY = "pax-mapa-caso";
const REPORT_KEY = "pax-mapa-caso-paciente";
const initial: CaseMapState = { draft: emptyDraft(), choice: defaultCaseChoice, confirmed: null };
let cache: CaseMapState = initial;
let loaded = false;
const listeners = new Set<() => void>();

const storedSchema = z.object({ draft: caseDraftSchema, confirmed: caseMapSchema.nullable(), choice: z.object({ lensMaterial: z.string().min(1), shade: z.string().min(1), crownMaterial: z.string().min(1) }) });

function read(): CaseMapState {
  if (!loaded) {
    loaded = true;
    try {
      const raw = localStorage.getItem(KEY);
      const stored = raw === null ? null : storedSchema.safeParse(JSON.parse(raw));
      if (stored?.success === true) {
        const confirmed = stored.data.confirmed === null ? null : checkCaseMap(stored.data.confirmed);
        cache = { draft: stored.data.draft, confirmed: confirmed?.ok === true ? confirmed.map : null, choice: stored.data.choice };
      }
    } catch { cache = initial; }
  }
  return cache;
}

function write(next: CaseMapState): void {
  cache = next;
  // Private mode: the map stays in memory for this visit.
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { loaded = true; }
  loaded = true;
  notify();
}

function notify(): void {
  for (const l of listeners) { l(); }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return (): void => { listeners.delete(listener); };
}

/**
 * Case map kept on this device.
 * @returns Working copy, material choice and the last confirmed version.
 */
export function useCaseMapState(): CaseMapState {
  return useSyncExternalStore(subscribe, read, (): CaseMapState => initial);
}

/**
 * Last confirmed map, the only one the engine, the lens studio and the delivery obey.
 * @returns Confirmed map, or null while nothing was confirmed.
 */
export function useConfirmedCaseMap(): CaseMap | null {
  return useCaseMapState().confirmed;
}

/**
 * Changes the working copy.
 * @param change Pure change of the copy.
 */
export function updateCaseDraft(change: (draft: CaseDraft) => CaseDraft): void {
  const state = read();
  write({ ...state, draft: change(state.draft) });
}

/**
 * Changes the material and shade used to price the plan.
 * @param choice New choice.
 */
export function setCaseChoice(choice: CaseChoice): void {
  write({ ...read(), choice });
}

/**
 * Confirms the working copy as the next version. Nothing is recorded while something is pending.
 * @param now Confirmation instant.
 * @returns The recorded map, or what is still pending.
 */
export function confirmCaseMap(now: Date): CaseMapCheck {
  const state = read();
  const pending = draftIssues(state.draft);
  if (pending.length > 0) { return { ok: false, errors: pending }; }
  const check = checkCaseMap(toCaseMap(state.draft, { versao: (state.confirmed?.versao ?? 0) + 1, criadoEm: now.toISOString(), confirmadoPeloDentista: true, origem: "dentista" }));
  if (check.ok) { write({ ...state, confirmed: check.map }); }
  return check;
}

/**
 * Opens a recorded map as the confirmed version and as the working copy.
 * @param map Validated map.
 * @param draft Working copy built from it.
 */
export function openCaseMap(map: CaseMap, draft: CaseDraft): void {
  write({ ...read(), draft, confirmed: map });
}

/** Clears the map on this device. */
export function resetCaseMap(): void {
  write(initial);
}

/**
 * Keeps what the patient marked, for this browser tab only.
 * @param report Teeth the patient marked.
 * @returns False when the browser has no storage; the answer still travels in the form field.
 */
export function savePatientReport(report: PatientReport): boolean {
  try { sessionStorage.setItem(REPORT_KEY, JSON.stringify(report)); return true; } catch { return false; }
}

/**
 * Reads what the patient marked in this browser tab.
 * @returns The report, or null when there is none.
 */
export function readPatientReport(): PatientReport | null {
  try {
    const raw = sessionStorage.getItem(REPORT_KEY);
    const report = raw === null ? null : parsePatientReport(raw);
    return report === null || report.length === 0 ? null : report;
  } catch { return null; }
}

/** Forgets the patient's marks once the dentist used or dismissed them.
 * @returns False when the browser has no storage.
 */
export function clearPatientReport(): boolean {
  try { sessionStorage.removeItem(REPORT_KEY); return true; } catch { return false; }
}
