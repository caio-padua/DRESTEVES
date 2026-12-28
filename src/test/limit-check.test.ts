import { describe, expect, it } from "vitest";
import { judgeDeviation, meshDeviation, SAME_PIECE_MM } from "@/lib/limit-check";
import type { SolidMesh } from "@/lib/tooth-reconstruction";

function box(sx: number, dx = 0): SolidMesh {
  const p = [0, 0, 0, sx, 0, 0, sx, 2, 0, 0, 2, 0, 0, 0, 1, sx, 0, 1, sx, 2, 1, 0, 2, 1].map((v, i): number => (i % 3 === 0 ? v + dx : v));
  const index = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
  return { positions: Float32Array.from(p), index: Uint32Array.from(index) };
}

const partial = (toleranciaMm: number): Parameters<typeof judgeDeviation>[1] => ({ trava: "parcial", limites: { toleranciaMm, trancados: [] } });

describe("conferência de limite", () => {
  it("a mesma peça tem desvio zero", () => {
    const d = meshDeviation(box(4), box(4));
    expect(d.maxMm).toBeCloseTo(0, 9);
    expect(d.p95Mm).toBeCloseTo(0, 9);
  });
  it("uma face avançada 0,3 mm mede 0,3 mm de desvio máximo", () => {
    const d = meshDeviation(box(4), box(4.3));
    expect(d.maxMm).toBeCloseTo(0.3, 5);
    expect(d.p95Mm).toBeLessThanOrEqual(d.maxMm);
  });
  it("peça deslocada inteira 0,08 mm mede 0,08 mm", () => {
    expect(meshDeviation(box(4), box(4, 0.08)).maxMm).toBeCloseTo(0.08, 5);
  });
  it("verde dentro da tolerância, vermelho fora", () => {
    const d = meshDeviation(box(4), box(4, 0.08));
    expect(judgeDeviation(d, partial(0.1))).toEqual({ status: "dentro", limitMm: 0.1 });
    expect(judgeDeviation(d, partial(0.05))).toEqual({ status: "fora", limitMm: 0.05 });
  });
  it("trava fechada não admite ajuste; delegada e sem mapa não têm limite", () => {
    const d = meshDeviation(box(4), box(4, 0.08));
    expect(judgeDeviation(d, { trava: "fechado", limites: null })).toEqual({ status: "fora", limitMm: SAME_PIECE_MM });
    expect(judgeDeviation(meshDeviation(box(4), box(4)), { trava: "fechado", limites: null }).status).toBe("dentro");
    expect(judgeDeviation(d, { trava: "delegado", limites: null }).status).toBe("sem_limite");
    expect(judgeDeviation(d, null).status).toBe("sem_limite");
  });
});
