import { describe, expect, it } from "vitest";
import { arrowAngles, draggedAngles, MAX_TOOTH_ZOOM, MIN_TOOTH_ZOOM, wheelZoom } from "@/lib/viewer-navigation";

describe("movimento direto do visualizador", () => {
  it("segue todo o arraste nos dois eixos, sem guardar velocidade", () => {
    expect(draggedAngles({ yaw: 10, pitch: 5 }, 40, -20)).toEqual({ yaw: 30, pitch: -5 });
    expect(draggedAngles({ yaw: 30, pitch: -5 }, 0, 0)).toEqual({ yaw: 30, pitch: -5 });
  });

  it("limita a inclinação a noventa graus", () => {
    expect(draggedAngles({ yaw: 0, pitch: 89 }, 0, 40).pitch).toBe(90);
    expect(draggedAngles({ yaw: 0, pitch: -89 }, 0, -40).pitch).toBe(-90);
  });
});

describe("setas do painel selecionado", () => {
  it("gira quinze graus para os lados", () => {
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowRight")).toEqual({ yaw: 25, pitch: 5 });
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowLeft")).toEqual({ yaw: -5, pitch: 5 });
  });

  it("muda somente o ângulo vertical para cima e para baixo", () => {
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowUp")).toEqual({ yaw: 10, pitch: -10 });
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowDown")).toEqual({ yaw: 10, pitch: 20 });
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
