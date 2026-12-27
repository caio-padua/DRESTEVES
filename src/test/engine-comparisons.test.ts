import { describe, expect, it } from "vitest";
import { engineComparisons, followsEnamel, hasCementSpace, versionSummary } from "../lib/engine-comparisons";
import type { ComparedLens } from "../lib/engine-comparisons";

const base: ComparedLens = {
  dente: 11,
  construida: true,
  situacao: null,
  internaP50Mm: 0.05,
  internaP95Mm: 0.054,
  internaMaxMm: 0.07,
  linhaForaDoDente: null,
  ganchoMm: null,
  motivo: null,
};

describe("comparação de versões no escaneamento real", (): void => {
  it("lente colada segue o esmalte mas não deixa espaço para o cimento", (): void => {
    const glued: ComparedLens = { ...base, internaP50Mm: 0, internaP95Mm: 0, internaMaxMm: 0 };
    expect(followsEnamel(glued)).toBe(true);
    expect(hasCementSpace(glued)).toBe(false);
  });

  it("lente afastada do esmalte não conta em nenhum critério", (): void => {
    const far: ComparedLens = { ...base, internaP50Mm: 0.3, internaP95Mm: 1.2, internaMaxMm: 2 };
    expect(followsEnamel(far)).toBe(false);
    expect(hasCementSpace(far)).toBe(false);
  });

  it("lente não medida nunca conta como aprovada", (): void => {
    const unmeasured: ComparedLens = { ...base, construida: false, internaP50Mm: null, internaP95Mm: null, internaMaxMm: null };
    expect(followsEnamel(unmeasured)).toBe(false);
    expect(hasCementSpace(unmeasured)).toBe(false);
  });

  it("guarda os totais de 27/12/2026 por versão", (): void => {
    const record = engineComparisons.find((item): boolean => item.executadoEm.startsWith("2026-12-27"));
    expect(record).toBeDefined();
    const totals = Object.fromEntries((record?.versoes ?? []).map((v) => [v.id, versionSummary(v)]));
    expect(totals["Lovable"]).toMatchObject({ lentes: 20, construidas: 20, seguemEsmalte: 0, comEspacoDeCimento: 0, comProva: false });
    expect(totals["R7.1"]).toMatchObject({ lentes: 20, construidas: 16, seguemEsmalte: 16, comEspacoDeCimento: 0 });
    expect(totals["R8"]).toMatchObject({ lentes: 20, construidas: 13, comEspacoDeCimento: 12, encaixam: 12 });
    expect(totals["R9"]).toMatchObject({ lentes: 12, construidas: 11, comEspacoDeCimento: 11, encaixam: 10 });
    expect(record?.naoRecebidas).toEqual(["R10", "R11"]);
  });
});
