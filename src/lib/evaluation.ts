import locations from "@/data/brazil-locations.json";
import { z } from "zod";

export const brazilLocations = locations;

export interface MediaSlot {
  key: string;
  title: string;
  instruction: string;
  kind: "photo" | "video";
  angle: "front" | "smile" | "close" | "right" | "left" | "upper" | "lower" | "video";
}

// Photos accept up to three files per angle; the video stays a single file.
export function mediaLimit(kind: MediaSlot["kind"]): number {
  return kind === "photo" ? 3 : 1;
}

// Stable multipart field name for the nth file (0-based) of a slot.
export function mediaFieldName(slot: Pick<MediaSlot, "key" | "kind">, index: number): string {
  return mediaLimit(slot.kind) === 1 ? slot.key : `${slot.key}_${index + 1}`;
}

export const evaluationMedia: Array<MediaSlot> = [
  {
    key: "photo_face_front",
    title: "Rosto de frente",
    instruction:
      "Olhe para a câmera na altura dos olhos. Rosto inteiro, lábios relaxados, sem sorrir.",
    kind: "photo",
    angle: "front",
  },
  {
    key: "photo_smile_front",
    title: "Sorriso de frente",
    instruction:
      "Na mesma posição, sorria naturalmente mostrando os dentes. Inclua o rosto inteiro.",
    kind: "photo",
    angle: "smile",
  },
  {
    key: "photo_smile_close",
    title: "Sorriso de perto",
    instruction:
      "Aproxime a câmera para enquadrar o sorriso e os dentes, sem cortar os cantos da boca.",
    kind: "photo",
    angle: "close",
  },
  {
    key: "photo_profile_right",
    title: "Perfil direito",
    instruction:
      "Mostre o lado direito do seu rosto, sorrindo. Peça ajuda para manter a câmera na altura da boca.",
    kind: "photo",
    angle: "right",
  },
  {
    key: "photo_profile_left",
    title: "Perfil esquerdo",
    instruction: "Mostre o lado esquerdo do seu rosto, sorrindo. Mantenha a mesma luz e distância.",
    kind: "photo",
    angle: "left",
  },
  {
    key: "photo_teeth_upper",
    title: "Dentes superiores",
    instruction:
      "Opcional: abra a boca e mostre os dentes de cima, apenas se conseguir com conforto. Não use objetos para afastar os lábios.",
    kind: "photo",
    angle: "upper",
  },
  {
    key: "photo_teeth_lower",
    title: "Dentes inferiores",
    instruction:
      "Opcional: abra a boca e mostre os dentes de baixo, apenas se conseguir com conforto. Não force a mandíbula.",
    kind: "photo",
    angle: "lower",
  },
  {
    key: "video_smile",
    title: "Vídeo do sorriso",
    instruction:
      "Grave cerca de 10 a 20 segundos: rosto de frente, sorria e vire lentamente para os dois lados. Depois diga o que gostaria de melhorar.",
    kind: "video",
    angle: "video",
  },
];

export function mediaError(
  file: Pick<File, "type" | "size">,
  kind: MediaSlot["kind"],
): string | null {
  const types =
    kind === "photo"
      ? ["image/jpeg", "image/png", "image/webp"]
      : ["video/mp4", "video/quicktime", "video/webm"];
  if (!types.includes(file.type)) {
    return kind === "photo"
      ? "Escolha uma foto JPG, PNG ou WebP."
      : "Escolha um vídeo MP4, MOV ou WebM.";
  }
  const limit = kind === "photo" ? 15 : 100;
  if (file.size > limit * 1024 * 1024) {
    return `Este arquivo ultrapassa ${limit} MB. Escolha um arquivo menor.`;
  }
  return null;
}

export function citiesForState(code: string): Array<{ id: string; name: string }> {
  return brazilLocations.find((state) => state.code === code)?.cities ?? [];
}

export interface EvaluationData {
  name: string;
  phone: string;
  email: string;
  state: string;
  city_id: string;
  city_name: string;
  contactPeriod: string;
  goal: string;
  message: string;
}

export function evaluationData(form: FormData): EvaluationData {
  const text = z.string().catch("");
  return {
    name: text.parse(form.get("name")),
    phone: text.parse(form.get("phone")),
    email: text.parse(form.get("email")),
    state: text.parse(form.get("state")),
    city_id: text.parse(form.get("city_id")),
    city_name: text.parse(form.get("city_name")),
    contactPeriod: text.parse(form.get("contactPeriod")),
    goal: text.parse(form.get("goal")),
    message: text.parse(form.get("message")),
  };
}
