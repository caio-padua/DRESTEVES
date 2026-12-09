import { describe, expect, it } from "vitest";
import { smileConditions, toothTurnSeconds } from "@/lib/smile-comparison";
import { toothSection } from "@/lib/tooth-shape";
import { shadeImage } from "@/lib/shade-images";

describe("Comparação ilustrativa de lentes", () => {
  it("oferece amarelamento, pequenas irregularidades e bordas lascadas", () => {
    expect(smileConditions.map((condition) => condition.code)).toEqual(["stained", "alignment", "chipped", "stained-chipped", "gap", "worn"]);
  });
  it("gira mais lentamente que o ciclo anterior de oito segundos", () => {
    expect(toothTurnSeconds).toBeGreaterThan(8);
  });
  it("preserva volume na coroa e na raiz, sem virar uma folha", () => {
    expect(toothSection(0.2).depth).toBe(0.19);
    expect(toothSection(0.7).depth).toBe(0.14);
    expect(toothSection(0.7).right).toBeGreaterThan(toothSection(0.7).left);
  });
  it("mantém seis alterações e as seis cores disponíveis para ambos os sorrisos", () => {
    for (const kind of ["smile-f", "smile-m"]) {
      if (kind !== "smile-f" && kind !== "smile-m") { continue; }
      for (const shade of ["BL1", "BL2", "BL3", "BL4", "A1", "B1"]) {
        expect(shadeImage(kind, `natural-${shade}`)).toContain("/__l5e/assets-v1/");
      }
      for (const condition of smileConditions) {
        expect(shadeImage(kind, `natural-before-${condition.code}`)).toContain("/__l5e/assets-v1/");
      }
    }
  });
});