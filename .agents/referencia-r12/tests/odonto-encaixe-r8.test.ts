import { beforeAll, describe, expect, it } from "vitest";
import { arcadaSintetica } from "./apoio/arcada-sintetica";
import { montarTopologia } from "../lib/odonto/segmentacao-tecidos/topologia";
import { EIXOS_SUPERIOR, segmentacaoDosRotulos } from "../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { sha256, type VinculoSegmentacao } from "../lib/odonto/segmentacao-tecidos/revisao";
import { cruzamentosDaMalha } from "../lib/odonto/autointersecao-exata";
import { construirCamadaExterna, fecharLente } from "../lib/odonto/camada-externa";
import { assentar, type Assentamento } from "../lib/odonto/encaixe/assentamento";
import { distanciaComSinal, esc, ponto, prepararAlvo, soma, un, type Malha, type V3 } from "../lib/odonto/encaixe/geometria";
import { provarEncaixe, type LimitesEncaixe } from "../lib/odonto/encaixe/prova-de-encaixe";
import { entradaNoTroquelMm, lenteEncaixada, troquelDeProva, type LenteEncaixada } from "../lib/odonto/encaixe/lente-encaixada";
import { indiceDePulo } from "../lib/odonto/encaixe/indice-de-pulo";
import { liberarParaBancada, motivosParaBarrar, type PedidoDeLiberacao } from "../lib/odonto/encaixe/liberacao";

// Malha inventada. Os limites abaixo servem para exercitar o programa; não são tolerância clínica.
const L: LimitesEncaixe = { perfil: "teste-de-bancada", folgaMinMm: 0.03, folgaMaxMm: 0.12, interferenciaMaxMm: 0.005, apertadoMaxPct: 2, retencaoMaxMm2: 0.05, coneMinGraus: 4, bordaP95MaxMm: 0.1, aberturaP95MaxMm: 0.05, deslizeMaxMm: 0.5 };
const a = arcadaSintetica({ passo: 0.3 }), t = montarTopologia(a.pos), s = segmentacaoDosRotulos(a.verdade), op = { eixos: EIXOS_SUPERIOR, folgaMm: 0.05, folgaBordaMm: 0.01, faixaBordaMm: 0.6 }, g = EIXOS_SUPERIOR.gengiva;
const V: VinculoSegmentacao = { stlSha256: "a".repeat(64), revisaoId: "r1", segmentacaoSha256: sha256(s.rotulo) }, receita = (fdi: number) => ({ ...V, fdi, espessuraCervicalMm: 0.3, espessuraMeioMm: 0.5, espessuraIncisalMm: 0.6 });
let A: Assentamento, l: LenteEncaixada; const partes = () => ({ ...l.peca.fechada!, facesExternas: A.interna.idx.length / 3, facesInternas: A.interna.idx.length / 3 });
beforeAll(() => { A = assentar(t, s, 21, op); l = lenteEncaixada(A, receita(21), V, L, g); }, 60_000);
const folgaZero = (eixo = A.eixo) => { const r = A.recorte, x = construirCamadaExterna(r.pos, r.idx, 0.5), m = fecharLente(r.pos, x.externa, r.idx), n = r.idx.length / 3; return provarEncaixe({ peca: { ...m, facesExternas: n, facesInternas: n }, dente: A.alvo, vizinhanca: A.vizinhanca, eixo, gengiva: g, contorno: A.contorno, faixaBordaMm: 0.6, limites: L }); };

describe("distância com sinal", () => {
  it("fora é positivo, dentro é negativo, também na frente de aresta e quina", () => {
    const p = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1], q = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7], c = prepararAlvo({ pos: Float64Array.from(p), idx: Int32Array.from(q) });
    expect(distanciaComSinal([0.5, 0.5, 1.2], c).mm).toBeCloseTo(0.2, 12); expect(distanciaComSinal([0.5, 0.5, 0.9], c).mm).toBeCloseTo(-0.1, 12); expect(distanciaComSinal([1.3, 0.5, 1.4], c).mm).toBeCloseTo(0.5, 12); expect(distanciaComSinal([2, 2, 2], c).mm).toBeCloseTo(Math.sqrt(3), 12);
  });
});
describe("encaixe por construção", () => {
  it.each([11, 21, 13, 22, 14])("dente %i: STL reaberto fecha, não cruza, não toca no dente e passa nos quatro medidores", (fdi) => {
    const x = assentar(t, s, fdi, op), y = lenteEncaixada(x, receita(fdi), V, L, g); expect(y.peca.motivo).toBeNull(); expect(cruzamentosDaMalha(y.peca.fechada!.pos, y.peca.fechada!.idx).total).toBe(0);
    expect(y.prova!.situacao).toBe("ENCAIXA"); expect(y.prova!.folga.piorInterferenciaMm).toBe(0); expect(y.prova!.folga.p50Mm).toBeCloseTo(0.05, 2); expect(y.prova!.entrada.retencaoMm2).toBe(0); expect(y.espessuraP5Mm!).toBeGreaterThan(0.29);
  }, 60_000);
  it("a folga é medida na perpendicular: continua 0,05 mm na parede mais inclinada", () => {
    const B = assentar(t, s, 21, { ...op, eixo: un(soma(A.eixo, g, -0.9)) }); let pior = 1, n = 0; for (let i = 0; i < B.interna.pos.length / 3; i++) if (B.distBordaMm[i]! > 0.7) { const p = ponto(B.interna.pos, i), d = distanciaComSinal(p, B.alvo), f = ponto(B.alvo.normal, d.face); if (esc(f, B.eixo) < 0.75) { n++; pior = Math.min(pior, d.mm); } } expect(n).toBeGreaterThan(20); expect(pior).toBeGreaterThan(0.045);
  });
  it("a face interna é um campo de altura: nada prende no eixo de entrada", () => { for (let f = 0; f < A.interna.idx.length; f += 3) { const [p, q, r] = [0, 1, 2].map((k) => ponto(A.interna.pos, A.interna.idx[f + k]!)) as [V3, V3, V3], u = soma(q, p, -1), v = soma(r, p, -1); expect(esc([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], A.eixo)).toBeGreaterThan(0); } });
  it("sem folga informada, folga zero ou NaN: recusa em vez de assumir", () => { for (const f of [0, NaN, -0.05, 0.9]) expect(() => assentar(t, s, 21, { ...op, folgaMm: f })).toThrow(); });
});
describe("quatro medidores", () => {
  it("lente colada no dente (folga zero, como era antes) NÃO encaixa", () => { const p = folgaZero(); expect(p.folga.situacao).toBe("NAO_ENCAIXA"); expect(p.situacao).toBe("NAO_ENCAIXA"); });
  it("ENTRADA acusa peça que prende, com a área", () => { const p = folgaZero(un(soma(soma([0, 0, 0], A.eixo, Math.cos(1.9)), g, -Math.sin(1.9)))); expect(p.entrada.situacao).toBe("NAO_ENCAIXA"); expect(p.entrada.retencaoMm2).toBeGreaterThan(1); });
  it("ENTRADA usa o cone mínimo do perfil", () => { const p = provarEncaixe({ peca: partes(), dente: A.alvo, vizinhanca: A.vizinhanca, eixo: A.eixo, gengiva: g, contorno: A.contorno, faixaBordaMm: 0.6, limites: { ...L, coneMinGraus: 45 } }); expect(p.entrada.situacao).toBe("AJUSTA"); });
  it("BORDA acusa a peça deslocada e, sem linha planejada, diz que não há prova", () => { const m = partes(), pos = Float64Array.from(m.pos); for (let i = 2; i < pos.length; i += 3) pos[i]! -= 0.4; const e = { peca: { ...m, pos }, dente: A.alvo, vizinhanca: A.vizinhanca, eixo: A.eixo, gengiva: g, contorno: A.contorno, faixaBordaMm: 0.6, limites: L }; expect(provarEncaixe(e).borda.situacao).toBe("NAO_ENCAIXA"); expect(provarEncaixe({ ...e, contorno: null }).borda.situacao).toBe("SEM_PROVA"); });
  it("BERÇO acusa face plana, que desliza sem parar", () => {
    const n = 21, plano = (z: number, w: number): Malha => { const p: number[] = [], q: number[] = []; for (let i = 0; i < n * n; i++) p.push(((i % n) - 10) * w, (Math.floor(i / n) - 10) * w, z); for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < n; i++) { const k = j * n + i; q.push(k, k + 1, k + n + 1, k, k + n + 1, k + n); } return { pos: Float64Array.from(p), idx: Int32Array.from(q) }; }, i = plano(0.05, 0.3), e = construirCamadaExterna(i.pos, i.idx, 0.5), m = fecharLente(i.pos, e.externa, i.idx), k = i.idx.length / 3;
    const p = provarEncaixe({ peca: { ...m, facesExternas: k, facesInternas: k }, dente: prepararAlvo(plano(0, 1)), vizinhanca: null, eixo: [0, 0, 1], gengiva: [0, 1, 0], contorno: null, faixaBordaMm: 0.6, limites: L }); expect(p.berco.situacao).toBe("AJUSTA"); expect(p.berco.deslizeMm).toBeCloseTo(1, 5); expect(l.prova!.berco.deslizeMm).toBeLessThan(0.3);
  });
  it("perfil sem limite nunca fica verde", () => { const p = provarEncaixe({ peca: partes(), dente: A.alvo, vizinhanca: A.vizinhanca, eixo: A.eixo, gengiva: g, contorno: A.contorno, faixaBordaMm: 0.6, limites: { perfil: "vazio" } }); expect(new Set([p.folga, p.entrada, p.borda, p.berco].map((x) => x.situacao))).toEqual(new Set(["SEM_PROVA"])); });
});
describe("troquel de prova", () => { it("é sólido fechado, sem cruzamento, e a lente pousa nele", () => { const q = troquelDeProva(A, { gengiva: g }), v = new Map<number, number>(), n = q.pos.length / 3; for (let f = 0; f < q.idx.length; f += 3) for (let k = 0; k < 3; k++) { const x = q.idx[f + k]!, y = q.idx[f + ((k + 1) % 3)]!, c = Math.min(x, y) * n + Math.max(x, y); v.set(c, (v.get(c) ?? 0) + (x < y ? 1 : -1)); } expect([...v.values()].every((x) => x === 0)).toBe(true); expect(cruzamentosDaMalha(q.pos, q.idx).total).toBe(0); const e = entradaNoTroquelMm(l, q); console.log(`MEDIDA lente no troquel: entra ${e.toFixed(4)} mm no pior ponto`); expect(e).toBeLessThan(0.02); }, 60_000); });
describe("Índice de Pulo", () => {
  it("peça intacta dá 100; retoque só na externa aparece só na externa", () => { const m = partes(); expect(indiceDePulo(m, m, 0.02).indicePct).toBeCloseTo(100, 6); const pos = Float64Array.from(m.pos), meio = A.contorno.reduce((k, p) => soma(k, p, 1 / A.contorno.length), [0, 0, 0] as [number, number, number]), perto = (i: number) => { const p = ponto(m.pos, i); return Math.hypot(p[0] - meio[0], p[1] - meio[1], p[2] - meio[2]); }, c = ponto(m.pos, Array.from(m.idx.slice(0, m.facesExternas * 3)).reduce((a, b) => (perto(b) < perto(a) ? b : a))); for (let i = 0; i < pos.length / 3; i++) { const p = ponto(pos, i), d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); if (d < 1.2 && distanciaComSinal(p, A.alvo).mm > 0.2) pos.set(soma(p, A.eixo, 0.12 * (1 - d / 1.2)), i * 3); } const r = indiceDePulo(m, { pos, idx: m.idx }, 0.02); expect(r.situacao).toBe("MEDIDO"); expect(r.partes!.interna.intactaPct).toBeCloseTo(100, 6); expect(r.partes!.externa.intactaPct).toBeLessThan(99.5); expect(r.partes!.externa.maxMm).toBeGreaterThan(0.05); });
  it("peça devolvida fora de posição não ganha nota", () => { const m = partes(), pos = Float64Array.from(m.pos); for (let i = 0; i < pos.length; i += 3) pos[i]! += 0.3; expect(indiceDePulo(m, { pos, idx: m.idx }, 0.02).situacao).toBe("SEM_PROVA"); });
});
describe("portão da bancada", () => {
  const P = (): PedidoDeLiberacao => ({ aprovador: "Protético de teste", papel: "protetico", em: "2026-12-25T20:00:00Z", pecaStlSha256: l.peca.stlSha256!, perfilAprovado: L.perfil, modo: "separacao_revisada", recibos: [{ provedor: "ia", origem: "reaproveitado_por_hash", entradaSha256: "b".repeat(64), saidaSha256: "c".repeat(64), idDaChamada: "c1", em: "2026-12-25T19:00:00Z" }] });
  it("libera só com tudo no lugar, e só para bancada", () => expect(liberarParaBancada(l, P()).estado).toBe("liberada_para_prova_de_bancada"));
  it.each<[string, Partial<PedidoDeLiberacao>]>([["hash vazio", { pecaStlSha256: "" }], ["hash de outra peça", { pecaStlSha256: "d".repeat(64) }], ["aprovador vazio", { aprovador: "  " }], ["corte fixo antigo", { modo: "legado_aproximado" }], ["outro perfil", { perfilAprovado: "x" }], ["resposta simulada", { recibos: [{ provedor: "ia", origem: "simulado", entradaSha256: "b".repeat(64), saidaSha256: "c".repeat(64), idDaChamada: null, em: "" }] }]])("barra: %s", (_, x) => { expect(() => liberarParaBancada(l, { ...P(), ...x })).toThrow(); });
  it("barra separação sem revisão humana e peça sem prova", () => { expect(motivosParaBarrar({ ...l, peca: { ...l.peca, vinculo: { ...V, revisaoId: null } } }, P()).join()).toContain("revisão humana"); expect(motivosParaBarrar({ ...l, prova: null }, P()).join()).toContain("prova de encaixe"); });
});
