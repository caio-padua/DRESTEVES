import { z } from "zod";
import { simulationInput } from "./smile-simulation";

export const gumInput = simulationInput.pick({ photo: true });

export const gumForm = z
  .instanceof(FormData)
  .transform((form) => ({ photo: form.get("photo") }))
  .pipe(gumInput);

export const gumMarkPrompt =
  "Use this exact real patient photo unchanged. Analyze BOTH the upper and the lower arch. Draw a thin, clean, bright red line on the gums of every arch that needs it (upper and/or lower) marking an assertive gingivoplasty / gingivectomy cut line placed generously higher than the current margin (it may pass slightly over the root area) to correct excess gum display and uneven gingival margins, following natural gingival zeniths. Where gum recession exposes roots, outline that area with a dashed red line instead (gingival graft area). Do not alter teeth, lips, face or lighting. No text, no numbers.";

export const gumCorrectedPrompt =
  "Photorealistic dental preview edited directly on this real patient photo. Keep the exact same person, lips, teeth color and shape, skin, lighting, angle and background. Only change the gums, on BOTH the upper and the lower arch wherever the lower gum is visible and needs it: simulate the healed result of a assertive gingivoplasty / gingivectomy, raising the gingival margins generously so the teeth look clearly longer, even exposing a little of the cervical root area, ready for porcelain veneers to cover it next, with harmonious, symmetrical gingival margins, natural zeniths and healthy pink scalloped tissue. Do not whiten or replace teeth. No text.";

export function gumVeneerPrompt(shade: string): string {
  return `Photorealistic dental preview edited directly on this photo, which already shows the gums after gingivoplasty. Keep the exact same person, lips, new gum line, skin, lighting, angle and background. Place natural porcelain veneers in Vita shade ${shade} on ALL visible teeth of BOTH arches, upper and lower, each extending up to its new gum line and covering any exposed cervical root area, aligned, even incisal edges, realistic translucency. No text.`;
}

export const gumVeneerForm = z
  .instanceof(FormData)
  .transform((form) => ({ shade: form.get("shade"), photo: form.get("photo") }))
  .pipe(simulationInput);
