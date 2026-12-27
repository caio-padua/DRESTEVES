// Uma chamada de IA do começo ao fim: reserva, envio, conferência do contrato, uma correção e recibo.
// Não conhece provedor nenhum. O transporte real (gateway) ou o simulado entra por fora.
import { createHash } from "node:crypto";

export type Papel = "batismo" | "pintura" | "projeto" | "auditoria";
export type Origem = "chamada_nova" | "reaproveitado_por_hash" | "simulado";
export interface Imagem { id: string; mime: string; bytes: Uint8Array }

export interface Tarefa<S> {
  papel: Papel;
  provedor: string;
  modelo: string;
  instrucao: string;
  /** Só dados do caso. Nome, CPF ou outro dado que identifique a pessoa nunca entra. */
  entrada: unknown;
  imagens: Imagem[];
  /** Maior custo possível de UMA tentativa. Sem preço conhecido, usar null: a chamada fica bloqueada. */
  piorCustoUsd: number | null;
  prazoMs: number;
  /** Lança erro com o motivo quando a resposta foge do contrato. */
  conferir: (resposta: unknown) => S;
}

export interface PedidoAoProvedor { modelo: string; instrucao: string; entrada: string; imagens: Imagem[]; sinal: AbortSignal }
export interface RespostaDoProvedor { conteudo: unknown; idDaChamada: string; custoUsd: number }
export interface Transporte { simulado: boolean; chamar: (p: PedidoAoProvedor) => Promise<RespostaDoProvedor> }

/** O provedor respondeu que não processou: não houve cobrança e a reserva volta. */
export class FalhaSemCobranca extends Error {}

/** `reservar` precisa ser uma operação única no banco: duas abas não podem gastar o mesmo saldo. */
export interface Caixa {
  reservar: (usd: number) => Promise<boolean>;
  liquidar: (reservadoUsd: number, pagoUsd: number) => Promise<void>;
}
export interface Guardado { saida: unknown; recibo: Recibo }
export interface Memoria {
  ler: (chave: string) => Promise<Guardado | null>;
  gravar: (chave: string, valor: Guardado) => Promise<void>;
  /** Marca a chave como em uso. Devolve false quando já existe tentativa viva ou incerta. */
  ocupar: (chave: string) => Promise<boolean>;
  desocupar: (chave: string) => Promise<void>;
}
export interface Dependencias { transportes: Readonly<Record<string, Transporte>>; caixa: Caixa; memoria: Memoria; agora?: () => Date }

export interface Recibo {
  papel: Papel;
  provedor: string;
  modelo: string;
  origem: Origem;
  entradaSha256: string;
  saidaSha256: string | null;
  idDaChamada: string | null;
  tentativas: number;
  custoUsd: number;
  em: string;
}
export type Resultado<S> =
  | { estado: "concluida"; saida: S; recibo: Recibo }
  | { estado: "bloqueada" | "recusada" | "falhou" | "incerta"; motivo: string; recibo: Recibo };

export const hash = (x: string | Uint8Array): string => createHash("sha256").update(x).digest("hex");

function chaveDaTarefa<S>(t: Tarefa<S>, simulado: boolean): string {
  const imagens = t.imagens.map((i) => [i.id, i.mime, hash(i.bytes)]);
  return hash(JSON.stringify([simulado ? "simulado" : "real", t.papel, t.provedor, t.modelo, t.instrucao, t.entrada, imagens]));
}

export async function executarIa<S>(t: Tarefa<S>, d: Dependencias): Promise<Resultado<S>> {
  const transporte = d.transportes[t.provedor];
  const chave = chaveDaTarefa(t, transporte?.simulado ?? false);
  const recibo: Recibo = {
    papel: t.papel, provedor: t.provedor, modelo: t.modelo, origem: transporte?.simulado ? "simulado" : "chamada_nova",
    entradaSha256: chave, saidaSha256: null, idDaChamada: null, tentativas: 0, custoUsd: 0, em: (d.agora?.() ?? new Date()).toISOString(),
  };
  if (!transporte) return { estado: "bloqueada", motivo: `${t.provedor}: provedor não configurado. Nenhum resultado foi inventado.`, recibo };

  const pronto = await d.memoria.ler(chave);
  if (pronto) {
    const origem = pronto.recibo.origem === "simulado" ? "simulado" : "reaproveitado_por_hash";
    return { estado: "concluida", saida: t.conferir(pronto.saida), recibo: { ...pronto.recibo, origem, custoUsd: 0 } };
  }
  if (t.piorCustoUsd === null) return { estado: "bloqueada", motivo: "Preço não conferido: sem preço não há reserva, sem reserva não há chamada.", recibo };
  if (!(await d.memoria.ocupar(chave))) return { estado: "incerta", motivo: "Já existe uma tentativa viva ou sem desfecho para este mesmo pedido.", recibo };

  let correcao = "";
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    if (!(await d.caixa.reservar(t.piorCustoUsd))) {
      await d.memoria.desocupar(chave);
      return { estado: "bloqueada", motivo: "Saldo ou limite autorizado insuficiente.", recibo };
    }
    recibo.tentativas = tentativa;
    let resposta: RespostaDoProvedor;
    try {
      resposta = await transporte.chamar({ modelo: t.modelo, instrucao: t.instrucao + correcao, entrada: JSON.stringify(t.entrada), imagens: t.imagens, sinal: AbortSignal.timeout(t.prazoMs) });
    } catch (e) {
      const motivo = e instanceof Error ? e.message : String(e);
      if (!(e instanceof FalhaSemCobranca)) return { estado: "incerta", motivo: `${motivo} A reserva fica presa e ninguém reenvia até alguém conferir no provedor.`, recibo };
      await d.caixa.liquidar(t.piorCustoUsd, 0);
      await d.memoria.desocupar(chave);
      return { estado: "falhou", motivo, recibo };
    }
    await d.caixa.liquidar(t.piorCustoUsd, resposta.custoUsd);
    recibo.custoUsd += resposta.custoUsd;
    recibo.idDaChamada = resposta.idDaChamada;
    try {
      const saida = t.conferir(resposta.conteudo);
      recibo.saidaSha256 = hash(JSON.stringify(resposta.conteudo));
      await d.memoria.gravar(chave, { saida: resposta.conteudo, recibo: { ...recibo } });
      await d.memoria.desocupar(chave);
      return { estado: "concluida", saida, recibo };
    } catch (e) {
      correcao = `\nA resposta anterior foi recusada: ${e instanceof Error ? e.message : String(e)} Responda de novo, só no formato pedido.`;
    }
  }
  await d.memoria.desocupar(chave);
  return { estado: "recusada", motivo: correcao.trim(), recibo };
}

/** Versões em memória, para teste e demonstração. Em uso real, as duas vivem no banco. */
export function caixaEmMemoria(limiteUsd: number): Caixa & { saldo: () => { pagoUsd: number; reservadoUsd: number } } {
  let pagoUsd = 0, reservadoUsd = 0;
  return {
    reservar: async (usd) => { if (!(usd >= 0) || pagoUsd + reservadoUsd + usd > limiteUsd + 1e-9) return false; reservadoUsd += usd; return true; },
    liquidar: async (reservado, pago) => { reservadoUsd -= reservado; pagoUsd += pago; },
    saldo: () => ({ pagoUsd, reservadoUsd }),
  };
}
export function memoriaEmMemoria(): Memoria {
  const guardados = new Map<string, Guardado>(), ocupadas = new Set<string>();
  return {
    ler: async (k) => guardados.get(k) ?? null,
    gravar: async (k, v) => { guardados.set(k, v); },
    ocupar: async (k) => { if (ocupadas.has(k)) return false; ocupadas.add(k); return true; },
    desocupar: async (k) => { ocupadas.delete(k); },
  };
}
