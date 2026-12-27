// Travas da Etapa 1: nenhuma medida de lente é aceita com cruzamento, e nenhuma marcação vale para outro STL.
import { createHash } from "node:crypto";
import { cruzamentosDaMalha, type Camada, type ResultadoCruzamentos } from "./autointersecao-exata";

/** Chamar em conferirLente ANTES de medir. Reprovou, não há espessura: o resultado traz medidaPermitida = false e o motivo. */
export function travaAutointersecao(pos: ArrayLike<number>, idx: ArrayLike<number>, camadaDaFace?: (f: number) => Camada): { medidaPermitida: boolean; motivo: string | null; cruzamentos: ResultadoCruzamentos } {
  const c = cruzamentosDaMalha(pos, idx, camadaDaFace), x = c.exemplos[0];
  const motivo = c.total > 0 ? `Lente reprovada: ${c.total} cruzamento(s) entre faces, ${c.internoExterno} entre as camadas interna e externa (ex.: faces ${x!.faceA} e ${x!.faceB}). Nenhuma espessura foi medida.` : c.degeneradas > 0 ? `Lente reprovada: ${c.degeneradas} face(s) sem área. Nenhuma espessura foi medida.` : null;
  return { medidaPermitida: motivo === null, motivo, cruzamentos: c };
}
/** Coordenadas exatamente como estão no arquivo, em mm: sem giro, centralização nem espelhamento. */
export const REFERENCIAL_STL = "stl_original_mm";
export interface VinculoMarcacao { stlSha256: string; referencial: string }
/** Chamar no começo de separarDentes, com os BYTES do STL que vai ser recortado. */
export function exigirMarcacaoDoStl<T extends object>(marcacao: (T & Partial<VinculoMarcacao>) | null | undefined, stl: Uint8Array): T & VinculoMarcacao {
  if (!marcacao) throw new Error("Marcação dos dentes ausente: marque os cortes neste STL antes de separar.");
  const sha = createHash("sha256").update(stl).digest("hex");
  if (typeof marcacao.stlSha256 !== "string" || marcacao.stlSha256.toLowerCase() !== sha) throw new Error("A marcação dos dentes foi feita em outro STL: marque de novo neste arquivo.");
  if (marcacao.referencial !== REFERENCIAL_STL) throw new Error("A marcação dos dentes está em outro sistema de coordenadas.");
  return marcacao as T & VinculoMarcacao;
}
