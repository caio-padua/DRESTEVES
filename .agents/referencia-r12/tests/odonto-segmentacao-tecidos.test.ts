import { beforeAll, describe, expect, it } from "vitest";
import { arcadaSintetica, ORDEM, pinturaSimulada } from "./apoio/arcada-sintetica";
import { distanciaPelaSuperficie, montarTopologia, pedacos } from "../lib/odonto/segmentacao-tecidos/topologia";
import { camerasClinicas, facesPorPixel, type Eixos } from "../lib/odonto/segmentacao-tecidos/vistas";
import { alinharPintura, novaEvidencia, saturacaoDaCor, somarVista } from "../lib/odonto/segmentacao-tecidos/evidencia-pintura";
import { segmentarTecidos, type Segmentacao } from "../lib/odonto/segmentacao-tecidos/segmentar";
import { compararComReferencia } from "../lib/odonto/segmentacao-tecidos/comparar";
import { distanciaEntreLinhas, margensGengivais } from "../lib/odonto/segmentacao-tecidos/margem";
import { exigirVinculo, filaDeDuvidas, marcasDoHistorico, novaRevisao, sha256, vincular } from "../lib/odonto/segmentacao-tecidos/revisao";
import { choqueEntrePecas, direcoesFaciais, pecaDoDente, recortarFace } from "../lib/odonto/segmentacao-tecidos/lente-por-dente";
import { cruzamentosDaMalha } from "../lib/odonto/autointersecao-exata";

// Malha inventada, com resposta conhecida. Os números daqui protegem o algoritmo; não são acerto em boca real.
const eixos: Eixos = { frente: [0, -1, 0], gengiva: [0, 0, 1] }, sat = saturacaoDaCor("#f2ead8"), STL = "a".repeat(64);
const a = arcadaSintetica({ passo: 0.42 }), t = montarTopologia(a.pos), cams = camerasClinicas(t, eixos, 768, 512), ids = cams.map((c) => facesPorPixel(t, c)), auto = Uint8Array.from({ length: t.n }, (_, f) => (t.centro[f * 3 + 2]! < 9 ? 2 : 1));
const evidencia = (op: (i: number) => Parameters<typeof pinturaSimulada>[3]) => { const e = novaEvidencia(t.n); cams.forEach((c, i) => somarVista(e, t, c, ids[i]!, pinturaSimulada(c, ids[i]!, a.verdade, { semente: i + 1, ...op(i) }), sat)); return e; };
let forma: Segmentacao, cheia: Segmentacao;
beforeAll(() => { forma = segmentarTecidos({ topo: t, automatico: auto, sementes: a.sementes }); cheia = segmentarTecidos({ topo: t, automatico: auto, sementes: a.sementes, pintura: evidencia((i) => ({ dx: 3 - i, dy: i - 2, ondaPx: 3 })) }); }, 60_000);

describe("vistas e pintura", () => {
  it("o triângulo do pixel é o mais próximo da câmera (o de trás nunca recebe cor)", () => {
    const f = [0, 0, 0, 1, 0, 0, 0, 0, 1], tr = [0, 5, 0, 1, 5, 0, 0, 5, 1], x = montarTopologia([...tr, ...f]), c = camerasClinicas(x, eixos, 200, 200)[0]!, v = new Set(facesPorPixel(x, c)); expect([...v].sort()).toEqual([0, 2]);
  });
  it("cada vista vale uma opinião: 10 pixels de uma vista não vencem seis vistas de um pixel", () => {
    const x = montarTopologia([0, 0, 0, 1, 0, 0, 0, 0, 1]), e = novaEvidencia(1), W = 24, H = 24, c = { id: "v", largura: W, altura: H, mvp: Array(16).fill(0), direcao: [0, -1, 0] as [number, number, number] };
    const vista = (cor: number[]) => { const q = new Int32Array(W * H), p = new Uint8Array(W * H * 4); for (let y = 6; y < 18; y++) for (let z = 6; z < 18; z++) { q[y * W + z] = 1; p.set([...cor, 255], (y * W + z) * 4); } return [q, p] as const; };
    for (const cor of [[0xe8, 0x8f, 0x9a], ...Array(6).fill([0xf2, 0xea, 0xd8])]) { const [q, p] = vista(cor); expect(somarVista(e, x, c, q, p, sat)).toBe(true); } expect(e.peso[1]! / e.peso[0]!).toBeCloseTo(6, 5);
  });
  it("pintura deslocada é realinhada", () => { const p = pinturaSimulada(cams[0]!, ids[0]!, a.verdade, { dx: 7, dy: -5 }), r = alinharPintura(ids[0]!, p, 768, 512); expect([r.dx, r.dy]).toEqual([7, -5]); expect(r.sobreposicao).toBeGreaterThan(0.99); });
  it("pintura de outra forma é recusada com motivo", () => { const e = novaEvidencia(t.n); expect(somarVista(e, t, cams[0]!, ids[0]!, pinturaSimulada(cams[0]!, ids[5]!, a.verdade), sat)).toBe(false); expect(e.recusadas[0]!.motivo).toMatch(/mesma forma/); expect(e.peso.some((x) => x > 0)).toBe(false); });
});

describe("separação", () => {
  it("só com a forma e um clique por dente", () => { const c = compararComReferencia(t, "forma", forma.rotulo, a.verdade); expect(c.acertoGengivaDente).toBeGreaterThan(0.94); expect(c.iouMedio).toBeGreaterThan(0.85); expect(forma.dentes).toEqual([...ORDEM].sort((x, y) => x - y)); });
  it("com pintura errada na borda e deslocada, passa de 97% e melhora a forma sozinha", () => { const c = compararComReferencia(t, "cheia", cheia.rotulo, a.verdade), f = compararComReferencia(t, "forma", forma.rotulo, a.verdade); expect(c.acertoGengivaDente).toBeGreaterThan(0.97); expect(c.iouMedio).toBeGreaterThan(Math.max(0.92, f.iouMedio)); expect(c.cervicalIou!).toBeGreaterThan(0.4); });
  it("cervical só onde a retração existe (13 e 23), nunca sem ser vista", () => { const m = new Map<number, number>(); cheia.rotulo.forEach((r, f) => { if (r > 100) m.set(r - 100, (m.get(r - 100) ?? 0) + t.area[f]!); }); expect([...m].filter(([, x]) => x > 1).map(([d]) => d).sort()).toEqual([13, 23]); expect(forma.rotulo.some((r) => r > 100)).toBe(false); });
  it("um borrão errado em uma vista não vence as outras e fica marcado como dúvida", () => {
    const c = cams[0]!, q = ids[0]!, alvo = a.sementes.find((s) => s.fdi === 22)!; let k = -1, dm = Infinity; q.forEach((f, i) => { if (f) { const d = Math.hypot(...[0, 1, 2].map((j) => t.centro[(f - 1) * 3 + j]! - alvo.ponto[j]!)); if (d < dm) { dm = d; k = i; } } }); const b = { x: k % c.largura, y: Math.floor(k / c.largura), r: 14 };
    const s = segmentarTecidos({ topo: t, automatico: auto, sementes: a.sementes, pintura: evidencia((i) => (i === 0 ? { borrao: b } : {})) }), dentro = [...new Set(q.filter((_, i) => Math.hypot((i % c.largura) - b.x, Math.floor(i / c.largura) - b.y) < b.r * 0.7))].filter(Boolean).map((f) => f - 1);
    expect(dentro.length).toBeGreaterThan(20); expect(dentro.filter((f) => s.dente[f] === 22).length / dentro.length).toBeGreaterThan(0.95); expect(dentro.filter((f) => s.confianca[f]! < 0.6).length / dentro.length).toBeGreaterThan(0.9);
  });
  it("a correção humana fica travada depois de nova pintura", () => {
    const m = distanciaPelaSuperficie(t, [ids[0]![Math.round(256) * 768 + 384]! - 1], 1.5), humano = new Uint8Array(t.n); let n = 0; m.forEach((d, f) => { if (d <= 1.5) { humano[f] = 1; n++; } }); const s = segmentarTecidos({ topo: t, automatico: auto, sementes: a.sementes, pintura: evidencia(() => ({})), humano });
    expect(n).toBeGreaterThan(5); humano.forEach((h, f) => { if (h) { expect(s.rotulo[f]).toBe(1); expect(s.confianca[f]).toBe(1); } });
  });
  it("mesma entrada, mesmo resultado", () => { expect(sha256(segmentarTecidos({ topo: t, automatico: auto, sementes: a.sementes }).rotulo)).toBe(sha256(forma.rotulo)); });
  it("clique esquecido: avisa que há dentes juntos", () => { const s = segmentarTecidos({ topo: t, automatico: auto, sementes: a.sementes.filter((x) => x.fdi !== 21) }); expect(s.avisos.join()).toMatch(/dois dentes juntos/); });
  it("recusa marca de outro STL, dente inválido e cliques repetidos", () => { expect(() => segmentarTecidos({ topo: t, automatico: new Uint8Array(5) })).toThrow(/outro arquivo/); expect(() => segmentarTecidos({ topo: t, sementes: [{ fdi: 19, ponto: a.sementes[0]!.ponto }] })).toThrow(/inválido/); expect(() => segmentarTecidos({ topo: t, sementes: [a.sementes[0]!, a.sementes[0]!] })).toThrow(/dois cliques/); });
});

describe("margem, revisão e peça", () => {
  it("margem contínua por dente perto da verdadeira", () => {
    const m = margensGengivais(t, cheia); expect(m).toHaveLength(12); const v = { ...cheia, rotulo: a.verdade, dente: a.verdade.map((r) => (r > 100 ? r - 100 : r > 1 ? r : 0)) }, ref = margensGengivais(t, v);
    for (const x of m) { const d = distanciaEntreLinhas(x.pontos, ref.find((y) => y.fdi === x.fdi)!.pontos, false); expect(d.mediaMm).toBeLessThan(0.6); }
  });
  it("fila mostra só uma parte pequena da arcada", () => { const q = filaDeDuvidas(t, cheia), tot = t.area.reduce((x, y) => x + y, 0); expect(q.length).toBeGreaterThan(0); expect(q.reduce((x, d) => x + d.areaMm2, 0) / tot).toBeLessThan(0.2); });
  it("revisões encadeadas; alteração no histórico e STL trocado são recusados", () => {
    const r1 = novaRevisao([], STL, 10, [{ faces: [1, 2], rotulo: 21 }], "teste", new Date(0)), r2 = novaRevisao([r1], STL, 10, [{ faces: [2], rotulo: 0 }, { faces: [3], rotulo: 121 }], "teste", new Date(1)); expect([...marcasDoHistorico([r1, r2], STL, 10)]).toEqual([0, 21, 0, 121, 0, 0, 0, 0, 0, 0]);
    expect(() => marcasDoHistorico([{ ...r1, correcoes: [{ faces: [1], rotulo: 11 }] }, r2], STL, 10)).toThrow(/alterada/); expect(() => marcasDoHistorico([r2], STL, 10)).toThrow(/quebrado/); expect(() => marcasDoHistorico([r1], "b".repeat(64), 10)).toThrow(/outro STL/);
  });
  it("receita sem o vínculo da revisão atual não vira lente", () => { const v = vincular(STL, cheia, []); expect(() => exigirVinculo(null, v)).toThrow(); expect(() => exigirVinculo({ ...v, segmentacaoSha256: "x" }, v)).toThrow(/outra revisão/); expect(() => exigirVinculo(v, v)).not.toThrow(); });
  it("cada peça sai fechada, sem cruzamento e sem invadir a vizinha; a reprovada não tem STL", () => {
    const v = vincular(STL, cheia, []), dir = direcoesFaciais(t, cheia, eixos), p = [12, 11, 21, 22, 13, 24].map((fdi) => pecaDoDente(recortarFace(t, cheia, fdi, { eixos }, dir), { ...v, fdi, espessuraCervicalMm: 0.3, espessuraMeioMm: 0.5, espessuraIncisalMm: 0.6 }, v)), ok = p.filter((x) => x.ok); expect(ok.length).toBeGreaterThanOrEqual(3);
    for (const x of p) { if (x.ok) expect(cruzamentosDaMalha(x.fechada!.pos, x.fechada!.idx).total).toBe(0); else { expect(x.stl).toBeNull(); expect(x.motivo).toBeTruthy(); } }
    for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) expect(choqueEntrePecas(ok[i]!, ok[j]!)).toBe(0);
  }, 60_000);
  it("recorte é um pedaço só, dentro do dente", () => {
    const r = recortarFace(t, cheia, 11, { eixos }), em = new Set(r.faces); expect(pedacos(t, (f) => em.has(f))).toHaveLength(1); expect(r.faces.every((f) => cheia.dente[f] === 11)).toBe(true);
  });
});
