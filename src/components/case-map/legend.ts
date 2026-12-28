import type { CaseTooth, Decision, LockItem, LockMode, ToothState } from "@/lib/case-map";
import { pieceKind } from "@/lib/case-map";

export const stateLabels: Record<ToothState, string> = { natural: "Natural", lente: "Lente", coroa: "Coroa", restauracao: "Restauração", implante: "Implante", ausente: "Ausente" };
export const decisionLabels: Record<Decision, string> = {
  nao_mexer: "Não mexer", manter: "Manter", lente_nova: "Lente nova", trocar_lente: "Trocar lente", coroa: "Coroa", trocar_coroa: "Trocar coroa",
  pilar_ponte: "Pilar de ponte", ortodontia: "Ortodontia", implante: "Implante", pontico: "Pôntico", deixar_espaco: "Deixar espaço",
};
export const lockLabels: Record<LockMode, string> = { fechado: "Fechado", parcial: "Parcial", delegado: "Delegado" };
export const lockHints: Record<LockMode, string> = { fechado: "Laboratório só fabrica", parcial: "Ajuste com limite", delegado: "Protético desenha · dentista aprova" };
export const lockItemLabels: Record<LockItem, string> = { margem: "Margem", comprimento: "Comprimento", face_vestibular: "Face vestibular", contato: "Contato", oclusal: "Oclusal", cor: "Cor" };

/** Colours of the plan on the arch and on the tooth pad; the 3D materials need plain colour values. */
export const planColors = { lens: "#e8c36a", crown: "#5aa0e6", bridge: "#b085e8", implant: "#3fb7a5", ortho: "#f0974a", rest: "#8b93a1" } as const;
export const planLegend: ReadonlyArray<[string, string]> = [["Lente", planColors.lens], ["Coroa", planColors.crown], ["Ponte", planColors.bridge], ["Implante", planColors.implant], ["Ortodontia", planColors.ortho], ["Fora do plano", planColors.rest]];

/**
 * Colour of a tooth on the map.
 * @param tooth Tooth of the working copy.
 * @returns Colour of its decision.
 */
export function toothColor(tooth: CaseTooth): string {
  if (tooth.decisao === "implante") { return planColors.implant; }
  if (tooth.decisao === "ortodontia") { return planColors.ortho; }
  const kind = pieceKind(tooth.decisao);
  return kind === null ? planColors.rest : planColors[kind];
}
