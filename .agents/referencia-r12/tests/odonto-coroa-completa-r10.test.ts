// R10: parte de dentro da coroa (preparo e pilar de implante), ponte e conferência da mordida. Malha inventada; mede o algoritmo, não o acerto clínico.
import { describe, expect, it } from "vitest";
import { arcadaDeBaixo, bocaComCotos, cotoSintetico } from "./apoio/coto-sintetico";
import { montarTopologia } from "../lib/odonto/segmentacao-tecidos/topologia";
import { EIXOS_SUPERIOR, segmentacaoDosRotulos } from "../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { cruzamentosDaMalha } from "../lib/odonto/autointersecao-exata";
import { distanciaComSinal, menos, ponto, prepararAlvo, quantil, subMalha, tam, type Malha, type V3 } from "../lib/odonto/encaixe/geometria";
import { proporCoroa } from "../lib/odonto/coroa-proposta/proposta";
import { apoioDoPilar, apoioDoPreparo, coroaSobreApoio, volume, type OpcoesPorDentro } from "../lib/odonto/coroa-proposta/por-dentro";
import { espacoSobreOPreparo, medirMordida } from "../lib/odonto/coroa-proposta/mordida";
import { montarPonte, repartirVao } from "../lib/odonto/coroa-proposta/ponte";

const CIMA: V3 = [0, 0, -1], P = { eixos: EIXOS_SUPERIOR, contatoMm: 0.02, preparado: true }, op: OpcoesPorDentro = { paraBorda: CIMA, folgaMm: 0.05, folgaBordaMm: 0.01, faixaBordaMm: 0.8 };
const L = { perfil: "teste", folgaMinMm: 0.03, folgaMaxMm: 0.12, interferenciaMaxMm: 0.005, apertadoMaxPct: 2, retencaoMaxMm2: 0.05, coneMinGraus: 2, bordaP95MaxMm: 0.1, aberturaP95MaxMm: 0.05, deslizeMaxMm: 0.2, espessuraMinParedeMm: 0.8, espessuraMinMordidaMm: 1, mordidaMaxMm: 0.03 };
const alvoDe = (pos: Float32Array) => { const t = montarTopologia(pos); return prepararAlvo({ pos: Float64Array.from(t.vert), idx: Int32Array.from(t.idx) }); }, baixo = alvoDe(arcadaDeBaixo(0));
const boca = (f: number[], o: Parameters<typeof bocaComCotos>[1] = {}) => { const b = bocaComCotos(f, o); return { ...b, t: montarTopologia(b.pos), s: segmentacaoDosRotulos(b.rotulos) }; };
/** Sólido fechado e quantos furos atravessam: 0 na coroa comum, 1 com canal de parafuso. */
const solido = (m: Malha) => { const v = new Map<string, number>(), usados = new Set<number>(); for (let f = 0; f < m.idx.length; f += 3) for (let k = 0; k < 3; k++) { const a = m.idx[f + k]!, b = m.idx[f + ((k + 1) % 3)]!, c = `${Math.min(a, b)}-${Math.max(a, b)}`; usados.add(a); v.set(c, (v.get(c) ?? 0) + (a < b ? 1 : -1)); } return { fechado: [...v.values()].every((x) => x === 0), furos: 1 - (usados.size - v.size + m.idx.length / 3) / 2 }; };
const fazer = (fdi: number, o: Partial<OpcoesPorDentro> = {}, coto: Parameters<typeof cotoSintetico>[3] = {}, lim = L) => { const b = boca([fdi], { coto }), c = proporCoroa(b.t, b.s, fdi, P); return { b, c, k: coroaSobreApoio(c, apoioDoPreparo(b.t, b.s, fdi), lim, { ...op, ...o }, b) }; };

describe("coroa sobre dente preparado", () => {
  it.each([21, 14, 26])("%i: veste o preparo com a folga pedida, entra livre e termina na margem certa", (fdi) => {
    const { b, k } = fazer(fdi, { oposta: { alvo: baixo, espacoMm: 0.02 } }), certa = b.cotos[0]!.margem, borda = k.malha.pos.slice(0, 180 * 3), erro = quantil(Array.from({ length: 180 }, (_, i) => ({ x: Math.min(...certa.map((q) => tam(menos(q, ponto(borda, i))))), peso: 1 })), 0.95);
    console.log(`MEDIDA coroa ${fdi}: folga ${k.prova.folga.p5Mm.toFixed(3)} a ${k.prova.folga.p95Mm.toFixed(3)} mm, margem 95% ${erro.toFixed(3)} mm, parede ${k.espessura.paredeMinMm.toFixed(2)} mm, mordida ${k.espessura.mordidaMinMm.toFixed(2)} mm, ${k.situacao}`);
    expect(solido(k.malha)).toEqual({ fechado: true, furos: 0 }); expect(volume(k.malha)).toBeGreaterThan(50); expect(cruzamentosDaMalha(k.malha.pos, k.malha.idx).total).toBe(0); expect(k.prova.situacao).toBe("ENCAIXA"); expect(k.prova.folga.p50Mm).toBeCloseTo(0.05, 2); expect(erro).toBeLessThan(0.15); expect(Math.abs(k.paredeGraus - 6)).toBeLessThan(1);
  }, 60_000);
  it("parede que prende: a folga é aberta, a peça entra, e o aviso aparece", () => { const { k } = fazer(26, {}, { conicidadeGraus: 0, retencaoMm: -0.4 }); console.log(`MEDIDA preparo que prende: ${k.aliviadoPct.toFixed(0)}% aliviado, retenção que sobrou ${k.prova.entrada.retencaoMm2.toFixed(3)} mm2`); expect(k.aliviadoPct).toBeGreaterThan(2); expect(k.prova.entrada.retencaoMm2).toBeLessThanOrEqual(0.05); expect(k.prova.folga.piorInterferenciaMm).toBeLessThan(0.005); expect(k.avisos.join(" ")).toMatch(/prende/); }, 60_000);
  it("preparo raso: diz que ficou fina, onde, e não engrossa escondido", () => { const { k } = fazer(26, {}, { ombroMm: 0.4 }); expect(k.espessura.situacao).toBe("FINA"); expect(k.situacao).toBe("REVER"); expect(k.espessura.motivo).toMatch(/sobram/); }, 60_000);
  it("sem limite do material ou sem a arcada de baixo, nunca sai aprovada", () => { const { espessuraMinParedeMm: _a, ...semLimite } = L, { k } = fazer(26, {}, {}, semLimite as typeof L); expect(k.espessura.situacao).toBe("SEM_PROVA"); expect(k.situacao).toBe("REVER"); expect(k.mordida).toBeNull(); expect(k.avisos.join(" ")).toMatch(/Mordida não conferida/); }, 60_000);
  it("eixo do preparo inclinado é encontrado sozinho", () => { const b = boca([26]), a = apoioDoPreparo(b.t, b.s, 26), w = (8 * Math.PI) / 180, c0 = b.cotos[0]!.centro, gira = (p: V3): V3 => { const y = p[1] - c0[1], z = p[2] - c0[2]; return [p[0], c0[1] + y * Math.cos(w) - z * Math.sin(w), c0[2] + y * Math.sin(w) + z * Math.cos(w)]; }, m: Malha = { pos: new Float64Array(a.alvo.pos.length), idx: a.alvo.idx }; for (let i = 0; i < m.pos.length / 3; i++) m.pos.set(gira(ponto(a.alvo.pos, i)), i * 3); const k = coroaSobreApoio(proporCoroa(b.t, b.s, 26, P), { ...a, alvo: prepararAlvo(m), linha: a.linha.map(gira) }, L, op, b); console.log(`MEDIDA eixo: preparo inclinado 8 graus, achado ${k.inclinacaoGraus.toFixed(1)}`); expect(Math.abs(k.inclinacaoGraus - 8)).toBeLessThan(3); expect(k.prova.entrada.retencaoMm2).toBeLessThanOrEqual(0.05); }, 60_000);
});

describe("mordida", () => {
  it("dente de baixo que cresceu: a coroa sem conferência bateria, a conferida baixa e para antes", () => {
    const alto = alvoDe(arcadaDeBaixo(0, { fdi: 14, mm: 0.6 })), livre = fazer(14, { oposta: { alvo: alvoDe(arcadaDeBaixo(-3)), espacoMm: 0.02 } }), k = coroaSobreApoio(livre.c, apoioDoPreparo(livre.b.t, livre.b.s, 14), L, { ...op, oposta: { alvo: alto, espacoMm: 0.02 } }, livre.b), solta = medirMordida(subMalha(livre.k.malha.pos, livre.k.malha.idx, Array.from({ length: livre.k.facesExternas }, (_, i) => i)), alto, CIMA).entraMm;
    console.log(`MEDIDA mordida: sem conferir entraria ${solta.toFixed(2)} mm; conferida entra ${k.mordida!.entraMm.toFixed(3)} mm, baixou ${k.mordidaBaixouMm.toFixed(2)} mm`); expect(solta).toBeGreaterThan(0.3); expect(k.mordida!.entraMm).toBeLessThan(0.02); expect(k.mordidaBaixouMm).toBeGreaterThan(0.3); expect(k.avisos.join(" ")).toMatch(/baixar a coroa/);
  }, 60_000);
  it("mede o espaço antes de desenhar", () => { const b = boca([26], { coto: { alturaMm: 8 } }), e = espacoSobreOPreparo(apoioDoPreparo(b.t, b.s, 26).alvo, baixo, CIMA); console.log(`MEDIDA espaço sobre preparo alto: ${e.menorMm.toFixed(2)} mm`); expect(e.menorMm).toBeLessThan(2); });
  it("canino mais ou menos pontudo muda só a ponta", () => { const alt = (x: number) => { const { k } = fazer(13, { pontaMm: x }); let m = Infinity; for (let i = 0; i < k.malha.pos.length / 3; i++) m = Math.min(m, k.malha.pos[i * 3 + 2]!); return { m, k }; }, a = alt(0), b = alt(0.5), c = alt(-0.5); console.log(`MEDIDA ponta do canino: +0,5 pedido, ${(a.m - b.m).toFixed(2)} feito; -0,5 pedido, ${(a.m - c.m).toFixed(2)} feito`); expect(a.m - b.m).toBeCloseTo(0.5, 1); expect(a.m - c.m).toBeLessThan(-0.2); expect(b.k.prova.situacao).toBe("ENCAIXA"); expect(() => fazer(21, { pontaMm: 0.5 })).toThrow(/canino/); }, 60_000);
});

describe("implante", () => {
  const b = boca([26]), pilar = montarTopologia(b.cotos[0]!.pos), a = apoioDoPilar({ pos: Float64Array.from(pilar.vert), idx: Int32Array.from(pilar.idx) }, b.cotos[0]!.margem, "pilar inventado"), c = proporCoroa(b.t, b.s, 26, P);
  it("sobre o pilar, com o furo do parafuso atravessando", () => { const k = coroaSobreApoio(c, a, L, { ...op, eixo: CIMA, canalMm: 2.4, oposta: { alvo: baixo, espacoMm: 0.02 } }, b); console.log(`MEDIDA implante: ${k.situacao}, folga ${k.prova.folga.p50Mm.toFixed(3)} mm, volume ${volume(k.malha).toFixed(0)} mm3`); expect(solido(k.malha)).toEqual({ fechado: true, furos: 1 }); expect(k.prova.situacao).toBe("ENCAIXA"); expect(cruzamentosDaMalha(k.malha.pos, k.malha.idx).total).toBe(0); }, 60_000);
  it("furo só em implante, e pilar sem origem é recusado", () => { expect(() => coroaSobreApoio(c, apoioDoPreparo(b.t, b.s, 26), L, { ...op, canalMm: 2 })).toThrow(/implante/); expect(() => apoioDoPilar({ pos: a.alvo.pos, idx: a.alvo.idx }, a.linha, " ")).toThrow(/de onde veio/); });
});

const M = await import("manifold-3d" as string).catch(() => null);
describe.skipIf(!M)("ponte de três dentes (precisa de manifold-3d)", () => {
  it("um sólido só, contato mantido, união medida e base sem apertar a gengiva", async () => {
    const api = await M.default(); api.setup(); const b = boca([13, 15], { faltam: [14] }), props = [15, 14, 13].map((f) => proporCoroa(b.t, b.s, f, { ...P, preparado: f !== 14, ignorar: [13, 15].filter((x) => x !== f) })), v = repartirVao(props as [never, never, never]), [p15, p14, p13] = v.pecas, coroas = [p15, p13].map((c) => coroaSobreApoio(c, apoioDoPreparo(b.t, b.s, c.fdi), L, { ...op, eixo: CIMA, oposta: { alvo: baixo, espacoMm: 0.02 } }, b)) as [never, never], gf: number[] = []; for (let i = 0; i < b.t.n; i++) if (b.s.rotulo[i] === 1) gf.push(i); const gengiva = prepararAlvo(subMalha(b.t.vert, b.t.idx, gf)), o = { uniaoAlturaMm: 5, uniaoLarguraMm: 4.4, uniaoSobeMm: 0.8, gengivaMm: 0.05, paraBorda: CIMA }, LP = { uniaoMinMm2: 16, vaoMaxMm: 9 };
    const p = montarPonte(api, coroas, p14, gengiva, LP, o); console.log(`MEDIDA ponte 13-15: uniões ${p.unioes.map((u) => u.areaMm2.toFixed(1)).join(" e ")} mm2, vão ${p.vaoMm.toFixed(1)} mm, gengiva ${p.gengivaMenorMm.toFixed(2)} mm, ${p.situacao} ${p.avisos.join(" ")}`);
    expect(solido(p.malha).fechado).toBe(true); expect(Math.min(...p.unioes.map((u) => u.areaMm2))).toBeGreaterThan(16); expect(p.gengivaMenorMm).toBeGreaterThan(0.03); expect(p.situacao).toBe("PARA_AJUSTE"); for (const k of coroas as Array<{ contatos: Array<{ folgaMm: number }> }>) for (const x of k.contatos) expect(x.folgaMm).toBeLessThan(0.06);
    const apoio15 = apoioDoPreparo(b.t, b.s, 15).alvo; let entra = 0; for (let i = 0; i < p.malha.pos.length / 3; i++) { const d = distanciaComSinal(ponto(p.malha.pos, i), apoio15, 2); if (d.face >= 0 && Math.abs(d.mm) < 1) entra = Math.max(entra, -d.mm); } expect(entra).toBeLessThan(0.02);
    const fina = montarPonte(api, coroas, p14, gengiva, LP, { ...o, uniaoAlturaMm: 3, uniaoLarguraMm: 3 }); expect(fina.situacao).toBe("REVER"); expect(fina.avisos.join(" ")).toMatch(/união/); expect(montarPonte(api, coroas, p14, gengiva, {}, o).situacao).toBe("REVER");
  }, 120_000);
});
