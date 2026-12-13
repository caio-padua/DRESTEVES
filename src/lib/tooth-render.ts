import { z } from "zod";
import type { PlacedImplant } from "@/lib/implants";

/** Yaw angles (degrees) of the realistic render set: one subdivision every 90°, i.e. every 45°. */
export const RENDER_YAWS: ReadonlyArray<number> = [0, 45, 90, 135, 180, 225, 270, 315];

/** One render of the isolated tooth: 8 around it, then crown top and root tip. */
export type ToothView = { yaw: number; pitch: number; label: string };

const TILT = 80;

/** The 10 views the owner chose: every 45° around, plus crown top and root tip. */
export const TOOTH_VIEWS: ReadonlyArray<ToothView> = [
  ...RENDER_YAWS.map((yaw) => ({ yaw, pitch: 0, label: `${String(yaw)}°` })),
  { yaw: 0, pitch: TILT, label: "Topo da coroa" },
  { yaw: 0, pitch: -TILT, label: "Ponta da raiz" },
];

/** Pearl white of the isolated tooth panel. */
export const PEARL = "#f6f3ee";

/**
 * A rendered image must belong to the current tooth plan, not hide a changed implant or veneer.
 * @param tooth - FDI tooth.
 * @param canal - Canal visibility.
 * @param crownOpen - Open crown visibility.
 * @param implant - Current implant, when present.
 * @param veneer - Current veneer profile, when present.
 * @returns Stable key for exactly this presentation state.
 */
export function toothViewPlanKey(tooth: number, canal: boolean, crownOpen: boolean, implant: PlacedImplant | null = null, veneer: string | null = null): string {
  return JSON.stringify([tooth, canal, crownOpen, implant?.type ?? null, implant?.material ?? null, implant?.crown ?? null, implant?.adjustment ?? null, implant?.channelDiameterMm ?? null, veneer ?? null]);
}

/**
 * Picks the rendered view closest to the current rotation, including top and root tip.
 * @param yaw - Current yaw in degrees.
 * @param pitch - Current tilt in degrees; past 55° the top or tip view wins.
 * @returns Index into TOOTH_VIEWS.
 */
export function nearestToothView(yaw: number, pitch: number): number {
  if (pitch >= 55) { return 8; }
  if (pitch <= -55) { return 9; }
  return nearestView(yaw);
}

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
  pitch: z.number().int().min(-90).max(90),
  canal: z.boolean(),
  image: z.string().startsWith("data:image/png;base64,").max(MAX_VIEW_CHARS),
});

/**
 * Prompt that turns one 3D capture into a realistic render without changing its shape or pose.
 * @param tooth - FDI number.
 * @param canal - Show the root canal in red through translucent tooth.
 * @returns Prompt text.
 */
export function toothRenderPrompt(tooth: number, canal: boolean): string {
  const inside = canal
    ? "The whole tooth is softly translucent like polished glass porcelain, revealing a rounded red pulp chamber and red root canals running down each root to the apex."
    : "Closed, solid and opaque.";
  return `Photorealistic render of the single human tooth in this capture, FDI ${String(tooth)}, as a polished pearl-white porcelain sculpture. Keep the same orientation, camera angle, real cusp layout and proportions. Reconstruct a continuous smooth crown surface from the scanned crown: remove only STL scan holes, torn or jagged edges, floating fragments and other digitisation artifacts. Do not substitute a generic stock crown or change healthy dental anatomy. Crown and root share one continuous pearl-white glossy porcelain with soft nacre sheen. Root: ${rootWording(tooth)}, rounded and smooth, perfectly fused to the crown at the neck with no step, seam or gap, tapering naturally. ${inside} No gingiva. Plain soft dark studio background, gentle shadow. No text, no labels, no instruments.`;
}
