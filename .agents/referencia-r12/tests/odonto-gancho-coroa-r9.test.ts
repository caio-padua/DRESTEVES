// R9: gancho na borda, linha ajustável do protético e coroa para dente que falta. Malha inventada; mede o algoritmo, não o acerto clínico.
import { describe, expect, it } from "vitest";
import { arcadaSintetica } from "./apoio/arcada-sintetica";
import { montarTopologia } from "../lib/odonto/segmentacao-tecidos/topologia";
import { EIXOS_SUPERIOR, segmentacaoDosRotulos } from "../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { denteDoRotulo } from "../lib/odonto/segmentacao-tecidos/segmentar";
import { cruzamentosDaMalha } from "../lib/odonto/autointersecao-exata";
import { assentar } from "../lib/odonto/encaixe/assentamento";
import { lenteEncaixada } from "../lib/odonto/encaixe/lente-encaixada";
import { cenaDoDente, lerToques, telaDaLinha } from "../lib/odonto/encaixe/tela-da-linha";
import { distanciaComSinal, menos, ponto, prepararAlvo, quantil, subMalha, tam, type Malha } from "../lib/odonto/encaixe/geometria";
import { contralateral, proporCoroa, type ModeloAnatomico } from "../lib/odonto/coroa-proposta/proposta";

const g = EIXOS_SUPERIOR.gengiva, V = { stlSha256: "a".repeat(64), revisaoId: "teste", segmentacaoSha256: "b".repeat(64) }, receita = (fdi: number) => ({ ...V, fdi, espessuraCervicalMm: 0.3, espessuraMeioMm: 0.5, espessuraIncisalMm: 0.6 });
const L = { perfil: "teste", folgaMinMm: 0.03, folgaMaxMm: 0.12, interferenciaMaxMm: 0.005, apertadoMaxPct: 2, retencaoMaxMm2: 0.05, coneMinGraus: 4, bordaP95MaxMm: 0.1, aberturaP95MaxMm: 0.05, deslizeMaxMm: 0.5 }, op = { eixos: EIXOS_SUPERIOR, folgaMm: 0.05, folgaBordaMm: 0.01, faixaBordaMm: 0.6 };
const boca = (o: Parameters<typeof arcadaSintetica>[0]) => { const a = arcadaSintetica({ passo: 0.3, ...o }); return { t: montarTopologia(a.pos), s: segmentacaoDosRotulos(a.verdade) }; }, B = boca({ mamelosMm: 0.3 });
const dente = (b: ReturnType<typeof boca>, fdi: number): Malha => { const f: number[] = []; for (let i = 0; i < b.t.n; i++) if (denteDoRotulo(b.s.rotulo[i]!) === fdi) f.push(i); return subMalha(b.t.vert, b.t.idx, f); };
const volume = (m: Malha) => { let v = 0; for (let f = 0; f < m.idx.length; f += 3) { const [a, b, c] = [0, 1, 2].map((k) => ponto(m.pos, m.idx[f + k]!)); v += (a![0] * (b![1] * c![2] - b![2] * c![1]) + a![1] * (b![2] * c![0] - b![0] * c![2]) + a![2] * (b![0] * c![1] - b![1] * c![0])) / 6; } return v; };
const fechada = (m: Malha) => { const v = new Map<string, number>(); for (let f = 0; f < m.idx.length; f += 3) for (let k = 0; k < 3; k++) { const a = m.idx[f + k]!, b = m.idx[f + ((k + 1) % 3)]!, c = `${Math.min(a, b)}-${Math.max(a, b)}`; v.set(c, (v.get(c) ?? 0) + (a < b ? 1 : -1)); } return [...v.values()].every((x) => x === 0); };

describe("gancho na borda", () => {
  const sem = assentar(B.t, B.s, 21, op), com = assentar(B.t, B.s, 21, { ...op, gancho: { palatinoMm: 0.8 } }), lS = lenteEncaixada(sem, receita(21), V, L, g), lC = lenteEncaixada(com, receita(21), V, L, g);
  it("passa por trás da borda, na medida pedida ou menos, e ainda entra sem prender", () => { console.log(`MEDIDA gancho: pedido 0,80, feito ${com.ganchoMm.toFixed(3)} mm; eixo ${com.inclinacaoGraus.toFixed(0)} graus; deslize ${lS.prova!.berco.deslizeMm.toFixed(2)} -> ${lC.prova!.berco.deslizeMm.toFixed(2)} mm`); expect(sem.ganchoMm).toBe(0); expect(com.ganchoMm).toBeGreaterThan(0.4); expect(com.ganchoMm).toBeLessThanOrEqual(0.9); expect(lC.peca.ok).toBe(true); expect(lC.prova!.situacao).toBe("ENCAIXA"); expect(lC.prova!.entrada.retencaoMm2).toBeLessThan(0.05); });
  it("segura melhor que a lente só da frente", () => { expect(lC.prova!.berco.deslizeMm).toBeLessThan(lS.prova!.berco.deslizeMm); });
  it("a mesma peça com gancho, empurrada pela frente em vez da borda, prende: o eixo inclinado é necessário", () => { const reta = assentar(B.t, B.s, 21, { ...op, eixo: sem.eixo, gancho: { palatinoMm: 0.8 } }); expect(reta.ganchoMm).toBeLessThan(com.ganchoMm); });
  it("recusa medida fora da faixa e dente de trás", () => { expect(() => assentar(B.t, B.s, 21, { ...op, gancho: { palatinoMm: 3 } })).toThrow(/até 2 mm/); expect(() => assentar(B.t, B.s, 14, { ...op, gancho: { palatinoMm: 0.8 } })).toThrow(/incisivos e caninos/); });
  it("0,05 mm pedido na linha anda 0,05 mm no dente, e longe dali nada muda", () => {
    const i = com.contorno.reduce((m, p, k) => (p[2] > com.contorno[m]![2] ? k : m), 0); for (const mm of [0.05, -0.05]) { const x = assentar(B.t, B.s, 21, { ...op, gancho: { palatinoMm: 0.8 }, ajustes: [{ ponto: com.contorno[i]!, mm, larguraMm: 1.5 }] }); expect(tam(menos(x.contorno[i]!, com.contorno[i]!))).toBeCloseTo(0.05, 2); expect(Math.sign(x.contorno[i]![2] - com.contorno[i]![2])).toBe(Math.sign(mm)); const j = (i + Math.floor(com.contorno.length / 2)) % com.contorno.length; expect(tam(menos(x.contorno[j]!, com.contorno[j]!))).toBeLessThan(1e-9); expect(lenteEncaixada(x, receita(21), V, L, g).prova!.situacao).toBe("ENCAIXA"); }
  }, 60_000);
  it("avisa quando o toque leva a linha para a gengiva, e recusa toque longe da linha", () => { const i = com.contorno.reduce((m, p, k) => (p[2] > com.contorno[m]![2] ? k : m), 0); expect(assentar(B.t, B.s, 21, { ...op, gancho: { palatinoMm: 0.8 }, ajustes: [{ ponto: com.contorno[i]!, mm: 0.4, larguraMm: 1.5 }] }).linhaForaDoDente).toBeGreaterThan(com.linhaForaDoDente); expect(() => assentar(B.t, B.s, 21, { ...op, ajustes: [{ ponto: [0, 0, 0], mm: 0.05, larguraMm: 1 }] })).toThrow(/longe da linha/); }, 60_000);
  it("a tela sai inteira, sem endereço de internet, e ajuste de outra revisão não vale", () => { const h = telaDaLinha("Linha", "teste", V, [{ A: com, cena: cenaDoDente(B.t.vert, B.t.idx, B.t.centro, com), gengiva: g, situacao: "ok", medidas: [] }]); expect(h).toContain("Crescer 0,05"); expect(h).not.toMatch(/https?:/); const o = { ...V, dentes: [{ fdi: 21, aprovado: true, ajustes: [{ ponto: [0, 0, 0], mm: 0.05, larguraMm: 1.5 }] }] }; expect(lerToques(o, V).dentes).toHaveLength(1); expect(() => lerToques({ ...o, revisaoId: "outra" }, V)).toThrow(/outra revisão/); expect(() => lerToques({ ...o, dentes: [{ ...o.dentes[0], ajustes: [{ ponto: [0, 0, 0], mm: 5, larguraMm: 1 }] }] }, V)).toThrow(/inválido/); });
});

describe("coroa para dente que falta", () => {
  const erro = (m: Malha, copiado: Uint8Array, certo: Malha, q: number) => { const a = prepararAlvo(certo); return quantil([...copiado].flatMap((x, i) => (x ? [{ x: Math.abs(distanciaComSinal(ponto(m.pos, i), a).mm), peso: 1 }] : [])), q); };
  const inteira = boca({ simetrica: true }), modelo = (fdi: number): ModeloAnatomico => ({ malha: dente(boca({ semente: 3, escala: 1.12 }), fdi), paraFora: [0, -1, 0], paraBorda: [0, 0, -1], origem: "outra arcada inventada" });
  it.each([21, 14, 26])("apagado o %i, a coroa espelhada cai perto do dente que estava lá", (fdi) => {
    const b = boca({ simetrica: true, ausentes: [fdi], semente: 9 }), c = proporCoroa(b.t, b.s, fdi, { eixos: EIXOS_SUPERIOR, contatoMm: 0.02 }), p50 = erro(c.malha, c.copiado, dente(inteira, fdi), 0.5); console.log(`MEDIDA coroa ${fdi} pelo ${contralateral(fdi)}: diferença central ${p50.toFixed(3)} mm, 95% ${erro(c.malha, c.copiado, dente(inteira, fdi), 0.95).toFixed(3)} mm, copiado ${c.copiadoPct.toFixed(0)}%`);
    expect(c.origem).toBe("outro_lado"); expect(fechada(c.malha)).toBe(true); expect(volume(c.malha)).toBeGreaterThan(50); expect(cruzamentosDaMalha(c.malha.pos, c.malha.idx).total).toBe(0); expect(p50).toBeLessThan(0.2); for (const x of c.contatos) expect(Math.abs(x.folgaMm - 0.02)).toBeLessThan(0.03);
  });
  it("sem o outro lado, usa o modelo na proporção da arcada e diz que é ponto de partida", () => {
    const b = boca({ simetrica: true, ausentes: [11, 21], semente: 9 }), c = proporCoroa(b.t, b.s, 21, { eixos: EIXOS_SUPERIOR, contatoMm: 0.02, modelo }), p50 = erro(c.malha, c.copiado, dente(inteira, 21), 0.5); console.log(`MEDIDA coroa 21 por modelo, com 11 e 21 ausentes: diferença central ${p50.toFixed(3)} mm`); expect(c.origem).toBe("modelo"); expect(fechada(c.malha)).toBe(true); expect(volume(c.malha)).toBeGreaterThan(50); expect(p50).toBeLessThan(1.5); expect(c.avisos.join(" ")).toMatch(/Faltam 2 dentes/);
    const menor = boca({ ausentes: [11, 21], escala: 0.85 }), d = proporCoroa(menor.t, menor.s, 21, { eixos: EIXOS_SUPERIOR, contatoMm: 0.02, modelo }); expect(d.medida.alturaMm / c.medida.alturaMm).toBeCloseTo(0.85, 1);
  });
  it("não inventa: sem outro lado e sem modelo, para; dente presente, recusa; parte de dentro fica pendente", () => {
    const b = boca({ ausentes: [11, 21] }); expect(() => proporCoroa(b.t, b.s, 21, { eixos: EIXOS_SUPERIOR, contatoMm: 0.02 })).toThrow(/não há modelo/); expect(() => proporCoroa(inteira.t, inteira.s, 21, { eixos: EIXOS_SUPERIOR, contatoMm: 0.02 })).toThrow(/existe no escaneamento/);
    const c = proporCoroa(b.t, b.s, 21, { eixos: EIXOS_SUPERIOR, contatoMm: 0.02, modelo }); expect(c.avisos.join(" ")).toMatch(/parte de dentro/); expect(c.avisos.join(" ")).toMatch(/Mordida/);
  });
});
