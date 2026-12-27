import { z } from "zod";

// Technical input bounds, not clinical recommendations or acceptance tolerances.
export const fitDefaultsSchema = z.object({
  cementMm: z.number().gt(0).max(0.5),
  contactMm: z.number().min(0).max(0.5),
  origin: z.enum(["example", "prescribed"]),
});
export type FitDefaults = z.infer<typeof fitDefaultsSchema>;
export const exampleFitDefaults: Readonly<FitDefaults> = Object.freeze({ cementMm: 0.05, contactMm: 0, origin: "example" });
export const fitDefaultOrigins: Readonly<Record<FitDefaults["origin"], string>> = {
  example: "Valor de exemplo · não é prescrição",
  prescribed: "Padrão informado pelo dentista · não é medida do exame",
};
export type ClinicFitDrafts = ReadonlyMap<string, FitDefaults>;

/** Updates one planning draft without changing other clinics or exam measurements.
 * @param drafts Existing planning drafts.
 * @param reference Non-authorizing clinic reference.
 * @param input Planning parameters.
 * @returns Detached map with the validated draft.
 */
export function updateClinicFitDraft(drafts: ClinicFitDrafts, reference: string, input: FitDefaults): Map<string, FitDefaults> {
  const key = reference.trim();
  if (key.length === 0 || key.length > 120) { throw new Error("Informe uma referência da clínica de até 120 caracteres."); }
  return new Map([...drafts, [key, fitDefaultsSchema.parse(input)]]);
}

/** Returns a detached planning draft, never a patient measurement.
 * @param drafts Existing planning drafts.
 * @param reference Non-authorizing clinic reference.
 * @returns Independent copy of the planning values.
 */
export function clinicFitDraft(drafts: ClinicFitDrafts, reference: string): FitDefaults {
  return { ...(drafts.get(reference.trim()) ?? exampleFitDefaults) };
}