import { describe, expect, it } from "vitest";
import { clinicFitDraft, exampleFitDefaults, fitDefaultsSchema, updateClinicFitDraft } from "../lib/fit-defaults";

describe("padrões de folga e contato", (): void => {
  it("identifica os valores iniciais como exemplos e não medidas clínicas", (): void => {
    expect(clinicFitDraft(new Map(), "Clínica A")).toEqual({ cementMm: 0.05, contactMm: 0, origin: "example" });
  });
  it("preserva padrões independentes por referência de clínica", (): void => {
    const a = updateClinicFitDraft(new Map(), "Clínica A", { cementMm: 0.06, contactMm: 0.02, origin: "prescribed" });
    const b = updateClinicFitDraft(a, "Clínica B", { cementMm: 0.08, contactMm: 0, origin: "example" });
    expect(clinicFitDraft(b, "Clínica A")).toEqual({ cementMm: 0.06, contactMm: 0.02, origin: "prescribed" });
    expect(clinicFitDraft(b, "Clínica B").cementMm).toBe(0.08);
    expect(a.has("Clínica B")).toBe(false);
  });
  it("não converte uma prescrição em medida e não aceita uma origem medida", (): void => {
    expect(fitDefaultsSchema.safeParse({ ...exampleFitDefaults, origin: "measured" }).success).toBe(false);
  });
  it("recusa entradas inválidas em vez de corrigir silenciosamente", (): void => {
    for (const cementMm of [0, -0.01, 0.501, Number.NaN, Infinity]) {
      expect(fitDefaultsSchema.safeParse({ ...exampleFitDefaults, cementMm }).success).toBe(false);
    }
    for (const contactMm of [-0.01, 0.501, Number.NaN, Infinity]) {
      expect(fitDefaultsSchema.safeParse({ ...exampleFitDefaults, contactMm }).success).toBe(false);
    }
    expect(() => updateClinicFitDraft(new Map(), " ", exampleFitDefaults)).toThrow();
  });
  it("a edição da cópia não modifica o padrão de outra leitura", (): void => {
    const drafts = updateClinicFitDraft(new Map(), " A ", exampleFitDefaults);
    const copy = clinicFitDraft(drafts, "A"); copy.cementMm = 0.2;
    expect(clinicFitDraft(drafts, "A").cementMm).toBe(0.05);
  });
});