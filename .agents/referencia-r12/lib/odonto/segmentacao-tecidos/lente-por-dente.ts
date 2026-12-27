// Da separação para a peça: recorte limpo da face de cada dente e um STL fechado por dente. Vale para qualquer dente, sem coordenada fixa.
// O contorno do recorte é alisado antes da lente: contorno serrilhado é onde a espessura medida perde o sentido e onde nascem os cruzamentos.
import { construirCamadaExterna, distanciaDaMalha, fecharLente } from "../camada-externa";
import { arvoreDeFaces, cruzamentosDaMalha } from "../autointersecao-exata";
import { distanciaPelaSuperficie, pedacos, type Topologia } from "./topologia";
import type { Segmentacao } from "./segmentar";
import type { Eixos } from "./vistas";
import { exigirVinculo, sha256, type VinculoSegmentacao } from "./revisao";

type V3 = [number, number, number];
export interface Recorte { fdi: number; faces: number[]; /** Vértices soldados do recorte, normal para fora do dente. */ pos: Float64Array; idx: Int32Array; /** 0 na cervical, 1 na borda incisal, por vértice. */ altura: Float64Array; direcaoFacial: V3; areaMm2: number }
export interface OpcoesRecorte { eixos: Eixos; /** Distância que a peça guarda da gengiva; decisão do protético. */ recuoDaGengivaMm?: number; /** Espaço livre até a superfície do dente vizinho. */ recuoDoVizinhoMm?: number | undefined; /** Espessura para a qual precisa haver lugar nos dois dentes do contato (a peça deste e a do vizinho). */ espacoParaPecaMm?: number; /** Limita o recorte a uma região escolhida (ex.: face da frente mais o gancho na borda). */ regiao?: ((f: number) => boolean) | undefined; /** Quanto a face pode virar para os lados. */ cossenoMin?: number; alisamentos?: number }
const un = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, esc = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Lado de fora de cada dente: perpendicular à linha que passa pelos vizinhos. O -y fixo só servia para os centrais. */
export function direcoesFaciais(t: Topologia, s: Segmentacao, eixos: Eixos): Map<number, V3> {
  const g = un(eixos.gengiva), frente = un(eixos.frente), c = new Map<number, V3>();
  for (const d of s.dentes) { const p: V3 = [0, 0, 0]; let a = 0; for (let f = 0; f < t.n; f++) if (s.dente[f] === d) { a += t.area[f]!; for (let k = 0; k < 3; k++) p[k]! += t.centro[f * 3 + k]! * t.area[f]!; } if (a > 0) c.set(d, [p[0] / a, p[1] / a, p[2] / a]); }
  const lado: V3 = [g[1] * frente[2] - g[2] * frente[1], g[2] * frente[0] - g[0] * frente[2], g[0] * frente[1] - g[1] * frente[0]], pos = (d: number) => { const q = Math.floor(d / 10), n = d % 10; return q === 1 || q === 4 ? -n : n; };
  const ordem = [...c.keys()].sort((a, b) => pos(a) - pos(b)), r = new Map<number, V3>();
  ordem.forEach((d, i) => {
    const viz = (j: number) => { const v = ordem[j]; return v !== undefined && Math.abs(i - j) === 1 && Math.hypot(...[0, 1, 2].map((k) => c.get(v)![k]! - c.get(d)![k]!)) < 16 ? c.get(v)! : null; }, a = viz(i - 1) ?? c.get(d)!, b = viz(i + 1) ?? c.get(d)!;
    let e: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const h = esc(e, g); e = [e[0] - h * g[0], e[1] - h * g[1], e[2] - h * g[2]]; if (Math.hypot(...e) < 1) e = lado; e = un(e);
    let n: V3 = un([g[1] * e[2] - g[2] * e[1], g[2] * e[0] - g[0] * e[2], g[0] * e[1] - g[1] * e[0]]);
    const meio: V3 = [0, 0, 0]; for (const p of c.values()) for (let k = 0; k < 3; k++) meio[k]! += p[k]! / c.size; const fora: V3 = [c.get(d)![0] - meio[0], c.get(d)![1] - meio[1], c.get(d)![2] - meio[2]];
    if (esc(n, frente) + 0.05 * esc(n, fora) < 0) n = [-n[0], -n[1], -n[2]]; r.set(d, n);
  });
  return r;
}

export function recortarFace(t: Topologia, s: Segmentacao, fdi: number, op: OpcoesRecorte, direcoes = direcoesFaciais(t, s, op.eixos)): Recorte {
  const { recuoDaGengivaMm = 0, recuoDoVizinhoMm = 0.3, espacoParaPecaMm = 0.6, cossenoMin = 0.25, alisamentos = 12 } = op, dir = direcoes.get(fdi), g = un(op.eixos.gengiva); if (!dir) throw new Error(`Dente ${fdi} não foi separado.`);
  let longe: Float32Array | null = null; const oViz: number[] = []; for (let f = 0; f < t.n; f++) if (s.dente[f] && s.dente[f] !== fdi) oViz.push(f); const vizinho = recuoDoVizinhoMm > 0 ? distanciaPelaSuperficie(t, oViz, recuoDoVizinhoMm + 1) : null;
  if (recuoDaGengivaMm > 0) { const o: number[] = []; for (let f = 0; f < t.n; f++) if (s.rotulo[f] === 1) o.push(f); longe = distanciaPelaSuperficie(t, o, recuoDaGengivaMm + 1); }
  // altura e face voltada para fora, com o relevo fino retirado da decisão (nunca da geometria)
  let v = new Float32Array(t.n); const pode = (f: number) => s.dente[f] === fdi && (!op.regiao || op.regiao(f)) && (!longe || longe[f]! >= recuoDaGengivaMm) && (!vizinho || vizinho[f]! >= recuoDoVizinhoMm);
  for (let f = 0; f < t.n; f++) if (pode(f)) v[f] = t.normal[f * 3]! * dir[0] + t.normal[f * 3 + 1]! * dir[1] + t.normal[f * 3 + 2]! * dir[2];
  for (let r = 0; r < alisamentos; r++) { const u = Float32Array.from(v); for (let f = 0; f < t.n; f++) if (pode(f)) { let a = v[f]!, c = 1; for (let k = 0; k < 3; k++) { const h = t.viz[f * 3 + k]!; if (h >= 0 && pode(h)) { a += v[h]!; c++; } } u[f] = a / c; } v = u; }
  const em = new Uint8Array(t.n); for (let f = 0; f < t.n; f++) em[f] = pode(f) && v[f]! >= cossenoMin ? 1 : 0;
  if (espacoParaPecaMm > 0) { // no contato, a peça só vai até onde cabem as duas
    const perto = new Set<number>(oViz.filter((f) => s.dente[f] !== 0)), fi: number[] = []; for (const f of perto) fi.push(t.idx[f * 3]!, t.idx[f * 3 + 1]!, t.idx[f * 3 + 2]!);
    if (fi.length) { const arv = arvoreDeFaces(t.vert, fi), e = espacoParaPecaMm; for (let f = 0; f < t.n; f++) if (em[f]) { const p = [0, 1, 2].map((k) => t.centro[f * 3 + k]! + t.normal[f * 3 + k]! * e) as V3; if (distanciaDaMalha(p, t.vert, fi, arv, e + 0.31) < e + 0.3) em[f] = 0; } }
  }
  const arrumar = () => { const p = pedacos(t, (f) => em[f] === 1); for (const x of p.slice(1)) for (const f of x.faces) em[f] = 0; const maior = p[0]?.areaMm2 ?? 0; for (const x of pedacos(t, (f) => pode(f) && em[f] === 0)) if (x.areaMm2 < Math.min(3, maior * 0.1) && x.faces.every((f) => [0, 1, 2].every((k) => { const h = t.viz[f * 3 + k]!; return h >= 0 && (em[h] === 1 || pode(h)); }))) for (const f of x.faces) em[f] = 1; return maior; };
  if (arrumar() < 5) throw new Error(`Dente ${fdi}: face com menos de 5 mm². Conferir a separação.`);
  for (let r = 0; r < 40; r++) { // dentes de serra (face presa por uma aresta só) e pontos de estrangulamento
    let mud = 0; for (let f = 0; f < t.n; f++) { let c = 0; for (let k = 0; k < 3; k++) { const h = t.viz[f * 3 + k]!; if (h >= 0 && em[h]) c++; } if (em[f] && c <= 1) { em[f] = 0; mud++; } else if (!em[f] && c === 3 && pode(f)) { em[f] = 1; mud++; } }
    const saem = new Map<number, number>(); for (let f = 0; f < t.n; f++) if (em[f]) for (let k = 0; k < 3; k++) { const h = t.viz[f * 3 + k]!; if (h < 0 || !em[h]) { const a = t.idx[f * 3 + k]!; saem.set(a, (saem.get(a) ?? 0) + 1); } }
    for (let f = 0; f < t.n; f++) if (em[f] && [0, 1, 2].some((k) => (saem.get(t.idx[f * 3 + k]!) ?? 0) > 1)) { em[f] = 0; mud++; }
    if (!mud) break;
  }
  arrumar();
  const faces: number[] = [], novo = new Map<number, number>(), pos: number[] = [], idx: number[] = []; let areaMm2 = 0;
  for (let f = 0; f < t.n; f++) if (em[f]) { faces.push(f); areaMm2 += t.area[f]!; for (let k = 0; k < 3; k++) { const a = t.idx[f * 3 + k]!; let i = novo.get(a); if (i === undefined) { i = pos.length / 3; novo.set(a, i); pos.push(t.vert[a * 3]!, t.vert[a * 3 + 1]!, t.vert[a * 3 + 2]!); } idx.push(i); } }
  const P = Float64Array.from(pos), altura = new Float64Array(P.length / 3); let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < altura.length; i++) { altura[i] = P[i * 3]! * g[0] + P[i * 3 + 1]! * g[1] + P[i * 3 + 2]! * g[2]; mn = Math.min(mn, altura[i]!); mx = Math.max(mx, altura[i]!); } for (let i = 0; i < altura.length; i++) altura[i] = (mx - altura[i]!) / (mx - mn || 1);
  return { fdi, faces, pos: P, idx: Int32Array.from(idx), altura, direcaoFacial: dir, areaMm2 };
}

export interface ReceitaDente extends VinculoSegmentacao { fdi: number; espessuraCervicalMm: number; espessuraMeioMm: number; espessuraIncisalMm: number }
export interface PecaDente { fdi: number; ok: boolean; motivo: string | null; stl: Buffer | null; stlSha256: string | null; vinculo: VinculoSegmentacao; cruzamentosAntes: number; cruzamentosDepois: number; maiorExcessoMm: number; areaMm2: number; fechada: { pos: Float64Array; idx: Int32Array } | null }
const espessura = (u: number, r: ReceitaDente) => (u <= 0.5 ? r.espessuraCervicalMm + (r.espessuraMeioMm - r.espessuraCervicalMm) * u * 2 : r.espessuraMeioMm + (r.espessuraIncisalMm - r.espessuraMeioMm) * (u - 0.5) * 2);
/** Peça reprovada não devolve STL: o arquivo que chega ao protético é só o que passou nas travas. Passar nas travas não é liberação clínica. */
export function pecaDoDente(rec: Recorte, receita: ReceitaDente, atual: VinculoSegmentacao, op: { excessoMaxMm?: number; rodadas?: number } = {}): PecaDente {
  exigirVinculo(receita, atual); if (receita.fdi !== rec.fdi) throw new Error(`Receita do dente ${receita.fdi} usada no dente ${rec.fdi}.`);
  for (const x of [receita.espessuraCervicalMm, receita.espessuraMeioMm, receita.espessuraIncisalMm]) if (!(x >= 0.2 && x <= 1.2)) throw new Error(`Espessura fora de 0,2 a 1,2 mm: ${x}.`);
  const x = construirCamadaExterna(rec.pos, rec.idx, Array.from(rec.altura, (u) => espessura(u, receita)), op), base = { fdi: rec.fdi, vinculo: atual, cruzamentosAntes: x.antes.total, cruzamentosDepois: x.depois.total, maiorExcessoMm: x.maiorExcessoMm, areaMm2: rec.areaMm2 };
  if (!x.ok) return { ...base, ok: false, motivo: x.motivo, stl: null, stlSha256: null, fechada: null };
  const m = fecharLente(rec.pos, x.externa, rec.idx), stl = stlBinario(m.pos, m.idx, `PAX lente ${rec.fdi} ${atual.segmentacaoSha256.slice(0, 16)}`), relido = lerStl(stl), z = cruzamentosDaMalha(relido.pos, relido.idx); // o que vale é o arquivo gravado, não a memória
  if (z.total + z.degeneradas > 0 || relido.abertas > 0) return { ...base, ok: false, motivo: `O STL gravado e reaberto tem ${z.total} cruzamento(s), ${z.degeneradas} face(s) sem área e ${relido.abertas} aresta(s) aberta(s).`, stl: null, stlSha256: null, fechada: null };
  return { ...base, ok: true, motivo: null, stl, stlSha256: sha256(stl), fechada: relido };
}
/** Lentes vizinhas não podem ocupar o mesmo lugar no contato. */
export function choqueEntrePecas(a: PecaDente, b: PecaDente): number {
  if (!a.fechada || !b.fechada) return 0; const na = a.fechada.pos.length / 3, fa = a.fechada.idx.length / 3, pos = new Float64Array(a.fechada.pos.length + b.fechada.pos.length); pos.set(a.fechada.pos); pos.set(b.fechada.pos, a.fechada.pos.length);
  const idx = Int32Array.from([...a.fechada.idx, ...Array.from(b.fechada.idx, (i) => i + na)]); return cruzamentosDaMalha(pos, idx, (f) => (f < fa ? "externa" : "interna")).internoExterno;
}
export function stlBinario(pos: ArrayLike<number>, idx: ArrayLike<number>, nome: string): Buffer {
  const n = idx.length / 3, b = Buffer.alloc(84 + n * 50); b.write(nome.slice(0, 79), 0, "latin1"); b.writeUInt32LE(n, 80);
  for (let f = 0; f < n; f++) { const o = 84 + f * 50, v = [0, 1, 2].map((k) => { const i = idx[f * 3 + k]! * 3; return [pos[i]!, pos[i + 1]!, pos[i + 2]!] as V3; }), [p, q, r] = v as [V3, V3, V3]; const u: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w: V3 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], nn = un([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); [...nn, ...p, ...q, ...r].forEach((x, k) => b.writeFloatLE(x, o + k * 4)); }
  return b;
}
function lerStl(b: Buffer): { pos: Float64Array; idx: Int32Array; abertas: number } {
  const n = b.readUInt32LE(80), m = new Map<string, number>(), pos: number[] = [], idx = new Int32Array(n * 3), ar = new Map<string, number>();
  for (let f = 0; f < n; f++) { for (let k = 0; k < 3; k++) { const o = 84 + f * 50 + 12 + k * 12, p = [b.readFloatLE(o), b.readFloatLE(o + 4), b.readFloatLE(o + 8)], c = p.join(); let i = m.get(c); if (i === undefined) { i = pos.length / 3; m.set(c, i); pos.push(...p); } idx[f * 3 + k] = i; } for (let k = 0; k < 3; k++) { const a = idx[f * 3 + k]!, d = idx[f * 3 + ((k + 1) % 3)]!, c = a < d ? `${a},${d}` : `${d},${a}`; ar.set(c, (ar.get(c) ?? 0) + (a < d ? 1 : -1)); } }
  let abertas = 0; for (const v of ar.values()) if (v !== 0) abertas++; return { pos: Float64Array.from(pos), idx, abertas };
}
/** Mesmo formato que separarDentes devolve em lente-real.ts: o fluxo atual (medidas, lente, mapa, PDF, auditoria) continua igual, só que sem corte fixo. */
export interface RegiaoCompativel { fdi: number; tris: Array<[V3, V3, V3]>; labiais: Array<[V3, V3, V3]>; zMin: number; zMax: number; yFrente: number }
export function regiaoParaFluxoAtual(t: Topologia, s: Segmentacao, rec: Recorte, eixos: Eixos): RegiaoCompativel {
  if (Math.abs(eixos.frente[1] + 1) > 1e-6 || Math.abs(eixos.gengiva[2] - 1) > 1e-6) throw new Error("O fluxo atual só aceita arcada superior com frente em -y e gengiva em +z.");
  const tri = (f: number) => [0, 1, 2].map((k) => { const i = t.idx[f * 3 + k]! * 3; return [t.vert[i]!, t.vert[i + 1]!, t.vert[i + 2]!] as V3; }) as [V3, V3, V3], tris: Array<[V3, V3, V3]> = []; for (let f = 0; f < t.n; f++) if (s.dente[f] === rec.fdi) tris.push(tri(f));
  const labiais = rec.faces.map(tri); let zMin = Infinity, zMax = -Infinity; for (const x of tris) for (const v of x) { zMin = Math.min(zMin, v[2]); zMax = Math.max(zMax, v[2]); }
  const ys = labiais.flatMap((x) => x.map((v) => v[1])).sort((a, b) => a - b); return { fdi: rec.fdi, tris, labiais, zMin, zMax, yFrente: ys[Math.floor(ys.length * 0.005)]! };
}
