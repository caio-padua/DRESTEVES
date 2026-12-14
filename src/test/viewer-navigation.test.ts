import { describe, expect, it } from "vitest";
import { archCameraDistance, arrowAngles, draggedAngles, DRAG_DEGREES_PER_PIXEL, MAX_TOOTH_ZOOM, MIN_TOOTH_ZOOM, wheelZoom } from "@/lib/viewer-navigation";

describe("movimento direto do visualizador", () => {
  it("mantém a sensibilidade mínima autorizada de 1,25 grau por pixel", () => {
    expect(DRAG_DEGREES_PER_PIXEL).toBeGreaterThanOrEqual(1.25);
  });
  it("segue todo o arraste nos dois eixos, sem guardar velocidade", () => {
    expect(draggedAngles({ yaw: 10, pitch: 5 }, 40, -20)).toEqual({ yaw: 70, pitch: -25 });
    expect(draggedAngles({ yaw: 30, pitch: -5 }, 0, 0)).toEqual({ yaw: 30, pitch: -5 });
  });

  it("limita a inclinação a noventa graus", () => {
    expect(draggedAngles({ yaw: 0, pitch: 89 }, 0, 40).pitch).toBe(90);
    expect(draggedAngles({ yaw: 0, pitch: -89 }, 0, -40).pitch).toBe(-90);
  });
});

describe("setas do painel selecionado", () => {
  it("gira dez graus para os lados", () => {
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowRight")).toEqual({ yaw: 20, pitch: 5 });
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowLeft")).toEqual({ yaw: 0, pitch: 5 });
  });

  it("muda somente o ângulo vertical para cima e para baixo", () => {
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowUp")).toEqual({ yaw: 10, pitch: -5 });
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowDown")).toEqual({ yaw: 10, pitch: 15 });
  });
});

describe("rodinha do dente", () => {
  it("aproxima ao rolar para cima e afasta ao rolar para baixo", () => {
    expect(wheelZoom(1, -100)).toBeGreaterThan(1);
    expect(wheelZoom(1, 100)).toBeLessThan(1);
  });

  it("normaliza linhas e limita o zoom", () => {
    expect(wheelZoom(1, -10, 1)).toBeCloseTo(wheelZoom(1, -160));
    expect(wheelZoom(1, -100_000)).toBe(MAX_TOOTH_ZOOM);
    expect(wheelZoom(1, 100_000)).toBe(MIN_TOOTH_ZOOM);
  });
});

describe("enquadramento e reset da arcada", () => {
  it("preserva a distância padrão em paisagem", () => {
    expect(archCameraDistance(1024, 560, 26, 34)).toBe(26);
  });
  it("afasta a câmera no painel estreito sem deformar a arcada", () => {
    expect(archCameraDistance(329, 420, 26, 34)).toBeGreaterThan(26);
  });
  it("mantém uma distância finita antes de o painel receber dimensões", () => {
    expect(Number.isFinite(archCameraDistance(0, 0, 26, 34))).toBe(true);
  });
});
