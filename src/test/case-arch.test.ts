import { describe, expect, it } from "vitest";
import { frameFill, framePose, viewAxes } from "@/lib/case-arch";
import type { Box } from "@/lib/case-arch";
import { confirmEstimated, draftIssues, emptyDraft, setDecision, setState, startFromExam, toothOf, exampleLockDefaults, applyPatientReport, caseDraftSchema } from "@/lib/case-map";

// Caixa inventada com o tamanho de uma arcada (mm); nenhuma geometria de paciente.
const box: Box = { min: [-32, -40, -6], max: [32, 12, 14] };
const front = [0, -1, 0] as const;

describe("mapa do caso · arcada do exame ocupa o quadro", () => {
  it.each([["frente", 1.6], ["cima", 1.6], ["baixo", 1.6], ["frente", 0.6], ["cima", 0.6]] as const)("vista %s com quadro %s: a arcada ocupa de 90% a 94% do quadro, sem cortar", (view, aspect) => {
    const pose = framePose(box, view, front, 24, aspect);
    const fill = frameFill(box, pose, 24, aspect);
    expect(fill).toBeGreaterThan(0.9);
    expect(fill).toBeLessThanOrEqual(0.9401);
  });
  it("direita do paciente fica à esquerda da tela nas três vistas", () => {
    // Paciente de frente para -y e de pé em +z: a direita dele é -x.
    for (const view of ["frente", "cima", "baixo"] as const) {
      const { toCamera, up } = viewAxes(view, front);
      const screenRight = [up[1] * toCamera[2] - up[2] * toCamera[1], up[2] * toCamera[0] - up[0] * toCamera[2], up[0] * toCamera[1] - up[1] * toCamera[0]];
      expect(screenRight[0]).toBeCloseTo(1, 6);
    }
  });
});

describe("mapa do caso · partida pelo exame", () => {
  const all = { upper: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], lower: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38] };
  it("dente que a separação não encontrou entra como ausência ESTIMADA e bloqueia a confirmação", () => {
    const d = startFromExam(emptyDraft(), "exame-a", { upper: all.upper.filter((t) => t !== 18 && t !== 26), lower: all.lower });
    expect(d.estimated).toEqual([18, 26]);
    expect(toothOf(d, 26)).toMatchObject({ estadoAtual: "ausente", decisao: "deixar_espaco" });
    expect(toothOf(d, 11)).toMatchObject({ estadoAtual: "natural", decisao: "nao_mexer" });
    expect(draftIssues(d)).toContain("Ausência estimada pelo exame, confirmar: 18, 26.");
    expect(draftIssues(confirmEstimated(d))).toEqual([]);
  });
  it("arcada sem arquivo não sugere ausência nenhuma", () => {
    expect(startFromExam(emptyDraft(), "exame-a", { upper: all.upper, lower: null }).estimated).toEqual([]);
  });
  it("sugere uma vez por exame: o dentista que disse 'natural' não é contrariado ao reabrir", () => {
    const first = startFromExam(emptyDraft(), "exame-a", { upper: all.upper.filter((t) => t !== 26), lower: all.lower });
    const corrected = setState(first, 26, "natural");
    expect(corrected.estimated).toEqual([]);
    expect(startFromExam(corrected, "exame-a", { upper: all.upper.filter((t) => t !== 26), lower: all.lower })).toBe(corrected);
  });
  it("não sobrescreve dente já descrito pelo dentista ou pelo paciente", () => {
    const base = applyPatientReport(setDecision(emptyDraft(), 26, "coroa", exampleLockDefaults), [{ fdi: 36, estado: "implante" }]);
    const d = startFromExam(base, "exame-a", { upper: all.upper.filter((t) => t !== 26), lower: all.lower.filter((t) => t !== 36) });
    expect(d.estimated).toEqual([]);
    expect(toothOf(d, 26)?.decisao).toBe("coroa");
    expect(toothOf(d, 36)?.estadoAtual).toBe("implante");
  });
  it("mapa guardado antes desta regra continua abrindo", () => {
    const { estimated: _e, examStart: _x, ...old } = emptyDraft();
    expect(caseDraftSchema.parse(old)).toMatchObject({ estimated: [], examStart: null });
  });
});
