// Liga o batismo à separação que já existe: as três IAs dão nome, a malha dá a divisa, a pessoa confere só o que sobrou.
import type { Topologia } from "./topologia";
import type { Eixos } from "./vistas";
import type { Evidencia } from "./evidencia-pintura";
import type { Retalhos } from "./retalhos";
import { juntarVotos, type PedidoBatismo, type RespostaBatismo, type ResultadoBatismo } from "./batismo";
import { segmentarTecidos, type Segmentacao } from "./segmentar";

export function batizar(t: Topologia, r: Retalhos, p: PedidoBatismo, respostas: RespostaBatismo[], eixos: Eixos, op: { /** Pintura das vistas, quando existir: é mais fina que o retalho e passa a decidir a gengiva. */ pintura?: Evidencia; humano?: ArrayLike<number> | undefined } = {}): { batismo: ResultadoBatismo; separacao: Segmentacao } {
  const batismo = juntarVotos(t, r, p, respostas, eixos); if (!batismo.sementes.length) throw new Error(`Nenhum dente teve acordo entre as IAs. ${batismo.avisos.join(" ")}`);
  return { batismo, separacao: segmentarTecidos({ topo: t, sementes: batismo.sementes, nomes: batismo.nomes, pintura: op.pintura ?? batismo.evidencia, humano: op.humano }) };
}
