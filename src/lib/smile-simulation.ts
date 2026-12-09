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
  return `Dental aesthetic preview. Keep this exact person, face, lips, skin, beard, lighting, framing and background unchanged. Only modify the visible teeth: show natural-looking porcelain veneers in Vita shade ${shade}, aligned, even edges, closed small gaps, realistic translucency and texture, proportional to the face. Photorealistic, not over-white unless the shade is BL1/BL2. Do not add text.`;
}

export const simulationForm = z
  .instanceof(FormData)
  .transform((form) => ({ shade: form.get("shade"), photo: form.get("photo") }))
  .pipe(simulationInput);
