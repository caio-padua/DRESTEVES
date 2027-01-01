// Leitura das âncoras do rosto numa foto de frente: o que é pedido ao modelo e como a resposta vira pontos marcados.
import { z } from "zod";
import { photoPoints } from "./lens-proposal";
import type { PhotoMarks } from "./lens-proposal";

export const anchorPhotoTypes = ["image/jpeg", "image/png", "image/webp"];
export const anchorPhotoMaxBytes = 8 * 1024 * 1024;

export const anchorForm = z
  .instanceof(FormData)
  .transform((form) => ({ token: form.get("token"), photo: form.get("photo") }))
  .pipe(z.object({
    token: z.string().regex(/^[a-f0-9]{64}$/u),
    photo: z.instanceof(File).refine((file): boolean => anchorPhotoTypes.includes(file.type), "Use uma foto JPG, PNG ou WebP.").refine((file): boolean => file.size <= anchorPhotoMaxBytes, "A foto deve ter até 8 MB."),
  }));

export const anchorPrompt = [
  "This is a frontal photo of a person's smile. Locate facial and dental landmarks for a dental midline study.",
  "Return each landmark as x and y fractions of the image (x from 0 at the left edge to 1 at the right edge, y from 0 at the top to 1 at the bottom).",
  "The photo is not mirrored: the PATIENT'S RIGHT side appears on the LEFT of the image.",
  "Landmarks: canto_direito / canto_esquerdo = the two corners of the mouth (patient's right / left); canino_direito / canino_esquerdo = cusp tips of the UPPER canines; canino_inferior_direito / canino_inferior_esquerdo = cusp tips of the LOWER canines;",
  "nariz = base of the nose where the columella meets the lip (subnasale); filtro = middle of the Cupid's bow of the upper lip; queixo_direito / queixo_esquerdo = the two lateral angles of the chin; linha_dental = the contact point between the two upper central incisors at the incisal edge.",
  "Set visible to false for a landmark that is hidden, cropped or that you cannot place with confidence; never guess.",
].join(" ");

const point = { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, visible: { type: "boolean" } }, required: ["x", "y", "visible"], additionalProperties: false } as const;
/** Strict schema of the answer: one entry per landmark. */
export const anchorSchema = { type: "object", properties: Object.fromEntries(photoPoints.map((id): [string, typeof point] => [id, point])), required: [...photoPoints], additionalProperties: false };

const answer = z.record(z.string(), z.object({ x: z.number(), y: z.number(), visible: z.boolean() }));

function readAnswer(text: string): z.infer<typeof answer> | null {
  try {
    const parsed = answer.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Keeps only the landmarks the model could place, inside the photo.
 * @param text - JSON answer.
 * @returns Marked points, or null when the answer is not usable.
 */
export function marksFromAnswer(text: string): PhotoMarks | null {
  const parsed = readAnswer(text);
  if (parsed === null) { return null; }
  const out: PhotoMarks = {};
  for (const id of photoPoints) {
    const p = parsed[id];
    if (p !== undefined && p.visible && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) { out[id] = { x: p.x, y: p.y }; }
  }
  return out;
}
