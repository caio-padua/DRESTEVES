import { describe, expect, it } from "vitest";
import { gumSimulationPriceCents } from "@/lib/smile-pricing";

describe("gum simulation pricing", () => {
  it("charges ten times the measured cost of its two image edits", () => {
    expect(gumSimulationPriceCents).toBe(906);
  });
});
