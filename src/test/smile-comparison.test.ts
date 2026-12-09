import { describe, expect, it } from "vitest";
import { smileConditions, toothTurnSeconds } from "@/lib/smile-comparison";

describe("Comparação ilustrativa de lentes", () => {
  it("oferece amarelamento, pequenas irregularidades e bordas lascadas", () => {
    expect(smileConditions.map((condition) => condition.code)).toEqual(["stained", "alignment", "chipped"]);
  });
  it("gira mais lentamente que o ciclo anterior de oito segundos", () => {
    expect(toothTurnSeconds).toBeGreaterThan(8);
  });
});