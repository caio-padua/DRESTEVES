import { z } from "zod";
import { accessSchema } from "@/lib/exam-catalog";
import { simulationMaxBytes, simulationTypes } from "@/lib/smile-simulation";

const color = z.string().regex(/^#[0-9a-f]{6}$/iu);

export const scanSimulationForm = z
  .instanceof(FormData)
  .transform((form) => ({
    token: form.get("token"),
    photo: form.get("photo"),
    gumColor: form.get("gumColor"),
    toothColor: form.get("toothColor"),
  }))
  .pipe(accessSchema.extend({
    photo: z.instanceof(File).refine((file) => simulationTypes.includes(file.type)).refine((file) => file.size > 0 && file.size <= simulationMaxBytes),
    gumColor: color,
    toothColor: color,
  }));

/**
 * Prompt for the optional paid presentation image; it does not alter STL geometry.
 * @param gumColor - Gingiva color.
 * @param toothColor - Crown color.
 * @returns Image-edit instructions.
 */
export function scanSimulationPrompt(gumColor: string, toothColor: string): string {
  return `Edit this exact 3D intraoral scan render into a photorealistic dental presentation. Preserve the original mesh silhouette, every tooth shape, camera angle, framing, dark background and lighting. Identify the visible gingiva by its anatomical scalloped cervical contour around each whole tooth, never by a straight horizontal stripe. Paint only gingival tissue as healthy light pink gingiva (${gumColor}) with natural moist texture; paint only dental crowns as natural enamel (${toothColor}) with realistic translucency, smooth surfaces and no holes or rough edges. Keep interdental papillae and natural tooth texture. Do not move teeth, add teeth, remove teeth, add roots, add bone or invent internal anatomy. No labels or text.`;
}
