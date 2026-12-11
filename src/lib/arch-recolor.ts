/** RGB triple, 0–255. */
export type Rgb = readonly [number, number, number];

/** Base gum tone the AI is asked to paint; recolouring is relative to it. */
export const BASE_GUM: Rgb = [243, 184, 196];
/** Base tooth tone the AI is asked to paint. */
export const BASE_TOOTH: Rgb = [247, 244, 236];

/**
 * Parses #rrggbb.
 * @param hex - Colour string.
 * @returns RGB triple.
 */
export function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Classifies one pixel of an AI-painted arch.
 * @param r - Red.
 * @param g - Green.
 * @param b - Blue.
 * @returns "gum", "tooth" or "other" (background, shadows).
 */
export function classifyPixel(r: number, g: number, b: number): "gum" | "tooth" | "other" {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 70) { return "other"; }
  if (r - g > 28 && r >= b && max - min > 30) { return "gum"; }
  if (max > 120 && max - min < 48 && r >= b - 6) { return "tooth"; }
  return "other";
}

/**
 * Recolours gum and teeth in place, keeping the AI's shading (ratio to the base tone).
 * @param data - RGBA pixels.
 * @param gum - Target gum colour.
 * @param tooth - Target tooth colour.
 */
export function recolorArch(data: Uint8ClampedArray, gum: Rgb, tooth: Rgb): void {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const kind = classifyPixel(r, g, b);
    if (kind === "other") { continue; }
    const base = kind === "gum" ? BASE_GUM : BASE_TOOTH;
    const target = kind === "gum" ? gum : tooth;
    const shade = (r + g + b) / (base[0] + base[1] + base[2]);
    data[i] = Math.min(255, target[0] * shade);
    data[i + 1] = Math.min(255, target[1] * shade);
    data[i + 2] = Math.min(255, target[2] * shade);
  }
}
