// Do assentamento ao arquivo: monta a lente pela receita, grava, REABRE o STL e só então passa os quatro medidores.
// Reaproveita pecaDoDente (vínculo por hash, camada externa sem dobra, trava de cruzamento). Não cria motor paralelo.
import { sha256, type VinculoSegmentacao } from "../segmentacao-tecidos/revisao";
import { pecaDoDente, stlBinario, type PecaDente, type ReceitaDente } from "../segmentacao-tecidos/lente-por-dente";
import type { Assentamento } from "./assentamento";
import { provarEncaixe, type LimitesEncaixe, type ProvaDeEncaixe } from "./prova-de-encaixe";
import { amostrar, base, distanciaComSinal, esc, ponto, prepararAlvo, quantil, raio, soma, subMalha, type Malha, type V3 } from "./geometria";

export interface LenteEncaixada { fdi: number; peca: PecaDente; prova: ProvaDeEncaixe | null; espessuraP5Mm: number | null; espessuraP50Mm: number | null }
export function lenteEncaixada(A: Assentamento, receita: ReceitaDente, atual: VinculoSegmentacao, limites: LimitesEncaixe, gengiva: V3, op: { excessoMaxMm?: number; rodadas?: number } = {}): LenteEncaixada {
  const peca = pecaDoDente({ fdi: A.fdi, faces: [], pos: A.interna.pos, idx: A.interna.idx, altura: A.altura, direcaoFacial: A.eixo, areaMm2: amostrar(A.interna).reduce((s, x) => s + x.area, 0) }, receita, atual, op);
  if (!peca.ok || !peca.fechada) return { fdi: A.fdi, peca, prova: null, espessuraP5Mm: null, espessuraP50Mm: null };
  const n = A.interna.idx.length / 3, prova = provarEncaixe({ peca: { ...peca.fechada, facesExternas: n, facesInternas: n }, dente: A.alvo, vizinhanca: A.vizinhanca, eixo: A.eixo, gengiva, contorno: A.contorno, faixaBordaMm: A.faixaBordaMm, limites });
  const dentro = prepararAlvo(subMalha(peca.fechada.pos, peca.fechada.idx, Array.from({ length: n }, (_, i) => n + i))), e = amostrar(peca.fechada, 0, n).map((a) => ({ x: Math.abs(distanciaComSinal(a.p, dentro).mm), peso: a.area }));
  return { fdi: A.fdi, peca, prova, espessuraP5Mm: quantil(e, 0.05), espessuraP50Mm: quantil(e, 0.5) };
}

export interface Troquel extends Malha { stl: Buffer; stlSha256: string; larguraMm: number; alturaMm: number; espessuraMm: number }
/** Modelo facial para imprimir e provar a lente na mão: o dente e um pouco dos vizinhos, vistos pelo eixo de entrada, com base plana.
 * O que ficaria escondido por trás da curva é preenchido. Não é o modelo da arcada inteira e não substitui a prova no paciente. */
export function troquelDeProva(A: Assentamento, op: { sobraMm?: number; passoMm?: number; baseMm?: number; gengiva: V3 }): Troquel {
  const { sobraMm = 2, passoMm: h = 0.08, baseMm = 4 } = op, B = base(A.eixo, op.gengiva); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, cima = -Infinity;
  for (const p of A.contorno) { x0 = Math.min(x0, esc(p, B.u)); x1 = Math.max(x1, esc(p, B.u)); y0 = Math.min(y0, esc(p, B.v)); y1 = Math.max(y1, esc(p, B.v)); } x0 -= sobraMm; y0 -= sobraMm; x1 += sobraMm; y1 += sobraMm;
  for (const m of [A.alvo, A.vizinhanca]) if (m) for (let i = 0; i < m.pos.length / 3; i++) cima = Math.max(cima, esc(ponto(m.pos, i), B.d)); cima += 1;
  const W = Math.ceil((x1 - x0) / h) + 1, H = Math.ceil((y1 - y0) / h) + 1, alt = new Float64Array(W * H), em = (x: number, y: number, a: number): V3 => soma(soma(soma([0, 0, 0], B.u, x), B.v, y), B.d, a), baixo: V3 = [-B.d[0], -B.d[1], -B.d[2]]; let menor = Infinity;
  for (let i = 0; i < alt.length; i++) { const o = em(x0 + (i % W) * h, y0 + Math.floor(i / W) * h, cima), t = Math.min(raio(o, baixo, A.alvo), A.vizinhanca ? raio(o, baixo, A.vizinhanca) : Infinity); alt[i] = cima - t; }
  const fundoPeca = Math.min(...A.contorno.map((p) => esc(p, B.d))) - 1.5; for (let i = 0; i < alt.length; i++) { alt[i] = Math.max(Number.isFinite(alt[i]!) ? alt[i]! : fundoPeca, fundoPeca); menor = Math.min(menor, alt[i]!); }
  const chao = menor - baseMm, pos: number[] = [], idx: number[] = []; for (let i = 0; i < alt.length; i++) pos.push(...em(x0 + (i % W) * h, y0 + Math.floor(i / W) * h, alt[i]!));
  for (let j = 0; j + 1 < H; j++) for (let i = 0; i + 1 < W; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, d, a, d, c); }
  const volta: number[] = []; for (let i = 0; i < W - 1; i++) volta.push(i); for (let j = 0; j < H - 1; j++) volta.push(j * W + W - 1); for (let i = W - 1; i > 0; i--) volta.push((H - 1) * W + i); for (let j = H - 1; j > 0; j--) volta.push(j * W);
  const b0 = pos.length / 3; for (const i of volta) pos.push(...em(x0 + (i % W) * h, y0 + Math.floor(i / W) * h, chao)); const meio = pos.length / 3; pos.push(...em((x0 + x0 + (W - 1) * h) / 2, (y0 + y0 + (H - 1) * h) / 2, chao));
  for (let k = 0; k < volta.length; k++) { const q = (k + 1) % volta.length, a = volta[k]!, b = volta[q]!; idx.push(a, b0 + k, b0 + q, a, b0 + q, b, b0 + q, b0 + k, meio); }
  const m = { pos: Float64Array.from(pos), idx: Int32Array.from(idx) }, stl = stlBinario(m.pos, m.idx, `PAX troquel de prova ${A.fdi}`); return { ...m, stl, stlSha256: sha256(stl), larguraMm: (W - 1) * h, alturaMm: (H - 1) * h, espessuraMm: Math.max(...alt) - chao };
}
/** Quanto a lente entra no troquel, em mm, no pior ponto. O troquel é feito em degraus de passoMm; menos que a resolução da impressora não conta. */
export function entradaNoTroquelMm(l: LenteEncaixada, t: Malha): number {
  if (!l.peca.fechada) throw new Error("A lente não foi construída."); const alvo = prepararAlvo(t); let pior = 0; for (const a of amostrar(l.peca.fechada)) pior = Math.max(pior, -distanciaComSinal(a.p, alvo).mm); return pior;
}
