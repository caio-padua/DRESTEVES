// Eixos da arcada superior e leitura de rótulos já gravados. No DRESTEVES não existe o corte fixo antigo do Manager, então ele não veio.
import { denteDoRotulo, type Segmentacao } from "./segmentar";
import type { Eixos } from "./vistas";

export const EIXOS_SUPERIOR: Eixos = { frente: [0, -1, 0], gengiva: [0, 0, 1] };

export function segmentacaoDosRotulos(rotulos: Uint8Array): Segmentacao {
  const dente = Uint8Array.from(rotulos, denteDoRotulo), dentes = [...new Set(dente)].filter((d) => d > 0).sort((a, b) => a - b), um = new Float32Array(rotulos.length).fill(1);
  return { rotulo: rotulos, dente, duro: Float32Array.from(dente, (d) => (d ? 1 : 0)), doDente: um, confianca: um, dentes, avisos: [] };
}
