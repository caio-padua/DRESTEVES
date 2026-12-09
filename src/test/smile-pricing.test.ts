import { describe, expect, it } from "vitest";
import {
  simulationAverageCostCredits,
  simulationCreditUsdRate,
  simulationPriceCents,
  simulationPriceMultiplier,
  simulationUsdBrlRate,
} from "@/lib/smile-pricing";

describe("smile simulation pricing", () => {
  it("uses the measured average of the three real image edits", () => {
    expect(simulationAverageCostCredits).toBeCloseTo(0.0795546667, 9);
  });

  it("charges ten times the measured average, converted at the recorded exchange rate", () => {
    const expected = Math.round(
      simulationAverageCostCredits * simulationPriceMultiplier * simulationCreditUsdRate * simulationUsdBrlRate * 100,
    );
    expect(simulationPriceCents).toBe(expected);
    expect(simulationPriceCents).toBe(453);
  });
});
