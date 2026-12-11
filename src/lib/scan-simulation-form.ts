import { z } from "zod";
import { accessSchema } from "@/lib/exam-catalog";
import { simulationMaxBytes, simulationTypes } from "@/lib/smile-simulation";

const color = z.string().regex(/^#[0-9a-f]{6}$/iu);
/** Longest colour or view description the paint request accepts. */
export const SCAN_LABEL_MAX = 80;
const label = z.string().min(1).max(SCAN_LABEL_MAX);

export const scanSimulationForm = z
  .instanceof(FormData)
  .transform((form) => ({
    token: form.get("token"),
    photo: form.get("photo"),
    gumColor: form.get("gumColor"),
    toothColor: form.get("toothColor"),
    gumName: form.get("gumName") ?? "Rosa claro",
    toothName: form.get("toothName") ?? "BL1",
    view: form.get("view") ?? "frontal",
    missing: form.get("missing") ?? "",
  }))
  .pipe(accessSchema.extend({
    photo: z.instanceof(File).refine((file) => simulationTypes.includes(file.type)).refine((file) => file.size > 0 && file.size <= simulationMaxBytes),
    gumColor: color,
    toothColor: color,
    gumName: label,
    toothName: label,
    view: label,
    missing: z.string().regex(/^[0-9,]{0,120}$/u),
  }));

export type PaintInput = { gumColor: string; toothColor: string; gumName: string; toothName: string; view: string; missing: string };

/**
 * Prompt for one clinical view of the patient scan; the STL is never altered.
 * @param input - Colours, their names, the clinical view and missing teeth.
 * @returns Image-edit instructions.
 */
export function scanSimulationPrompt(input: PaintInput): string {
  const missing = input.missing === ""
    ? "Do not remove or add any tooth."
    : `Teeth FDI ${input.missing} are absent in this render: show each gap as a smooth, fully healed edentulous ridge covered by continuous gingiva, with no holes, broken edges or rough scan artifacts. Do not add any other tooth.`;
  return `Turn this exact 3D intraoral scan render (${input.view} view) into a high-end, photorealistic clinical dental photograph, like a professional intraoral photo taken with a macro lens and ring flash. Keep exactly the same camera angle, framing, tooth count, tooth positions and every tooth outline. Gingiva: ${input.gumName} tone (${input.gumColor}), healthy, moist, stippled, following the natural scalloped cervical contour around each tooth with interdental papillae, never a straight stripe. Teeth: Vita shade ${input.toothName} (${input.toothColor}), natural enamel with incisal translucency, subtle surface texture, perikymata, specular highlights, smooth closed surfaces and clean margins with no holes, pits or scan noise. ${missing} Plain dark navy background. No roots, bone, labels, text or watermarks.`;
}
