// Índice de Pulo: compara a peça que o sistema entregou com a peça que o protético devolveu. É a régua de quanto o exocad ainda faz falta.
// Se o arquivo voltou em outra posição, não há índice: o deslocamento é dito em mm e a pessoa realinha. Nada é alinhado às escondidas.
import { amostrar, distanciaComSinal, esc, menos, ponto, prepararAlvo, quantil, soma, vet, type Malha, type V3 } from "./geometria";
import type { PecaParaProva } from "./prova-de-encaixe";

export interface ParteDoPulo { areaMm2: number; intactaPct: number; p95Mm: number; maxMm: number }
export interface IndiceDePulo { situacao: "MEDIDO" | "SEM_PROVA"; motivo: string; toleranciaMm: number; /** 100 = o protético não mexeu em nada. */ indicePct: number | null; partes: Record<"externa" | "interna" | "parede", ParteDoPulo> | null; deslocamentoMm: number }
/** Menor movimento rígido que levaria uma peça à outra (ponto contra plano, uma rodada). */
function movimento(p: V3[], d: number[], n: V3[], c: V3): { t: V3; r: V3 } {
  const A = Array.from({ length: 6 }, () => new Float64Array(7)); p.forEach((q, i) => { const l = [...n[i]!, ...vet(menos(q, c), n[i]!)]; for (let a = 0; a < 6; a++) { for (let b = 0; b < 6; b++) A[a]![b]! += l[a]! * l[b]!; A[a]![6]! -= l[a]! * d[i]!; } }); for (let a = 0; a < 6; a++) A[a]![a]! += 1e-6 * p.length;
  for (let k = 0; k < 6; k++) { let m = k; for (let i = k + 1; i < 6; i++) if (Math.abs(A[i]![k]!) > Math.abs(A[m]![k]!)) m = i; [A[k], A[m]] = [A[m]!, A[k]!]; for (let i = 0; i < 6; i++) if (i !== k) { const f = A[i]![k]! / A[k]![k]!; for (let j = k; j < 7; j++) A[i]![j]! -= f * A[k]![j]!; } } const x = A.map((l, i) => l[6]! / l[i]!); return { t: x.slice(0, 3) as V3, r: x.slice(3) as V3 };
}
export function indiceDePulo(entregue: PecaParaProva, devolvida: Malha, toleranciaMm: number): IndiceDePulo {
  if (!(toleranciaMm > 0)) throw new Error("Informar a tolerância em mm: abaixo dela, conta como não mexido."); const alvo = prepararAlvo(devolvida), nE = entregue.facesExternas, nI = entregue.facesInternas, T = entregue.idx.length / 3;
  const am = amostrar(entregue), dist = am.map((a) => distanciaComSinal(a.p, alvo).mm), rms = (v: number[]) => Math.sqrt(v.reduce((q, x) => q + x * x, 0) / v.length);
  // procura o movimento rígido que explicaria a diferença; serve só para acusar, nunca para corrigir
  const salto = Math.max(1, Math.floor(am.length / 3000)) | 1, ini = am.filter((_, i) => i % salto === 0).map((a) => a.p), antes = rms(dist.filter((_, i) => i % salto === 0)); let pts = ini, depois = antes; for (let k = 0; k < 12; k++) { const r = pts.map((q) => distanciaComSinal(q, alvo)), c = pts.reduce((q, x) => soma(q, x, 1 / pts.length), [0, 0, 0] as V3), m = movimento(pts, r.map((x) => x.mm), r.map((x) => ponto(alvo.normal, x.face)), c); pts = pts.map((q) => soma(soma(q, m.t), vet(m.r, menos(q, c)))); }
  depois = rms(pts.map((q) => distanciaComSinal(q, alvo).mm)); const deslocamentoMm = Math.max(...pts.map((q, i) => Math.hypot(...menos(q, ini[i]!))));
  const semProva = (motivo: string): IndiceDePulo => ({ situacao: "SEM_PROVA", motivo, toleranciaMm, indicePct: null, partes: null, deslocamentoMm }), mediana = quantil(dist.map((x) => ({ x: Math.abs(x), peso: 1 })), 0.5);
  if (mediana > 2) return semProva("A peça devolvida está longe da entregue: outro dente, outra escala ou outra posição."); if (antes > toleranciaMm && mediana > toleranciaMm / 2 && depois < antes * 0.5) return semProva(`A peça voltou fora de posição (cerca de ${deslocamentoMm.toFixed(2).replace(".", ",")} mm). Exportar no mesmo sistema de coordenadas.`);
  const parte = (a: number, b: number): ParteDoPulo => { const v = am.map((x, i) => ({ x: Math.abs(dist[i]!), peso: x.area, i })).filter((x) => { const f = face[x.i]!; return f >= a && f < b; }), s = v.reduce((q, x) => q + x.peso, 0); return { areaMm2: s, intactaPct: (100 * v.reduce((q, x) => q + (x.x <= toleranciaMm ? x.peso : 0), 0)) / (s || 1), p95Mm: quantil(v, 0.95), maxMm: Math.max(0, ...v.map((x) => x.x)) }; };
  const face: number[] = []; for (let f = 0; f < T; f++) { const k = amostrar(entregue, f, f + 1).length; for (let i = 0; i < k; i++) face.push(f); } const partes = { externa: parte(0, nE), interna: parte(nE, nE + nI), parede: parte(nE + nI, T) }, tot = Object.values(partes).reduce((s, p) => s + p.areaMm2, 0), indicePct = Object.values(partes).reduce((s, p) => s + p.intactaPct * p.areaMm2, 0) / tot, pior = (Object.entries(partes) as Array<[string, ParteDoPulo]>).sort((a, b) => a[1].intactaPct - b[1].intactaPct)[0]!;
  return { situacao: "MEDIDO", motivo: indicePct > 99.9 ? "O protético não mexeu na peça." : `Onde mais se mexeu: ${pior[0]} (até ${pior[1].maxMm.toFixed(2).replace(".", ",")} mm).`, toleranciaMm, indicePct, partes, deslocamentoMm };
}
