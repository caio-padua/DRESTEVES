// Margem gengival de cada dente como linha contínua em mm. São três referências diferentes e nunca se misturam:
//   margem gengival = onde a gengiva encosta no dente (medida aqui); cervical visível = faixa do dente junto à gengiva; linha de término = onde a peça acaba (decisão do protético).
import type { Topologia } from "./topologia";
import { forcaDoVale, type Segmentacao } from "./segmentar";

type V3 = [number, number, number];
export interface Margem { fdi: number; pontos: V3[]; confianca: number[]; fechada: boolean; comprimentoMm: number; /** Parte do comprimento com confiança baixa. */ duvidosaMm: number; linhasSoltas: number }

/** Confiança do ponto da linha: vale nítido na malha ou mudança brusca de tecido na pintura. Sem nenhum dos dois, o trecho é duvidoso. */
export function margensGengivais(t: Topologia, s: Segmentacao, suavizarMm = 0.4, limite = 0.5): Margem[] {
  const porDente = new Map<number, Map<number, Array<[number, number]>>>();
  for (let f = 0; f < t.n; f++) { const d = s.dente[f]!; if (!d) continue; for (let k = 0; k < 3; k++) { const g = t.viz[f * 3 + k]!; if (g < 0 || s.rotulo[g] !== 1) continue; let m = porDente.get(d); if (!m) { m = new Map(); porDente.set(d, m); } const a = t.idx[f * 3 + k]!, b = t.idx[f * 3 + ((k + 1) % 3)]!, l = m.get(a) ?? []; l.push([b, 1 - (1 - forcaDoVale(t, f * 3 + k)) * (1 - Math.min(1, Math.abs(s.duro[f]! - s.duro[g]!) * 2))]); m.set(a, l); } }
  const r: Margem[] = [];
  for (const [fdi, m] of [...porDente].sort((a, b) => a[0] - b[0])) {
    const linhas: Array<{ v: number[]; c: number[]; fechada: boolean }> = [], entram = new Map<number, number>(); for (const l of m.values()) for (const [b] of l) entram.set(b, (entram.get(b) ?? 0) + 1);
    const seguir = (ini: number) => { const v = [ini], c: number[] = []; let a = ini; for (;;) { const l = m.get(a), x = l?.pop(); if (!x) break; c.push(x[1]); a = x[0]; if (a === ini) { linhas.push({ v, c, fechada: true }); return; } v.push(a); } if (c.length) { c.push(c[c.length - 1]!); linhas.push({ v, c, fechada: false }); } };
    for (const a of m.keys()) while ((m.get(a)?.length ?? 0) > (entram.get(a) ?? 0)) seguir(a);
    for (const a of m.keys()) while (m.get(a)?.length) seguir(a);
    const pt = (i: number): V3 => [t.vert[i * 3]!, t.vert[i * 3 + 1]!, t.vert[i * 3 + 2]!], comp = (p: V3[], fe: boolean) => { let c = 0; for (let i = 1; i < p.length + (fe ? 1 : 0); i++) c += Math.hypot(...[0, 1, 2].map((k) => p[i % p.length]![k]! - p[i - 1]![k]!)); return c; };
    const med = linhas.map((l) => ({ ...l, p: l.v.map(pt) })).map((l) => ({ ...l, mm: comp(l.p, l.fechada) })).sort((a, b) => b.mm - a.mm), L = med[0]; if (!L) continue;
    let p = L.p; const passo = L.mm / Math.max(1, p.length), voltas = Math.max(1, Math.round((suavizarMm / passo) ** 2)); // média entre vizinhos: tira o serrilhado do triângulo, não a onda da gengiva
    for (let v = 0; v < Math.min(voltas, 60); v++) p = p.map((x, i) => { if (!L.fechada && (i === 0 || i === p.length - 1)) return x; const a = p[(i - 1 + p.length) % p.length]!, b = p[(i + 1) % p.length]!; return [0, 1, 2].map((k) => (a[k]! + 2 * x[k]! + b[k]!) / 4) as V3; });
    const mm = comp(p, L.fechada); r.push({ fdi, pontos: p, confianca: L.c, fechada: L.fechada, comprimentoMm: mm, duvidosaMm: (mm * L.c.filter((c) => c < limite).length) / Math.max(1, L.c.length), linhasSoltas: med.length - 1 });
  }
  return r;
}
/** Distância de cada ponto da linha A até a linha B, em mm. */
export function distanciaEntreLinhas(a: V3[], b: V3[], fechadaB = true): { mediaMm: number; p95Mm: number; maximaMm: number } {
  if (!a.length || b.length < 2) throw new Error("Linha de margem vazia.");
  const d = a.map((p) => { let m = Infinity; for (let i = 1; i < b.length + (fechadaB ? 1 : 0); i++) { const u = b[i - 1]!, v = b[i % b.length]!, e = [0, 1, 2].map((k) => v[k]! - u[k]!), l = e[0]! ** 2 + e[1]! ** 2 + e[2]! ** 2, s = l > 0 ? Math.min(1, Math.max(0, ((p[0] - u[0]) * e[0]! + (p[1] - u[1]) * e[1]! + (p[2] - u[2]) * e[2]!) / l)) : 0; m = Math.min(m, Math.hypot(p[0] - u[0] - s * e[0]!, p[1] - u[1] - s * e[1]!, p[2] - u[2] - s * e[2]!)); } return m; }).sort((x, y) => x - y);
  return { mediaMm: d.reduce((s, x) => s + x, 0) / d.length, p95Mm: d[Math.min(d.length - 1, Math.floor(d.length * 0.95))]!, maximaMm: d[d.length - 1]! };
}
