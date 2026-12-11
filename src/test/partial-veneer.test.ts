import { describe, expect, it } from "vitest";
import { describeTeeth, partialVeneerPrompt } from "@/lib/partial-veneer";
import { mirroredTeeth } from "@/lib/veneer-pricing";

describe("lentes em dentes inteiros", () => {
  it("superior = dentes da arcada superior, nunca metade do dente", () => {
    const d = describeTeeth(mirroredTeeth("superior", 4));
    expect(d).toContain("11 = upper patient's right central incisor");
    expect(d).toContain("22 = upper patient's left lateral incisor");
    expect(d).not.toContain("lower");
  });
  it("inferior usa só a arcada inferior", () => {
    expect(describeTeeth(mirroredTeeth("inferior", 2))).toBe("31 = lower patient's left central incisor; 41 = lower patient's right central incisor");
  });
  it("o pedido proíbe dividir o dente", () => {
    expect(partialVeneerPrompt("BL1", [11, 21])).toContain("Never split a tooth");
  });
});
