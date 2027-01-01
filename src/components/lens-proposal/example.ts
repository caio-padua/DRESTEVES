import type { ToothMeasure } from "@/lib/lens-proposal";

// Medidas de exemplo, só para a tela sem exame aberto: dentes curtos, um diastema, um lateral recuado e um pré-molar em toco.
const upper: ReadonlyArray<ToothMeasure> = [
  { fdi: 15, width: 6.6, gapMesial: 0, incisal: 7.4, gingival: 0.2, facial: 0 },
  { fdi: 14, width: 7, gapMesial: 0, incisal: 7.8, gingival: 0.1, facial: 0.1 },
  { fdi: 13, width: 7.6, gapMesial: 0, incisal: 9, gingival: -0.4, facial: 0.3 },
  { fdi: 12, width: 6.4, gapMesial: 0.2, incisal: 7.9, gingival: 0.6, facial: -0.7 },
  { fdi: 11, width: 8.4, gapMesial: 0.5, incisal: 8.8, gingival: 0.3, facial: 0.2 },
  { fdi: 21, width: 8.6, gapMesial: 0.5, incisal: 8.3, gingival: -0.5, facial: -0.3 },
  { fdi: 22, width: 6.7, gapMesial: 0, incisal: 8.1, gingival: 0.5, facial: 0.1 },
  { fdi: 23, width: 7.5, gapMesial: 0, incisal: 8.7, gingival: 0, facial: 0.4 },
  { fdi: 24, width: 7.1, gapMesial: 0, incisal: 7.7, gingival: 0.2, facial: 0 },
  { fdi: 25, width: 6.5, gapMesial: 0, incisal: 3.1, gingival: 0.1, facial: -0.2 },
];

/** Example measures of one arch, shown only without an open exam.
 * @param jaw - Arch asked for.
 * @returns Example crowns with the numbers of that arch.
 */
export function exampleMeasures(jaw: "upper" | "lower"): Array<ToothMeasure> {
  return upper.map((t): ToothMeasure => ({ fdi: jaw === "upper" ? t.fdi : t.fdi + 20, width: jaw === "upper" ? t.width : t.width * 0.82, gapMesial: t.gapMesial, incisal: t.incisal, gingival: t.gingival, facial: t.facial }));
}
