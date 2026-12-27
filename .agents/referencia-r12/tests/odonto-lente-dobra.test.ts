// Dobra da camada externa da lente. TUDO aqui é superfície matemática de ensaio: nenhum dente real, nenhuma medida clínica.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { arvoreDeFaces, cruzamentosDaMalha, lado3 } from "../lib/odonto/autointersecao-exata";
import { construirCamadaExterna, distanciaDaMalha, fecharLente, normaisPorArea } from "../lib/odonto/camada-externa";
import { diagnosticarDobra } from "../lib/odonto/diagnostico-dobra";
import { analisarIntegridade } from "../lib/odonto/integridade-malha";
import { exigirMarcacaoDoStl, REFERENCIAL_STL, travaAutointersecao } from "../lib/odonto/travas-lente";

function superficie(sulco: (x: number, y: number) => number, nx = 57, ny = 66) {
  const pos: number[] = [], idx: number[] = [], v = (i: number, j: number) => j * (nx + 1) + i;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = -4.25 + 8.5 * i / nx, y = 10 * j / ny; pos.push(x, y, 1.2 - 0.07 * x * x - 0.012 * (y - 5) ** 2 - sulco(x, y)); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) idx.push(v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j), v(i + 1, j + 1), v(i, j + 1));
  return { pos, idx };
}
const sulco = (larg: number, prof: number, y0 = 2, y1 = 8) => superficie((x, y) => prof * Math.exp(-(((x - 0.7 - 0.05 * y) / larg) ** 2)) * (y > y0 && y < y1 ? 1 : Math.exp(-((y < y0 ? y - y0 : y - y1) ** 2) * 4)));
const simples = (m: { pos: number[]; idx: number[] }, e: number) => { const n = normaisPorArea(m.pos, m.idx); return Float64Array.from(m.pos, (p, i) => p + n[i]! * e); };
const soup = (m: { pos: ArrayLike<number>; idx: ArrayLike<number> }) => Float64Array.from({ length: m.idx.length * 3 }, (_, i) => m.pos[m.idx[Math.floor(i / 3)]! * 3 + i % 3]!);
/** Quantas vezes um raio que sai da face interna pela normal encontra a camada externa. */
function encontros(m: { pos: number[]; idx: number[] }, ext: Float64Array, f: number): number[] {
  const P = (q: ArrayLike<number>, k: number) => [0, 1, 2].map((c) => q[m.idx[k]! * 3 + c]!), sub = (a: number[], b: number[]) => a.map((x, i) => x - b[i]!), cr = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!], d = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);
  const [a, b, c] = [P(m.pos, f * 3), P(m.pos, f * 3 + 1), P(m.pos, f * 3 + 2)], o = a.map((x, i) => (x + b[i]! + c[i]!) / 3), nn = cr(sub(b, a), sub(c, a)), l = Math.hypot(...nn), dir = nn.map((x) => x / l), r: number[] = [];
  for (let g = 0; g < m.idx.length; g += 3) { const A = P(ext, g), e1 = sub(P(ext, g + 1), A), e2 = sub(P(ext, g + 2), A), h = cr(dir, e2), det = d(e1, h); if (Math.abs(det) < 1e-14) continue; const s = sub(o, A), u = d(s, h) / det, q = cr(s, e1), v = d(dir, q) / det, t = d(e2, q) / det; if (u >= 0 && v >= 0 && u + v <= 1 && t > 1e-9) r.push(t); }
  return r.sort((x, y) => x - y);
}

describe("autointerseção exata", () => {
  const T = (...p: number[][]) => p.flat();
  it("sinal exato onde a conta comum se perde", () => {
    const a = [0.1, 0.1, 0.1], b = [0.2, 0.2, 0.2], c = [0.3, 0.7, 0.9]; expect(lado3(a as any, b as any, c as any, [0.4, 0.4, 0.4])).toBe(0);
    expect(lado3([0, 0, 0], [1, 0, 0], [0, 1, 0], [1e8, 1e8, 1e-300])).toBe(-lado3([0, 0, 0], [1, 0, 0], [0, 1, 0], [1e8, 1e8, -1e-300]));
    expect(lado3([0, 0, 0], [1, 0, 0], [0, 1, 0], [1e8, 1e8, 1e-300])).not.toBe(0);
  });
  it.each<[string, number[], number[], number]>([
    ["atravessa", T([0, 0, 0], [4, 0, 0], [0, 4, 0], [1, 1, -1], [1, 1, 1], [3, 3, 1]), [0, 1, 2, 3, 4, 5], 1],
    ["encosta num ponto", T([0, 0, 0], [4, 0, 0], [0, 4, 0], [1, 1, 0], [1, 1, 1], [2, 2, 1]), [0, 1, 2, 3, 4, 5], 1],
    ["paralelas a 1e-12 mm", T([0, 0, 0], [4, 0, 0], [0, 4, 0], [0, 0, 1e-12], [4, 0, 1e-12], [0, 4, 1e-12]), [0, 1, 2, 3, 4, 5], 0],
    ["mesmo plano, uma dentro da outra", T([0, 0, 0], [9, 0, 0], [0, 9, 0], [1, 1, 0], [2, 1, 0], [1, 2, 0]), [0, 1, 2, 3, 4, 5], 1],
    ["vizinhas por aresta", T([0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0.3]), [0, 1, 2, 1, 3, 2], 0],
    ["dobrada sobre a vizinha", T([0, 0, 0], [1, 0, 0], [0, 1, 0], [0.2, 0.2, 0]), [0, 1, 2, 1, 3, 2], 1],
    ["só o vértice em comum", T([0, 0, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 1], [0, -1, 1]), [0, 1, 2, 0, 3, 4], 0],
    ["vértice em comum e atravessa", T([0, 0, 0], [4, 0, 0], [0, 4, 0], [1, 1, -1], [1, 1, 1]), [0, 1, 2, 0, 3, 4], 1],
  ])("%s", (_n, pos, idx, total) => { expect(cruzamentosDaMalha(pos, idx).total).toBe(total); });
  it("face sem área é apontada", () => { expect(cruzamentosDaMalha([0, 0, 0, 1, 1, 1, 2, 2, 2], [0, 1, 2])).toMatchObject({ total: 0, degeneradas: 1 }); });
  it("a árvore acha os mesmos pares que a comparação de todos contra todos", () => {
    const m = superficie((x) => 1.2 * Math.exp(-((x / 0.6) ** 2)), 18, 3), f = fecharLente(m.pos, simples(m, 1.5), m.idx), n = f.idx.length / 3; let todos = 0;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) todos += cruzamentosDaMalha(f.pos, [...f.idx.subarray(a * 3, a * 3 + 3), ...f.idx.subarray(b * 3, b * 3 + 3)]).total;
    expect(todos).toBeGreaterThan(0); expect(cruzamentosDaMalha(f.pos, f.idx).total).toBe(todos);
  });
});
describe("dobra: reprodução e correção (receita de 0,50 mm)", () => {
  const fundo = sulco(0.2, 0.6);
  it("a conta atual (p + normal * e) dobra num sulco estreito, continua 'fechada' e dá três encontros no raio", () => {
    const ext = simples(fundo, 0.5), m = fecharLente(fundo.pos, ext, fundo.idx), nf = fundo.idx.length / 3; expect(analisarIntegridade(soup(m)).fechada).toBe(true);
    const t = travaAutointersecao(m.pos, m.idx, m.camadaDaFace); expect(t.medidaPermitida).toBe(false); expect(t.cruzamentos.internoExterno).toBeGreaterThan(0);
    const raios = [...t.cruzamentos.faces].filter((f) => f >= nf && f < nf * 2).slice(0, 120).map((f) => encontros(fundo, ext, f - nf)), tres = raios.filter((r) => r.length === 3 && r[0]! < 0.2 && Math.abs(r[1]! - 0.5) < 0.1); expect(tres.length).toBeGreaterThan(0);
    console.log("ENSAIO", JSON.stringify({ cruzamentos: t.cruzamentos.total, internoExterno: t.cruzamentos.internoExterno, raiosTestados: raios.length, comTresEncontros: raios.filter((r) => r.length === 3).length, exemploMm: tres.sort((a, b) => a[0]! - b[0]!)[0]!.map((x) => +x.toFixed(4)) }));
  });
  it("superfície sem defeito fica idêntica, número por número", () => { for (const m of [superficie(() => 0), sulco(0.6, 0.15)]) { const r = construirCamadaExterna(m.pos, m.idx, 0.5); expect(r).toMatchObject({ ok: true, verticesMovidos: 0 }); expect(Array.from(r.externa)).toEqual(Array.from(simples(m, 0.5))); } });
  it("sulco médio: sem cruzamento, fechada, nunca abaixo da receita, e fora da região nada muda", () => {
    const m = sulco(0.3, 0.4), r = construirCamadaExterna(m.pos, m.idx, 0.5), s = simples(m, 0.5), arv = arvoreDeFaces(m.pos, m.idx); expect(r.antes.total).toBeGreaterThan(0); expect(r).toMatchObject({ ok: true, motivo: null }); expect(r.depois.total).toBe(0);
    expect(analisarIntegridade(soup(r.malha)).fechada).toBe(true); expect(travaAutointersecao(r.malha.pos, r.malha.idx).medidaPermitida).toBe(true); let iguais = 0;
    for (let i = 0; i < s.length; i += 3) { expect(distanciaDaMalha([r.externa[i]!, r.externa[i + 1]!, r.externa[i + 2]!], m.pos, m.idx, arv)).toBeGreaterThan(0.489); if (r.externa[i] === s[i] && r.externa[i + 2] === s[i + 2]) iguais++; } expect(iguais).toBe(m.pos.length / 3 - r.verticesMovidos);
  });
  it("sulco fundo: a dobra some, mas o excesso de espessura reprova até alguém decidir", () => { const r = construirCamadaExterna(fundo.pos, fundo.idx, 0.5); expect(r.depois.total).toBe(0); expect(r.ok).toBe(false); expect(r.motivo).toMatch(/mais grossa/); expect(construirCamadaExterna(fundo.pos, fundo.idx, 0.5, { excessoMaxMm: 0.6 }).ok).toBe(true); });
  it("receita variável por vértice (0,30 a 0,60 mm)", () => { const m = sulco(0.3, 0.4), e = Float64Array.from({ length: m.pos.length / 3 }, (_, i) => 0.3 + 0.03 * m.pos[i * 3 + 1]!), r = construirCamadaExterna(m.pos, m.idx, e); expect(r.ok).toBe(true); expect(r.depois.total).toBe(0); });
  it("sulco que chega ao corte", () => { const m = sulco(0.3, 0.4, -5, 20), r = construirCamadaExterna(m.pos, m.idx, 0.5); expect(r.antes.total).toBeGreaterThan(0); expect(r.depois.total).toBe(0); });
  it("ruído de escaneamento de 0,02 mm não vira dobra na saída", () => { let s = 7; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647 - 0.5) * 0.04, m = superficie(rnd), r = construirCamadaExterna(m.pos, m.idx, 0.5); expect(r.depois.total).toBe(0); expect(r.menorDistanciaMm).toBeGreaterThan(0.489); });
  it("camada interna já cruzada é recusada antes de qualquer conta", () => { const m = superficie(() => 0, 10, 10), p = [...m.pos]; const i = 60 * 3; p[i] = p[i]! + 3; expect(construirCamadaExterna(p, m.idx, 0.5)).toMatchObject({ ok: false, motivo: expect.stringContaining("camada interna") }); });
  it("diagnóstico separa sulco no meio do dente de defeito no corte", () => {
    const meio = diagnosticarDobra(fundo.pos, simples(fundo, 0.5), fundo.idx); expect(meio.total).toBeGreaterThan(0); expect(meio.porCausa.perto_do_corte).toBe(0);
    const corte = sulco(0.2, 0.6, -5, 20); expect(diagnosticarDobra(corte.pos, simples(corte, 0.5), corte.idx).porCausa.perto_do_corte).toBeGreaterThan(0);
  });
});
describe("marcação presa ao STL", () => {
  const stl = Buffer.from("stl de ensaio"), sha = createHash("sha256").update(stl).digest("hex"), ok = { stlSha256: sha, referencial: REFERENCIAL_STL, meioX: 0.3 };
  it("aceita só o mesmo arquivo, no referencial original", () => {
    expect(exigirMarcacaoDoStl(ok, stl)).toBe(ok); expect(() => exigirMarcacaoDoStl(ok, Buffer.from("outro"))).toThrow(/outro STL/); expect(() => exigirMarcacaoDoStl({ ...ok, referencial: "centralizado" }, stl)).toThrow(/coordenadas/);
    expect(() => exigirMarcacaoDoStl(null, stl)).toThrow(/ausente/); expect(() => exigirMarcacaoDoStl({ meioX: 0.3 } as Partial<typeof ok>, stl)).toThrow(/outro STL/);
  });
});
