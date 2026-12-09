import { z } from "zod";
import { simulationInput } from "./smile-simulation";

export const gumInput = simulationInput.pick({ photo: true });

export const gumForm = z
  .instanceof(FormData)
  .transform((form) => ({ photo: form.get("photo") }))
  .pipe(gumInput);

export const gumMarkPrompt =
  "Use this exact real patient photo unchanged. Draw a thin, clean, bright red line on the gums marking where a gingivoplasty / gingivectomy cut line would be suggested to correct excess gum display and uneven gingival margins, following natural gingival zeniths. Where gum recession exposes roots, outline that area with a dashed red line instead (gingival graft area). Do not alter teeth, lips, face or lighting. No text, no numbers.";

export const gumCorrectedPrompt =
  "Photorealistic dental preview edited directly on this real patient photo. Keep the exact same person, lips, teeth color and shape, skin, lighting, angle and background. Only change the gums: simulate the healed result of a conservative gingivoplasty, with harmonious, symmetrical gingival margins, natural zeniths and healthy pink scalloped tissue; where roots are exposed, show them covered as after a connective tissue graft. Do not whiten or replace teeth. No text.";

export const gumEstimatePrompt =
  'You are assisting a dentist. From this smile photo, estimate in millimetres (assume a central incisor is about 10.5 mm long for scale) the gum tissue to remove per visible upper tooth for gingivoplasty, and any recession that may need a gingival graft. Reply ONLY JSON: {"teeth":[{"tooth":"FDI number like 11","removeMm":number,"graftMm":number}],"summary":"short Portuguese sentence"}. Use 0 when nothing is needed. Max 8 teeth.';

const estimateSchema = z.object({
  teeth: z
    .array(
      z.object({
        tooth: z.string().max(4),
        removeMm: z.number().min(0).max(10),
        graftMm: z.number().min(0).max(10),
      }),
    )
    .max(8),
  summary: z.string().max(400),
});

export type GumEstimate = z.infer<typeof estimateSchema>;

// Extracts the JSON estimate from model text; returns null when it is not valid.
export function parseGumEstimate(text: string): GumEstimate | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) {
    return null;
  }
  try {
    const parsed = estimateSchema.safeParse(JSON.parse(text.slice(start, end + 1)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
