import { z } from "zod";
import { simulationMaxBytes, simulationShades, simulationTypes } from "./smile-simulation";

const toothNames = ["tooth", "central incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar", "second molar", "third molar"];

/**
 * Human description of FDI teeth for the image model.
 * @param teeth FDI ids.
 * @returns One line per tooth.
 */
export function describeTeeth(teeth: ReadonlyArray<number>): string {
  return teeth.map((t) => {
    const q = Math.floor(t / 10);
    const arch = q <= 2 ? "upper" : "lower";
    const side = q === 1 || q === 4 ? "patient's right" : "patient's left";
    return `${String(t)} = ${arch} ${side} ${toothNames.at(t % 10) ?? "tooth"}`;
  }).join("; ");
}

/**
 * Prompt for veneers on whole selected teeth only.
 * @param shade Vita shade.
 * @param teeth FDI ids.
 * @returns Prompt text.
 */
export function partialVeneerPrompt(shade: string, teeth: ReadonlyArray<number>): string {
  return `Photorealistic dental veneer preview edited on this exact photo. Apply natural porcelain veneers in Vita shade ${shade} ONLY to these whole teeth (FDI numbering, counted from the midline outwards): ${describeTeeth(teeth)}. Each selected tooth is covered entirely, from the gum line to the incisal edge, with even edges and realistic enamel translucency. Every other tooth must stay exactly as it is now, with its current color, stains and shape, untouched. Never split a tooth, never whiten part of a tooth, never change the non-selected arch. Keep the same lips, gums, skin, lighting, framing and background. No text.`;
}

export const partialVeneerForm = z
  .instanceof(FormData)
  .transform((form) => ({ shade: form.get("shade"), teeth: z.string().catch("").parse(form.get("teeth")).split(",").map(Number), photo: form.get("photo"), mode: form.get("mode") === "simples" ? "simples" : "adicionais" }))
  .pipe(z.object({
    shade: z.enum(simulationShades),
    teeth: z.array(z.number().int().min(11).max(48)).min(1).max(28),
    mode: z.enum(["simples", "adicionais"]),
    photo: z.instanceof(File).refine((f) => simulationTypes.includes(f.type)).refine((f) => f.size <= simulationMaxBytes),
  }));
