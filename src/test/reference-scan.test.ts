import { describe, expect, it } from "vitest";
import { referenceMarks } from "./support/reference-scan";

const digest = "a".repeat(64);
function example(): string {
  return JSON.stringify({ formato: "pax-separacao/1", titulo: "Referência sintética", origem: "teste matemático", data: "2026-12-27", arcada: "upper", sha256: digest, faces: 3, rotulos: btoa(String.fromCodePoint(0, 11, 21)), linha: [], avisos: [], limites: [] });
}

describe("Referência externa na vistoria", (): void => {
  it("preserva os números e converte gengiva em marca explícita", (): void => {
    expect([...referenceMarks(example(), digest, 3, "upper")]).toEqual([1, 11, 21]);
  });
  it("recusa outro STL, outra arcada ou outra contagem", (): void => {
    expect(() => referenceMarks(example(), "b".repeat(64), 3, "upper")).toThrow();
    expect(() => referenceMarks(example(), digest, 3, "lower")).toThrow();
    expect(() => referenceMarks(example(), digest, 4, "upper")).toThrow();
  });
});
