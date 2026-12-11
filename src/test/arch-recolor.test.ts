import { describe, expect, it } from "vitest";
import { classifyPixel, recolorArch, hexToRgb, BASE_GUM, BASE_TOOTH } from "@/lib/arch-recolor";

describe("arch recolor", () => {
  it("separates gum, tooth and dark background", () => {
    expect(classifyPixel(...BASE_GUM)).toBe("gum");
    expect(classifyPixel(...BASE_TOOTH)).toBe("tooth");
    expect(classifyPixel(20, 30, 60)).toBe("other");
  });
  it("swaps the base tones for the chosen ones and keeps the background", () => {
    const px = new Uint8ClampedArray([...BASE_GUM, 255, ...BASE_TOOTH, 255, 20, 30, 60, 255]);
    recolorArch(px, hexToRgb("#d9828f"), hexToRgb("#ddc9a6"));
    expect(Array.from(px.slice(0, 3))).toEqual([217, 130, 143]);
    expect(Array.from(px.slice(4, 7))).toEqual([221, 201, 166]);
    expect(Array.from(px.slice(8, 11))).toEqual([20, 30, 60]);
  });
});
