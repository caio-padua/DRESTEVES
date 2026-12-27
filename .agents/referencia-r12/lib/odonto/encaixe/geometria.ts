// Consultas exatas sobre malha: ponto mais próximo com sinal (fora = positivo) e raio. Usa a mesma árvore da trava de autointerseção.
import { arvoreDeFaces, type Arvore } from "../autointersecao-exata";

export type V3 = [number, number, number];
export interface Malha { pos: Float64Array; idx: Int32Array }
export interface Alvo extends Malha { arv: Arvore; normal: Float64Array }
export const soma = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], menos = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], esc = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vet = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], tam = (a: V3) => Math.hypot(a[0], a[1], a[2]), un = (a: V3): V3 => { const l = tam(a); if (!(l > 0)) throw new Error("Direção nula."); return [a[0] / l, a[1] / l, a[2] / l]; };
export const ponto = (p: ArrayLike<number>, i: number): V3 => [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];

export function prepararAlvo(m: Malha): Alvo {
  if (!m.idx.length) throw new Error("Superfície de apoio vazia."); const normal = new Float64Array(m.idx.length);
  for (let f = 0; f < m.idx.length; f += 3) { const a = ponto(m.pos, m.idx[f]!), n = vet(menos(ponto(m.pos, m.idx[f + 1]!), a), menos(ponto(m.pos, m.idx[f + 2]!), a)), l = tam(n) || 1; normal[f] = n[0] / l; normal[f + 1] = n[1] / l; normal[f + 2] = n[2] / l; }
  return { ...m, arv: arvoreDeFaces(m.pos, m.idx), normal };
}
function maisPertoNaFace(p: V3, a: V3, b: V3, c: V3): V3 {
  const ab = menos(b, a), ac = menos(c, a), ap = menos(p, a), d1 = esc(ab, ap), d2 = esc(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  const bp = menos(p, b), d3 = esc(ab, bp), d4 = esc(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return soma(a, ab, d1 / (d1 - d3));
  const cp = menos(p, c), d5 = esc(ab, cp), d6 = esc(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return soma(a, ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return soma(b, menos(c, b), (d4 - d3) / (d4 - d3 + d5 - d6));
  const k = 1 / (va + vb + vc); return soma(soma(a, ab, vb * k), ac, vc * k);
}
/** Distância com sinal: positiva do lado de fora do dente. No empate entre faces (aresta, quina) vale a face mais de frente para o ponto. */
export function distanciaComSinal(p: V3, m: Alvo, teto = Infinity): { mm: number; face: number } {
  let q = teto * teto, face = -1, frente = 0; const pilha = [0], caixa = (c: Float64Array) => { let s = 0; for (let k = 0; k < 3; k++) { const d = Math.max(c[k]! - p[k]!, 0, p[k]! - c[k + 3]!); s += d * d; } return s; };
  while (pilha.length) {
    const no = m.arv.nos[pilha.pop()!]!; if (caixa(no.c) > q + 1e-12) continue;
    if (no.e >= 0) { if (caixa(m.arv.nos[no.e]!.c) < caixa(m.arv.nos[no.d]!.c)) pilha.push(no.d, no.e); else pilha.push(no.e, no.d); continue; }
    for (let i = no.ini; i < no.fim; i++) {
      const f = m.arv.ordem[i]! * 3, v = menos(p, maisPertoNaFace(p, ponto(m.pos, m.idx[f]!), ponto(m.pos, m.idx[f + 1]!), ponto(m.pos, m.idx[f + 2]!))), d = esc(v, v); if (d > q + 1e-12) continue;
      const s = v[0] * m.normal[f]! + v[1] * m.normal[f + 1]! + v[2] * m.normal[f + 2]!; if (d < q - 1e-12 || Math.abs(s) > Math.abs(frente)) { frente = s; face = f / 3; } q = Math.min(q, d);
    }
  }
  return { mm: face < 0 ? Infinity : Math.sqrt(q) * (frente < 0 ? -1 : 1), face };
}
/** Primeira batida do raio entre tMin e tMax, ou Infinity. */
export function raio(o: V3, d: V3, m: Alvo, tMin = 1e-6, tMax = Infinity): number {
  let melhor = tMax; const pilha = [0], inv: V3 = [1 / d[0], 1 / d[1], 1 / d[2]], bate = (c: Float64Array) => { let a = tMin, b = melhor; for (let k = 0; k < 3; k++) { if (d[k] === 0) { if (o[k]! < c[k]! || o[k]! > c[k + 3]!) return false; continue; } const x = (c[k]! - o[k]!) * inv[k]!, y = (c[k + 3]! - o[k]!) * inv[k]!; a = Math.max(a, Math.min(x, y)); b = Math.min(b, Math.max(x, y)); } return a <= b * (1 + 1e-12) + 1e-12; };
  while (pilha.length) {
    const no = m.arv.nos[pilha.pop()!]!; if (!bate(no.c)) continue; if (no.e >= 0) { pilha.push(no.d, no.e); continue; }
    for (let i = no.ini; i < no.fim; i++) { const f = m.arv.ordem[i]! * 3, a = ponto(m.pos, m.idx[f]!), e1 = menos(ponto(m.pos, m.idx[f + 1]!), a), e2 = menos(ponto(m.pos, m.idx[f + 2]!), a), h = vet(d, e2), det = esc(e1, h); if (Math.abs(det) < 1e-14) continue; const s = menos(o, a), u = esc(s, h) / det; if (u < -1e-9 || u > 1 + 1e-9) continue; const q = vet(s, e1), v = esc(d, q) / det; if (v < -1e-9 || u + v > 1 + 1e-9) continue; const t = esc(e2, q) / det; if (t >= tMin && t < melhor) melhor = t; }
  }
  return melhor < tMax ? melhor : Infinity;
}
/** Quatro amostras por face, cada uma valendo um quarto da área. */
export function amostrar(m: Malha, ini = 0, fim = m.idx.length / 3): { p: V3; area: number; normal: V3 }[] {
  const r: { p: V3; area: number; normal: V3 }[] = []; for (let f = ini; f < fim; f++) { const a = ponto(m.pos, m.idx[f * 3]!), b = ponto(m.pos, m.idx[f * 3 + 1]!), c = ponto(m.pos, m.idx[f * 3 + 2]!), n = vet(menos(b, a), menos(c, a)), l = tam(n); if (!(l > 0)) continue; const normal: V3 = [n[0] / l, n[1] / l, n[2] / l]; for (const [x, y, z] of [[1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]] as const) r.push({ p: [a[0] * x + b[0] * y + c[0] * z, a[1] * x + b[1] * y + c[1] * z, a[2] * x + b[2] * y + c[2] * z], area: l / 8, normal }); } return r;
}
export function quantil(v: ReadonlyArray<{ x: number; peso: number }>, q: number): number { const o = [...v].sort((a, b) => a.x - b.x), t = o.reduce((s, a) => s + a.peso, 0) * q; let s = 0; for (const a of o) { s += a.peso; if (s >= t) return a.x; } return o.at(-1)?.x ?? NaN; }
/** Base (u, v, eixo) com o eixo apontando para onde a peça SAI. */
export function base(eixo: V3, cima: V3): { u: V3; v: V3; d: V3 } { const d = un(eixo), u = un(vet(cima, d)); return { u, v: vet(d, u), d }; }
export function subMalha(vert: ArrayLike<number>, idx: ArrayLike<number>, faces: Iterable<number>): Malha { const m = new Map<number, number>(), pos: number[] = [], q: number[] = []; for (const f of faces) for (let k = 0; k < 3; k++) { const a = idx[f * 3 + k]!; let i = m.get(a); if (i === undefined) { i = pos.length / 3; m.set(a, i); pos.push(vert[a * 3]!, vert[a * 3 + 1]!, vert[a * 3 + 2]!); } q.push(i); } return { pos: Float64Array.from(pos), idx: Int32Array.from(q) }; }
