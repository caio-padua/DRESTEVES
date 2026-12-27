import { beforeAll, describe, expect, it } from "vitest";
import { arcadaSintetica, ORDEM, pinturaSimulada } from "./apoio/arcada-sintetica";
import { montarTopologia } from "../lib/odonto/segmentacao-tecidos/topologia";
import { EIXOS_SUPERIOR } from "../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { camerasClinicas, facesPorPixel } from "../lib/odonto/segmentacao-tecidos/vistas";
import { denteDoRotulo, segmentarTecidos } from "../lib/odonto/segmentacao-tecidos/segmentar";
import { novaEvidencia, saturacaoDaCor, somarVista } from "../lib/odonto/segmentacao-tecidos/evidencia-pintura";
import { retalhosPorVinco, vistaNumerada, type Retalhos } from "../lib/odonto/segmentacao-tecidos/retalhos";
import { batizar } from "../lib/odonto/segmentacao-tecidos/batizar";
import { conferirResposta, hashDoPedido, juntarVotos, pedidoDeBatismo, type Nome, type PedidoBatismo, type RespostaBatismo } from "../lib/odonto/segmentacao-tecidos/batismo";

// As IAs aqui são simuladas a partir da resposta certa, com erro proposital. Isto prova o programa, não prova que uma IA real acerta.
const a = arcadaSintetica({ passo: 0.42 }), t = montarTopologia(a.pos), certo = (f: number) => denteDoRotulo(a.verdade[f]!) || 1; let r: Retalhos, p: PedidoBatismo, nomes: Map<number, Nome>, visiveis: number[];
beforeAll(() => {
  r = retalhosPorVinco(t); const m = new Map<number, Map<number, number>>(); for (let f = 0; f < t.n; f++) { const q = m.get(r.deFace[f]!) ?? new Map<number, number>(); q.set(certo(f), (q.get(certo(f)) ?? 0) + t.area[f]!); m.set(r.deFace[f]!, q); }
  nomes = new Map([...m].map(([i, q]) => { const o = [...q].sort((x, y) => y[1] - x[1])[0]!; return [i, o[1] / r.areaMm2[i]! > 0.85 ? o[0] : "misto"] as [number, Nome]; })); const v = camerasClinicas(t, EIXOS_SUPERIOR, 1152, 768).map((c) => vistaNumerada(t, r, c)); visiveis = [...new Set(v.flatMap((x) => x.numeros))]; p = pedidoDeBatismo("a".repeat(64), r, "superior", v);
}, 60_000);
const ia = (provedor: string, muda: (i: number, n: Nome) => Nome = (_, n) => n): RespostaBatismo => ({ provedor, modelo: "simulado", pedidoSha256: hashDoPedido(p), votos: visiveis.map((i) => ({ retalho: i, nome: muda(i, nomes.get(i)!) })) }), juntar = (x: RespostaBatismo[]) => juntarVotos(t, r, p, x, EIXOS_SUPERIOR);

describe("retalhos por vinco", () => { it("cobrem a arcada inteira, cada um num pedaço, e quase nunca misturam dois tecidos", () => { expect(r.deFace.every((x) => x >= 1 && x <= r.total)).toBe(true); let puro = 0; const m = new Map<string, number>(); for (let f = 0; f < t.n; f++) { const k = `${r.deFace[f]} ${certo(f)}`; m.set(k, (m.get(k) ?? 0) + t.area[f]!); } const maior = new Map<string, number>(); for (const [k, v] of m) { const i = k.split(" ")[0]!; maior.set(i, Math.max(maior.get(i) ?? 0, v)); } for (const v of maior.values()) puro += v; expect(puro / t.area.reduce((x, y) => x + y, 0)).toBeGreaterThan(0.93); expect(retalhosPorVinco(t).sha256).toBe(r.sha256); }, 30_000); });
describe("votos", () => {
  it("a mesma IA três vezes não vale três votos", () => expect(() => juntar([ia("ia1"), ia("IA1 "), ia("ia1")])).toThrow("um voto"));
  it("resposta de outro pedido é recusada", () => expect(() => conferirResposta(p, { ...ia("x"), pedidoSha256: "0".repeat(64) })).toThrow("outro pedido"));
  it("dente 99, dente de baixo na arcada de cima e retalho inexistente não contam", () => { const x = conferirResposta(p, { ...ia("x"), votos: [{ retalho: visiveis[0]!, nome: 99 }, { retalho: visiveis[1]!, nome: 41 }, { retalho: 99999, nome: 11 }, { retalho: visiveis[2]!, nome: 11 }] }); expect(x.votos.size).toBe(1); expect(x.recusados.length).toBe(3); });
  it("três IAs em desacordo: ninguém vence, vai para a pessoa", () => { const q = visiveis.find((i) => nomes.get(i) === 11)!, j = juntar([ia("a", (i, n) => (i === q ? 11 : n)), ia("b", (i, n) => (i === q ? 21 : n)), ia("c", (i, n) => (i === q ? 1 : n))]); expect(j.consenso[q - 1]!.estado).toBe("conflito"); expect(j.paraConferir).toContain(q); });
  it("três IAs concordando no lado trocado são barradas pela geometria", () => { const troca = (_: number, n: Nome): Nome => (typeof n === "number" && n > 1 ? (n < 20 ? n + 10 : n - 10) : n), j = juntar([ia("a", troca), ia("b", troca), ia("c", troca)]); expect(j.sementes).toEqual([]); expect(j.avisos.join()).toContain("lado trocado"); });
});
describe("batismo no lugar do clique por dente", () => {
  let s = 5; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647, erra = (_: number, n: Nome): Nome => (sorte() < 0.12 ? ([1, 11, 23, null] as Nome[])[Math.floor(sorte() * 4)]! : n);
  it("com 12% de erro em cada IA, as pistas caem nos 12 dentes certos e a separação iguala a feita com cliques", () => {
    const j = juntar([ia("a", erra), ia("b", erra), ia("c", erra)]); expect(j.sementes.map((x) => x.fdi).sort()).toEqual([...ORDEM].sort()); const cams = camerasClinicas(t, EIXOS_SUPERIOR, 768, 512), e = novaEvidencia(t.n), sat = saturacaoDaCor("#f2ead8"); cams.forEach((c, i) => { const q = facesPorPixel(t, c); somarVista(e, t, c, q, pinturaSimulada(c, q, a.verdade, { semente: i + 1, ondaPx: 3 }), sat); });
    const erro = (x: { dente: Uint8Array }) => { let q = 0, tot = 0; for (let f = 0; f < t.n; f++) { tot += t.area[f]!; if ((x.dente[f] || 1) !== certo(f)) q += t.area[f]!; } return (100 * q) / tot; }, clique = erro(segmentarTecidos({ topo: t, sementes: a.sementes, pintura: e })), batismo = erro(segmentarTecidos({ topo: t, sementes: j.sementes, nomes: j.nomes, pintura: e })), semPintura = erro(segmentarTecidos({ topo: t, sementes: j.sementes, nomes: j.nomes, pintura: j.evidencia })); console.log(`MEDIDA área com nome errado: cliques ${clique.toFixed(2)}%, batismo ${batismo.toFixed(2)}%, batismo sem pintura ${semPintura.toFixed(2)}%; para conferir ${j.paraConferir.length} de ${r.total}`);
    expect(batismo).toBeLessThan(clique + 0.5); expect(semPintura).toBeLessThan(8);
  }, 120_000);
  it("a marca humana vence o acordo das três IAs", () => { const q = visiveis.find((i) => nomes.get(i) === 11)!, h = new Uint8Array(t.n); for (let f = 0; f < t.n; f++) if (r.deFace[f] === q && f !== r.miolo[q]) h[f] = 1; const x = batizar(t, r, p, [ia("a"), ia("b"), ia("c")], EIXOS_SUPERIOR, { humano: h }).separacao; for (let f = 0; f < t.n; f++) if (h[f]) expect(x.rotulo[f]).toBe(1); }, 120_000);
});
