import { describe, expect, it } from "vitest";
import { simulationInput } from "@/lib/smile-simulation";

describe("smile simulation input", () => {
  it("accepts a small photo and a known shade", () => {
    const photo = new File(["x"], "s.jpg", { type: "image/jpeg" });
    expect(simulationInput.safeParse({ shade: "BL2", photo }).success).toBe(true);
  });
  it("rejects other file types and unknown shades", () => {
    const pdf = new File(["x"], "s.pdf", { type: "application/pdf" });
    expect(simulationInput.safeParse({ shade: "BL2", photo: pdf }).success).toBe(false);
    const photo = new File(["x"], "s.jpg", { type: "image/jpeg" });
    expect(simulationInput.safeParse({ shade: "BL5", photo }).success).toBe(false);
  });
});
