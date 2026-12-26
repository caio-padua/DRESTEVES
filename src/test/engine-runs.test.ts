import { describe, expect, it } from "vitest";
import { crownImplant, engineRuns, FIT_LIMIT_MM, lensMargin, lensSeat, parseRuns, runSummary } from "../lib/engine-runs";
import type { CrownResult, EngineRun, LensResult } from "../lib/engine-runs";

const lens = (p95Mm: number | null, completa: boolean | null): LensResult => ({
  dente: 11,
  perfis: [{ perfil: "Porcelana", espessuraMm: 0.4, fechada: true, volumeMm3: 20 }],
  assentamento: p95Mm === null ? null : { medianaMm: 0.1, p95Mm, maxMm: 1 },
  espessuraMaxMm: 0.44,
  margem: completa === null ? null : { dentro: 1, amostras: 2, piorMm: 0.3, completa },
});
const crown = (implante: CrownResult["implante"]): CrownResult => ({ dente: 11, fechada: true, volumeMm3: 100, fidelidade: null, implante });

describe("registro das vistorias do motor", (): void => {
  it("julga o assentamento da lente pelo limite de 0,25 mm em 95% dos pontos", (): void => {
    expect(FIT_LIMIT_MM).toBe(0.25);
    expect(lensSeat(lens(0.25, true))).toBe("ok");
    expect(lensSeat(lens(0.26, true))).toBe("fora");
  });
  it("não transforma o que não foi medido em aprovado nem em reprovado", (): void => {
    expect(lensSeat(lens(null, null))).toBe("nao-medido");
    expect(lensMargin(lens(0.1, null))).toBe("nao-medido");
    expect(crownImplant(crown(null))).toBe("nao-medido");
  });
  it("só aceita o corte de implante que fecha e remove material", (): void => {
    expect(crownImplant(crown({ fechada: true, volumeAntesMm3: 100, volumeDepoisMm3: 90 }))).toBe("ok");
    expect(crownImplant(crown({ fechada: true, volumeAntesMm3: 100, volumeDepoisMm3: 100 }))).toBe("fora");
    expect(crownImplant(crown({ fechada: false, volumeAntesMm3: 100, volumeDepoisMm3: 90 }))).toBe("fora");
    expect(crownImplant(crown({ erro: "sem cavidade" }))).toBe("fora");
  });
  it("recusa um registro fora do formato", (): void => {
    expect((): Array<EngineRun> => parseRuns([{ versao: "outra" }])).toThrow();
  });
  it("guarda a vistoria de 26/12/2026 com os totais medidos no escaneamento real", (): void => {
    const run = engineRuns.find((item): boolean => item.executadoEm.startsWith("2026-12-26"));
    expect(run).toBeDefined();
    if (run === undefined) {
      return;
    }
    expect(runSummary(run)).toEqual({
      dentes: 32, solidosFechados: 32, arcadasAprovadas: 0,
      lentes: 20, lentesFechadas: 20, lentesAssentadas: 0, lentesNaMargem: 0,
      coroas: 32, coroasFechadas: 32, coroasFieis: 0, coroasComImplante: 32,
    });
  });
});
