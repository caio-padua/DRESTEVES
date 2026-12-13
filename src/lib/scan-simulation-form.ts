import { z } from "zod";
import { accessSchema } from "@/lib/exam-catalog";
import { simulationMaxBytes, simulationTypes } from "@/lib/smile-simulation";

const color = z.string().regex(/^#[0-9a-f]{6}$/iu);
/** Longest colour or view description the paint request accepts. */
export const SCAN_LABEL_MAX = 80;
const label = z.string().min(1).max(SCAN_LABEL_MAX);

type PaintField = "token" | "photo" | "segmentation" | "gumColor" | "toothColor" | "gumName" | "toothName" | "view" | "missing" | "viewId";

export const scanSimulationForm = z
  .instanceof(FormData)
  .transform((form): Record<PaintField, FormDataEntryValue | null> => ({
    token: form.get("token"),
    photo: form.get("photo"),
    segmentation: form.get("segmentation"),
    gumColor: form.get("gumColor"),
    toothColor: form.get("toothColor"),
    gumName: form.get("gumName") ?? "Rosa claro",
    toothName: form.get("toothName") ?? "BL1",
    view: form.get("view") ?? "frontal",
    missing: form.get("missing") ?? "",
    viewId: form.get("viewId") ?? "",
  }))
  .pipe(accessSchema.extend({
    photo: z.instanceof(File).refine((file): boolean => simulationTypes.includes(file.type)).refine((file): boolean => file.size > 0 && file.size <= simulationMaxBytes),
    segmentation: z.instanceof(File).refine((file): boolean => file.type === "image/png").refine((file): boolean => file.size > 0 && file.size <= simulationMaxBytes),
    gumColor: color,
    toothColor: color,
    gumName: label,
    toothName: label,
    view: label,
    missing: z.string().regex(/^[0-9,]{0,120}$/u),
    viewId: z.string().regex(/^[a-z0-9]{0,12}$/u),
  }));

function safe(v: string): string {
  return v.toLowerCase().normalize("NFD").replaceAll(/[^a-z0-9]+/gu, "-");
}

/**
 * Private storage folder of one painted set, so it opens painted on any device.
 * @param gum - Gum label.
 * @param tooth - Tooth shade label.
 * @param missing - Missing FDI numbers, comma separated.
 * @returns Folder name with only safe characters.
 */
export function paintFolder(gum: string, tooth: string, missing: string): string {
  return `paint/${safe(gum)}_${safe(tooth)}_${missing === "" ? "completa" : safe(missing)}`;
}

export const paintedViewsInput = accessSchema.extend({
  gumName: label,
  toothName: label,
  missing: z.string().regex(/^[0-9,]{0,120}$/u),
  viewIds: z.array(z.string().regex(/^[a-z0-9]{1,12}$/u)).max(10),
});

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
  return `Turn this exact 3D intraoral scan render (${input.view} view) into a high-end, photorealistic clinical dental photograph, like a professional intraoral photo taken with a macro lens and ring flash. The second input image is the mandatory per-tooth segmentation map captured from the same STL and camera: each FDI tooth has one distinct flat colour and gingiva is grey. Treat every coloured region as that tooth's complete crown boundary, including its gingival margin and mesial/distal contacts; colour only inside those boundaries and never merge neighbouring teeth or paint gingiva as tooth. Keep exactly the same camera angle, framing, scale, tooth count, tooth positions and every tooth outline: this is a recolouring of the given geometry, not a new drawing. Do not zoom, crop, recentre or redraw any tooth; never invent, enlarge, reshape or duplicate teeth, and teeth hidden behind others stay hidden. Areas of the scan without teeth (flat cut edges of the scan base, palate, vestibule) become gingiva only, never teeth. Any plain dark area around the scan, including side bands, stays plain background. Gingiva: ${input.gumName} tone (${input.gumColor}), healthy, moist, stippled, following the natural scalloped cervical contour around each tooth with interdental papillae, never a straight stripe. Teeth: Vita shade ${input.toothName} (${input.toothColor}), natural enamel with incisal translucency, subtle surface texture, perikymata, specular highlights, smooth closed surfaces and clean margins with no holes, pits or scan noise. ${missing} Plain dark navy background. Recolour enamel and gingiva only. Do not introduce implants, posts, screws, metallic cylinders or prosthetic hardware. No roots, bone, labels, text or watermarks.`;
}
