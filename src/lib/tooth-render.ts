import { z } from "zod";

/** Yaw angles (degrees) of the realistic render set: one subdivision every 90°, i.e. every 45°. */
export const RENDER_YAWS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

/**
 * Picks the rendered view closest to the current rotation.
 * @param yaw - Current yaw in degrees, any range.
 * @returns Index into RENDER_YAWS.
 */
export function nearestView(yaw: number): number {
  const a = ((yaw % 360) + 360) % 360;
  let best = 0;
  let gap = Number.POSITIVE_INFINITY;
  RENDER_YAWS.forEach((v, i) => {
    const d = Math.min(Math.abs(a - v), 360 - Math.abs(a - v));
    if (d < gap) { gap = d; best = i; }
  });
  return best;
}

/**
 * Typical root anatomy wording per FDI tooth, used to guide the render.
 * @param tooth - FDI number.
 * @returns Short root description.
 */
export function rootWording(tooth: number): string {
  const q = Math.floor(tooth / 10);
  const n = tooth % 10;
  const upper = q === 1 || q === 2;
  if (n >= 6) { return upper ? "three clearly separated divergent roots (mesiobuccal, distobuccal, palatal) splitting just below the neck like a tripod" : "two clearly separated roots, mesial and distal, with an open furcation just below the neck"; }
  if (n === 4 && upper) { return "two roots, buccal and palatal, separating in the apical half"; }
  return "one single conical root tapering to a rounded apex";
}

export const MAX_VIEW_CHARS = 4_000_000;

export const toothViewInput = z.object({
  token: z.string().min(16).max(400),
  tooth: z.number().int().min(11).max(48),
  yaw: z.number().int().min(0).max(359),
  shade: z.string().max(8),
  image: z.string().startsWith("data:image/png;base64,").max(MAX_VIEW_CHARS),
});

/**
 * Prompt that turns one 3D capture into a realistic render without changing its shape or pose.
 * @param tooth - FDI number.
 * @param shade - Tooth shade label.
 * @returns Prompt text.
 */
export function toothRenderPrompt(tooth: number, shade: string): string {
  return `Photorealistic dental laboratory render of this exact single human tooth, FDI ${tooth}, crown on top. Keep the exact same silhouette, crown shape, cusps, size, orientation and camera angle as the input; only change materials and lighting. Crown: natural enamel in Vita shade ${shade}, subtle translucency at the edges, fine surface texture, soft specular highlights. Root: ${rootWording(tooth)}, matte cementum, warm ivory, perfectly fused to the crown at the neck with no step or gap. A solid, filled, light pink gingiva collar around the neck, semi-translucent so the root is visible inside it. Plain soft dark studio background, gentle shadow. No text, no labels, no instruments.`;
}
