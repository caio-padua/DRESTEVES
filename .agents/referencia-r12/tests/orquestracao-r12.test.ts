import { describe, expect, it } from "vitest";
import { conferirAuditoria, conferirProjeto } from "../lib/orquestracao/contratos";
import { caixaEmMemoria, executarIa, FalhaSemCobranca, memoriaEmMemoria, type PedidoAoProvedor, type Tarefa, type Transporte } from "../lib/orquestracao/executar-ia";

const boa = { propostas: [{ fdi: 11, espessuraCervicalMm: 0.3, espessuraMeioMm: 0.5, espessuraIncisalMm: 0.6, justificativa: "ok" }] };
const tarefa = (mais: Partial<Tarefa<unknown>> = {}): Tarefa<unknown> => ({ papel: "projeto", provedor: "ia", modelo: "m", instrucao: "i", entrada: { dente: 11 }, imagens: [], piorCustoUsd: 1, prazoMs: 1000, conferir: conferirProjeto([11]), ...mais });
function montar(respostas: Array<unknown | Error>, limite = 10, simulado = false) {
  const pedidos: PedidoAoProvedor[] = [], caixa = caixaEmMemoria(limite), memoria = memoriaEmMemoria();
  const ia: Transporte = { simulado, chamar: async (p) => { pedidos.push(p); const r = respostas[pedidos.length - 1]; if (r instanceof Error) throw r; return { conteudo: r, idDaChamada: `c${pedidos.length}`, custoUsd: 0.4 }; } };
  return { pedidos, caixa, deps: { caixa, memoria, transportes: { ia } } };
}

describe("uma chamada de IA", () => {
  it("cobra o valor real e devolve o resto da reserva", async () => {
    const m = montar([boa]), r = await executarIa(tarefa(), m.deps);
    expect(r.estado).toBe("concluida"); expect(r.recibo.origem).toBe("chamada_nova"); expect(r.recibo.idDaChamada).toBe("c1");
    expect(m.caixa.saldo().pagoUsd).toBeCloseTo(0.4); expect(m.caixa.saldo().reservadoUsd).toBeCloseTo(0);
  });
  it("pedido igual não paga de novo; pedido diferente paga", async () => {
    const m = montar([boa, boa]); await executarIa(tarefa(), m.deps);
    const igual = await executarIa(tarefa(), m.deps); expect(igual.recibo.origem).toBe("reaproveitado_por_hash"); expect(igual.recibo.custoUsd).toBe(0); expect(m.pedidos).toHaveLength(1);
    await executarIa(tarefa({ entrada: { dente: 11, outra: true } }), m.deps); expect(m.pedidos).toHaveLength(2);
  });
  it("sem provedor, sem preço ou sem saldo não há chamada nem resultado inventado", async () => {
    const m = montar([boa], 0.5);
    for (const t of [tarefa({ provedor: "outro" }), tarefa({ piorCustoUsd: null }), tarefa()]) expect((await executarIa(t, m.deps)).estado).toBe("bloqueada");
    expect(m.pedidos).toHaveLength(0); expect(m.caixa.saldo()).toEqual({ pagoUsd: 0, reservadoUsd: 0 });
  });
  it("resposta fora do contrato ganha uma correção só, com o motivo", async () => {
    const m = montar([{ propostas: [] }, boa]), r = await executarIa(tarefa(), m.deps); expect(r.estado).toBe("concluida"); expect(r.recibo.tentativas).toBe(2); expect(m.pedidos[1]!.instrucao).toContain("exatamente uma proposta"); expect(m.caixa.saldo().pagoUsd).toBeCloseTo(0.8);
    const n = montar([{}, {}, boa]); expect((await executarIa(tarefa(), n.deps)).estado).toBe("recusada"); expect(n.pedidos).toHaveLength(2);
  });
  it("queda depois do envio prende a reserva e ninguém reenvia", async () => {
    const m = montar([new Error("tempo esgotado"), boa]); expect((await executarIa(tarefa(), m.deps)).estado).toBe("incerta"); expect((await executarIa(tarefa(), m.deps)).estado).toBe("incerta"); expect(m.pedidos).toHaveLength(1); expect(m.caixa.saldo().reservadoUsd).toBe(1);
  });
  it("falha sem cobrança devolve a reserva e permite tentar de novo", async () => {
    const m = montar([new FalhaSemCobranca("fora do ar"), boa]); expect((await executarIa(tarefa(), m.deps)).estado).toBe("falhou"); expect(m.caixa.saldo().reservadoUsd).toBe(0); expect((await executarIa(tarefa(), m.deps)).estado).toBe("concluida");
  });
  it("duas abas ao mesmo tempo fazem uma chamada só", async () => {
    const m = montar([boa, boa]), r = await Promise.all([executarIa(tarefa(), m.deps), executarIa(tarefa(), m.deps)]); expect(r.map((x) => x.estado).sort()).toEqual(["concluida", "incerta"]); expect(m.pedidos).toHaveLength(1);
  });
  it("resposta simulada nunca vira resposta real, nem quando é reaproveitada", async () => {
    const m = montar([boa], 10, true); await executarIa(tarefa(), m.deps); expect((await executarIa(tarefa(), m.deps)).recibo.origem).toBe("simulado");
    const real = montar([boa]); expect((await executarIa(tarefa(), { ...real.deps, memoria: m.deps.memoria })).recibo.origem).toBe("chamada_nova");
  });
});

describe("contratos", () => {
  const achado = { fdi: 11, severidade: "bloqueio", descricao: "fina", evidencia: "0,1 mm" };
  it("projeto: recusa dente fora do pedido, medida fora da faixa e campo a mais", () => {
    const p = boa.propostas[0]!; for (const x of [{ ...p, fdi: 12 }, { ...p, espessuraMeioMm: 3 }, { ...p, liberado: true }]) expect(() => conferirProjeto([11])({ propostas: [x] })).toThrow();
  });
  it("auditoria: bloqueio exige parecer contrário", () => {
    expect(() => conferirAuditoria([11])({ parecer: "com_ressalva", achados: [achado] })).toThrow(/bloqueio/); expect(conferirAuditoria([11])({ parecer: "recomenda_nao_seguir", achados: [achado] }).achados).toHaveLength(1);
  });
});
