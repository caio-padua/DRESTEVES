import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { clinicFitDraft, exampleFitDefaults, updateClinicFitDraft } from "./fit-defaults";
import type { ClinicFitDrafts, FitDefaults } from "./fit-defaults";

export type FitPlan = { clinicReference: string | null; settings: FitDefaults };
type Planning = { drafts: ClinicFitDrafts; plan: FitPlan; apply: (reference: string, settings: FitDefaults) => void };
const initialPlan: FitPlan = { clinicReference: null, settings: { ...exampleFitDefaults } };
const PlanningContext = createContext<Planning>({ drafts: new Map(), plan: initialPlan, apply: (): void => { throw new Error("Abra a configuração dentro da área clínica."); } });

/** Keeps transient planning settings shared across navigation, with SSR request-local React state.
 * @param props Provider content.
 * @returns Session planning provider; no clinic authorization or permanent storage.
 */
export function FitPlanningProvider(props: { children: ReactNode }): ReactNode {
  const [drafts, setDrafts] = useState<ClinicFitDrafts>(new Map());
  const [reference, setReference] = useState<string | null>(null);
  const value = useMemo((): Planning => ({
    drafts,
    plan: reference === null ? initialPlan : { clinicReference: reference, settings: clinicFitDraft(drafts, reference) },
    apply: (key, settings): void => { setDrafts((current) => updateClinicFitDraft(current, key, settings)); setReference(key.trim()); },
  }), [drafts, reference]);
  return <PlanningContext value={value}>{props.children}</PlanningContext>;
}

/** Reads the current non-authorizing planning draft.
 * @returns Shared draft state and explicit apply action.
 */
export function useFitPlanning(): Planning { return useContext(PlanningContext); }