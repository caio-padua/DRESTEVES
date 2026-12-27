// Portão entre "o computador mediu" e "pode ir para a bancada". Corrige o contrato antigo, que aceitava hash e aprovador vazios.
// O nome do estado é de propósito: aqui nada é liberado para paciente.
import { sha256 } from "../segmentacao-tecidos/revisao";
import type { LenteEncaixada } from "./lente-encaixada";

export type OrigemDoResultado = "chamada_nova" | "reaproveitado_por_hash" | "simulado";
export interface ReciboIa { provedor: string; origem: OrigemDoResultado; entradaSha256: string; saidaSha256: string; /** Chamada que gerou a resposta; obrigatória nas duas origens reais. */ idDaChamada: string | null; em: string }
export interface PedidoDeLiberacao { aprovador: string; papel: "dentista" | "protetico"; em: string; pecaStlSha256: string; perfilAprovado: string; modo: "separacao_revisada" | "legado_aproximado"; recibos: ReciboIa[] }
export interface Liberacao { estado: "liberada_para_prova_de_bancada"; fdi: number; liberacaoId: string; pedido: PedidoDeLiberacao }
const HASH = /^[0-9a-f]{64}$/;
export function motivosParaBarrar(l: LenteEncaixada, p: PedidoDeLiberacao): string[] {
  const m: string[] = []; if (!p.aprovador?.trim()) m.push("Falta o nome de quem aprovou."); if (p.papel !== "dentista" && p.papel !== "protetico") m.push("Quem aprova precisa ser dentista ou protético."); if (Number.isNaN(Date.parse(p.em))) m.push("Data da aprovação inválida.");
  if (p.modo !== "separacao_revisada") m.push("Corte fixo antigo serve só para comparar, nunca para fabricar."); if (!HASH.test(p.pecaStlSha256)) m.push("Hash da peça ausente ou inválido."); else if (!l.peca.stl || sha256(l.peca.stl) !== p.pecaStlSha256) m.push("A aprovação é de outro arquivo.");
  if (!HASH.test(l.peca.vinculo.stlSha256) || !HASH.test(l.peca.vinculo.segmentacaoSha256)) m.push("A peça não está ligada ao escaneamento e à separação."); if (!l.peca.vinculo.revisaoId) m.push("A separação ainda não passou por revisão humana.");
  if (!l.prova) m.push("A prova de encaixe não foi feita."); else { if (l.prova.perfil !== p.perfilAprovado) m.push("O perfil de folga usado não é o aprovado."); if (l.prova.situacao !== "ENCAIXA") for (const [n, x] of [["FOLGA", l.prova.folga], ["ENTRADA", l.prova.entrada], ["BORDA", l.prova.borda], ["BERÇO", l.prova.berco]] as const) if (x.situacao !== "ENCAIXA") m.push(`${n}: ${x.motivo}`); }
  for (const r of p.recibos) { if (r.origem === "simulado") m.push(`${r.provedor}: resposta simulada não libera peça.`); else if (!r.idDaChamada?.trim()) m.push(`${r.provedor}: falta o número da chamada original.`); if (!HASH.test(r.entradaSha256) || !HASH.test(r.saidaSha256)) m.push(`${r.provedor}: recibo sem hash de entrada e saída.`); }
  return m;
}
export function liberarParaBancada(l: LenteEncaixada, p: PedidoDeLiberacao): Liberacao { const m = motivosParaBarrar(l, p); if (m.length) throw new Error(`Peça não liberada. ${m.join(" ")}`); return { estado: "liberada_para_prova_de_bancada", fdi: l.fdi, liberacaoId: sha256(JSON.stringify([l.fdi, p])), pedido: p }; }
