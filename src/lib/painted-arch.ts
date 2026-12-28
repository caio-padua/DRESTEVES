// Conjunto pintado por IA já salvo no exame: qual é, de que cores, e as vistas com as câmeras.
import { gumSwatches, toothSwatches } from "./scan-simulation";
import { projectedPaintFolder } from "./scan-simulation-form";
import type { PaintSet } from "./painted-tissue";
import type { ViewCamera } from "./tissue-projection";

export type SavedPaintView = { id: string; image: string; camera: ViewCamera };
export type SavedPaint = { set: PaintSet; views: Array<SavedPaintView> };
/** What the exam holds: the saved set (null when it was never painted), the balance and the price of painting. */
export type PaintStatus = { paint: SavedPaint | null; balance: number; perExam: number };

export const NOT_PAINTED = "Este exame ainda não foi colorido por IA.";

/**
 * Reads the colours of a painted set back from its storage folder name.
 * @param folder Folder under paint3d, such as cam-rosa-claro_bl2_completa.
 * @returns The set, or null when the name belongs to no known colour pair.
 */
export function paintSetOf(folder: string): PaintSet | null {
  for (const gum of gumSwatches) {
    for (const tooth of toothSwatches) {
      const prefix = projectedPaintFolder(gum.label, tooth.label, "0").slice("paint3d/".length, -1);
      if (!folder.startsWith(prefix)) { continue; }
      const rest = folder.slice(prefix.length);
      if (rest !== "completa" && !/^\d{2}(-\d{2})*$/u.test(rest)) { continue; }
      return { gum: gum.label, tooth: tooth.label, gumColor: gum.color, toothColor: tooth.color, missing: rest === "completa" ? "" : rest.replaceAll("-", ",") };
    }
  }
  return null;
}
