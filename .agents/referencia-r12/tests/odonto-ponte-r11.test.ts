// R11: forma de antes do preparo, contato completado e união da ponte. Malha inventada; mede o algoritmo, não o acerto clínico.
import { describe, expect, it } from "vitest";
import { arcadaDeBaixo, bocaComCotos } from "./apoio/coto-sintetico";
import { montarTopologia } from "../lib/odonto/segmentacao-tecidos/topologia";
import { EIXOS_SUPERIOR, segmentacaoDosRotulos } from "../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { distanciaComSinal, ponto, prepararAlvo, subMalha, type Malha, type V3 } from "../lib/odonto/encaixe/geometria";
import { completarDente, proporCoroa } from "../lib/odonto/coroa-proposta/proposta";
import { apoioDoPreparo, coroaSobreApoio, soldar, volume } from "../lib/odonto/coroa-proposta/por-dentro";
import { medirMordida } from "../lib/odonto/coroa-proposta/mordida";
import { montarPonte, prepararSuspenso, repartirVao } from "../lib/odonto/coroa-proposta/ponte";

const CIMA: V3 = [0, 0, -1], P = { eixos: EIXOS_SUPERIOR, contatoMm: 0.02 }, op = { paraBorda: CIMA, eixo: CIMA, folgaMm: 0.05, folgaBordaMm: 0.01, faixaBordaMm: 0.8 };
const boca = (f: number[], o: Parameters<typeof bocaComCotos>[1] = {}) => { const b = bocaComCotos(f, o); return { t: montarTopologia(b.pos), s: segmentacaoDosRotulos(b.rotulos) }; };
const dente = (b: ReturnType<typeof boca>, fdi: number) => subMalha(b.t.vert, b.t.idx, [...b.s.rotulo.keys()].filter((i) => b.s.rotulo[i] === fdi));
const alvoDe = (pos: Float32Array) => { const t = montarTopologia(pos); return prepararAlvo({ pos: Float64Array.from(t.vert), idx: Int32Array.from(t.idx) }); };
const fechado = (m: Malha) => { const v = new Map<string, number>(); for (let f = 0; f < m.idx.length; f += 3) for (let k = 0; k < 3; k++) { const a = m.idx[f + k]!, b = m.idx[f + ((k + 1) % 3)]!, c = `${Math.min(a, b)}-${Math.max(a, b)}`; v.set(c, (v.get(c) ?? 0) + (a < b ? 1 : -1)); } return [...v.values()].every((x) => x === 0); };

describe("forma de antes do preparo", () => {
  const inteira = boca([]), preparada = boca([26]), antes = dente(inteira, 26);
  it("devolve o próprio dente, no mesmo lugar", () => {
    const c = proporCoroa(preparada.t, preparada.s, 26, { ...P, preparado: true, antes }), real = prepararAlvo(antes), d: number[] = []; for (let i = 0; i < c.malha.pos.length / 3; i++) if (c.copiado[i]) d.push(Math.abs(distanciaComSinal(ponto(c.malha.pos, i), real).mm)); d.sort((a, b) => a - b);
    console.log(`MEDIDA antes do preparo 26: diferença central ${d[d.length >> 1]!.toFixed(4)} mm, 95% ${d[Math.floor(d.length * 0.95)]!.toFixed(4)} mm`); expect(c.origem).toBe("antes_do_preparo"); expect(c.esticouLarguraPct).toBe(0); expect(d[Math.floor(d.length * 0.95)]!).toBeLessThan(0.03); for (const x of c.contatos) expect(x.folgaMm).toBeGreaterThan(-0.02);
  });
  it("só vale para dente preparado", () => { expect(() => proporCoroa(inteira.t, inteira.s, 26, { ...P, antes })).toThrow(/preparado/); });
  it("fecha um dente escaneado aberto num sólido, com a normal para fora", () => { const m = completarDente(antes, [1, 0, 0], CIMA).malha; expect(fechado(soldar(m))).toBe(true); expect(volume(m)).toBeGreaterThan(0); });
});

const M = await import("manifold-3d" as string).catch(() => null);
describe.skipIf(!M)("união e dente suspenso (precisa de manifold-3d)", () => {
  it("dente suspenso não toca a outra arcada, e a união não entra na gengiva", async () => {
    const api = await M.default(); api.setup(); const baixo = alvoDe(arcadaDeBaixo(0)), b = boca([13, 15], { faltam: [14] }), props = [15, 14, 13].map((f) => proporCoroa(b.t, b.s, f, { ...P, preparado: f !== 14, ignorar: [13, 15].filter((x) => x !== f) })), [p15, p14, p13] = repartirVao(props as [never, never, never]).pecas, coroas = [p15, p13].map((c) => coroaSobreApoio(c, apoioDoPreparo(b.t, b.s, c.fdi), { perfil: "teste" } as never, { ...op, oposta: { alvo: baixo, espacoMm: 0.02 } }, b)) as [never, never], gf = [...b.s.rotulo.keys()].filter((i) => b.s.rotulo[i] === 1), gengiva = prepararAlvo(subMalha(b.t.vert, b.t.idx, gf));
    const sus = prepararSuspenso(p14, coroas.map((c: { malha: Malha }) => c.malha), CIMA, { afinarPct: 20, sobreporMm: 0.3, oposta: { alvo: baixo, espacoMm: 0.03 } }), o = { uniaoAlturaMm: 4.6, uniaoLarguraMm: 4, gengivaMm: 0.05, paraBorda: CIMA }, solta = montarPonte(api, coroas, p14, gengiva, {}, o), cheia = montarPonte(api, coroas, sus.proposta, gengiva, {}, { ...o, uniaoSobeMm: 0.8, sobreporMm: 0.3 }), area = (p: typeof solta) => Math.min(...p.unioes.map((u) => u.areaMm2));
    // pontos da ponte entre as duas coroas, abaixo do meio do dente suspenso
    let menor = Infinity; const y0 = sus.proposta.meio, u = sus.proposta.aoLongo; for (let i = 0; i < cheia.malha.pos.length / 3; i++) { const p = ponto(cheia.malha.pos, i), k = Math.abs((p[0] - y0[0]) * u[0] + (p[1] - y0[1]) * u[1] + (p[2] - y0[2]) * u[2]); if (k > sus.proposta.medida.larguraMm / 2 - 0.4) continue; menor = Math.min(menor, distanciaComSinal(p, gengiva, 3).mm); }
    console.log(`MEDIDA união: ${area(solta).toFixed(1)} -> ${area(cheia).toFixed(1)} mm2, gengiva ${menor.toFixed(3)} mm, mordida ${medirMordida(cheia.malha, baixo, CIMA).entraMm.toFixed(3)} mm`); expect(fechado(cheia.malha)).toBe(true); expect(area(cheia)).toBeGreaterThan(8); expect(menor).toBeGreaterThan(0.02); expect(medirMordida(sus.proposta.malha, baixo, CIMA).entraMm).toBeLessThan(0.03);
    expect(() => prepararSuspenso(p14, coroas.map((c: { malha: Malha }) => c.malha), CIMA, { afinarPct: 80 })).toThrow(/Afinar/);
  }, 120_000);
});
