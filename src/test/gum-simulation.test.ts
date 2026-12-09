import { describe, expect, it } from "vitest";
import { parseGumEstimate } from "@/lib/gum-simulation";

describe("gum estimate parsing", () => {
  it("reads millimetre estimates from model text", () => {
    const text = 'ok {"teeth":[{"tooth":"11","removeMm":1.5,"graftMm":0}],"summary":"Excesso leve."}';
    expect(parseGumEstimate(text)?.teeth[0]?.removeMm).toBe(1.5);
  });
  it("rejects implausible or malformed values", () => {
    expect(parseGumEstimate('{"teeth":[{"tooth":"11","removeMm":40,"graftMm":0}],"summary":"x"}')).toBeNull();
    expect(parseGumEstimate("sem json")).toBeNull();
  });
});
