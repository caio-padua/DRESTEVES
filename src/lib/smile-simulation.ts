import { z } from "zod";

export const simulationShades = ["BL1", "BL2", "BL3", "BL4", "A1", "B1"] as const;
export const simulationMaxBytes = 8 * 1024 * 1024;
export const simulationTypes = ["image/jpeg", "image/png", "image/webp"];

export const simulationInput = z.object({
  shade: z.enum(simulationShades),
  photo: z
    .instanceof(File)
    .refine((file) => simulationTypes.includes(file.type), "Use uma foto JPG, PNG ou WebP.")
    .refine((file) => file.size <= simulationMaxBytes, "A foto deve ter até 8 MB."),
});

export function simulationPrompt(shade: string): string {
  return `Photorealistic dental aesthetic preview edited directly on this real patient photo. Keep the exact same person, face, lips, gums, mouth opening, skin, beard, lighting, camera angle, framing and background. Do not replace the mouth, do not paste or render isolated teeth or crowns. Only refine the patient's own visible teeth in place, following their real tooth positions, gum line and smile curve: natural porcelain veneers in Vita shade ${shade} on all visible teeth of both the upper and the lower arch, aligned, even incisal edges, small gaps closed, realistic enamel translucency, texture and reflections matching the photo lighting, proportional to the face. Not over-white unless the shade is BL1 or BL2. No text.`;
}

export const simulationForm = z
  .instanceof(FormData)
  .transform((form) => ({ shade: form.get("shade"), photo: form.get("photo") }))
  .pipe(simulationInput);
