// Camada externa da lente a partir da interna, sem dobra e sem afinar.
// Hoje: externa = p + normal * e. Onde o dente tem sulco mais estreito que a espessura, esses pontos atravessam a parede do outro lado.
// Aqui: o ponto bom fica exatamente como era. Só na região com defeito, uma esfera de raio e desce por fora, na direção suavizada, até encostar no dente:
// a externa nunca fica a menos de e da interna; no fundo do sulco ela fica MAIS grossa, e esse excesso é informado.
// Se a dobra não sair, devolve ok = false: a lente é reprovada, nunca entregue "quase boa". Não decide receita nem libera fabricação.
import { arvoreDeFaces, cruzamentosDaMalha, type Arvore, type Camada, type ResultadoCruzamentos } from "./autointersecao-exata";

export interface MalhaFechada { pos: Float64Array; idx: Int32Array; camadaDaFace: (f: number) => Camada }
export interface OpcoesExterna { /** Falta de espessura que já conta como defeito. */ folgaMm?: number; /** Quanto a externa pode ficar mais grossa que a receita. */ excessoMaxMm?: number; rodadas?: number; /** Rodadas extras contra dobra da camada externa sobre ela mesma. */ relaxamentos?: number }
export interface ResultadoExterna {
  ok: boolean; motivo: string | null; externa: Float64Array; malha: MalhaFechada; antes: ResultadoCruzamentos; depois: ResultadoCruzamentos;
  verticesMovidos: number; rodadas: number; menorDistanciaMm: number; maiorExcessoMm: number;
}
type V3 = [number, number, number];
const norma = (v: V3): V3 => { const l = Math.hypot(...v); return l > 0 ? [v[0] / l, v[1] / l, v[2] / l] : v; };

/** Normal de vértice ponderada pela área: a mesma conta usada hoje em construirLente. */
export function normaisPorArea(pos: ArrayLike<number>, idx: ArrayLike<number>): Float64Array {
  const n = new Float64Array(pos.length);
  for (let f = 0; f < idx.length; f += 3) {
    const [a, b, c] = [idx[f]! * 3, idx[f + 1]! * 3, idx[f + 2]! * 3], u = [0, 1, 2].map((k) => pos[b + k]! - pos[a + k]!), v = [0, 1, 2].map((k) => pos[c + k]! - pos[a + k]!);
    const x = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]; for (const o of [a, b, c]) for (let k = 0; k < 3; k++) n[o + k]! += x[k]!;
  }
  for (let i = 0; i < n.length; i += 3) n.set(norma([n[i]!, n[i + 1]!, n[i + 2]!]), i);
  return n;
}
/** Junta externa, interna (invertida) e parede da borda numa peça fechada. Faces: [externa][interna][borda]. */
export function fecharLente(interna: ArrayLike<number>, externa: ArrayLike<number>, idx: ArrayLike<number>): MalhaFechada {
  const nv = interna.length / 3, nf = idx.length / 3, pos = new Float64Array(nv * 6); pos.set(externa, 0); pos.set(interna, nv * 3);
  const uso = new Map<number, [number, number] | null>(), faces: number[] = Array.from(idx);
  for (let f = 0; f < idx.length; f += 3) {
    faces.push(idx[f]! + nv, idx[f + 2]! + nv, idx[f + 1]! + nv);
    for (let k = 0; k < 3; k++) { const a = idx[f + k]!, b = idx[f + (k + 1) % 3]!, c = Math.min(a, b) * nv + Math.max(a, b); uso.set(c, uso.has(c) ? null : [a, b]); }
  }
  for (const e of uso.values()) if (e) { const [a, b] = e; faces.push(b, a, a + nv, b, a + nv, b + nv); }
  return { pos, idx: Int32Array.from(faces), camadaDaFace: (f) => (f < nf ? "externa" : f < nf * 2 ? "interna" : "borda") };
}
/** Distância de um ponto à malha (ponto mais próximo de qualquer face). */
export function distanciaDaMalha(p: V3, pos: ArrayLike<number>, idx: ArrayLike<number>, arv: Arvore, teto = Infinity): number {
  let m = teto * teto; const pilha = [0], caixa = (c: Float64Array) => { let s = 0; for (let k = 0; k < 3; k++) { const d = Math.max(c[k]! - p[k]!, 0, p[k]! - c[k + 3]!); s += d * d; } return s; };
  while (pilha.length) {
    const no = arv.nos[pilha.pop()!]!; if (caixa(no.c) >= m) continue;
    if (no.e >= 0) { const e = caixa(arv.nos[no.e]!.c), d = caixa(arv.nos[no.d]!.c); if (e < d) pilha.push(no.d, no.e); else pilha.push(no.e, no.d); continue; }
    for (let i = no.ini; i < no.fim; i++) { const f = arv.ordem[i]! * 3; m = Math.min(m, dist2Face(p, pos, idx[f]! * 3, idx[f + 1]! * 3, idx[f + 2]! * 3)); }
  }
  return Math.sqrt(m);
}
function dist2Face(p: V3, P: ArrayLike<number>, a: number, b: number, c: number): number {
  const s = (i: number, q: ArrayLike<number>, o: number): V3 => [q[o]! - P[i]!, q[o + 1]! - P[i + 1]!, q[o + 2]! - P[i + 2]!], d = (u: V3, v: V3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const ab = s(a, P, b), ac = s(a, P, c), ap = s(a, p, 0), d1 = d(ab, ap), d2 = d(ac, ap), em = (u: number, v: number) => { let x = 0; for (let k = 0; k < 3; k++) x += (ap[k]! - u * ab[k]! - v * ac[k]!) ** 2; return x; };
  if (d1 <= 0 && d2 <= 0) return em(0, 0);
  const bp = s(b, p, 0), d3 = d(ab, bp), d4 = d(ac, bp); if (d3 >= 0 && d4 <= d3) return em(1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return em(d1 / (d1 - d3), 0);
  const cp = s(c, p, 0), d5 = d(ab, cp), d6 = d(ac, cp); if (d6 >= 0 && d5 <= d6) return em(0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return em(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return em(1 - w, w); }
  const den = 1 / (va + vb + vc); return em(vb * den, vc * den);
}

/** pos/idx: camada interna soldada, normal para FORA do dente. espessura: valor único ou um por vértice, em mm (a receita). */
export function construirCamadaExterna(pos: ArrayLike<number>, idx: ArrayLike<number>, espessura: number | ArrayLike<number>, op: OpcoesExterna = {}): ResultadoExterna {
  const { folgaMm = 0.01, excessoMaxMm = 0.3, rodadas = 6, relaxamentos = 8 } = op, nv = pos.length / 3, e = (i: number) => (typeof espessura === "number" ? espessura : espessura[i]!);
  for (let i = 0; i < nv; i++) if (!(e(i) > 0)) throw new Error("Espessura da receita precisa ser maior que zero em todos os vértices.");
  const nrm = normaisPorArea(pos, idx), dir = Float64Array.from(nrm), ext = new Float64Array(pos.length), arv = arvoreDeFaces(pos, idx), viz: Set<number>[] = Array.from({ length: nv }, () => new Set());
  for (let f = 0; f < idx.length; f += 3) for (let k = 0; k < 3; k++) { const a = idx[f + k]!, b = idx[f + (k + 1) % 3]!; viz[a]!.add(b); viz[b]!.add(a); }
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) ext[i * 3 + k] = pos[i * 3 + k]! + nrm[i * 3 + k]! * e(i); // igual ao código atual
  const no = (v: ArrayLike<number>, i: number): V3 => [v[i * 3]!, v[i * 3 + 1]!, v[i * 3 + 2]!], dist = (i: number) => distanciaDaMalha(no(ext, i), pos, idx, arv, e(i) * 1.01);
  const avaliar = () => { const malha = fecharLente(pos, ext, idx); return { malha, x: cruzamentosDaMalha(malha.pos, malha.idx, malha.camadaDaFace) }; };
  let { malha, x } = avaliar(); const antes = x, regiao = new Set<number>();
  const defeituosos = (): Set<number> => {
    const r = new Set<number>(); for (let i = 0; i < nv; i++) if (dist(i) < e(i) - folgaMm) r.add(i);
    for (const f of x.faces) for (let k = 0; k < 3; k++) r.add(malha.idx[f * 3 + k]! % nv); return r;
  };
  const fim = (motivo: string | null, rod: number): ResultadoExterna => {
    let menor = Infinity, exc = 0, mov = 0;
    for (let i = 0; i < nv; i++) { menor = Math.min(menor, dist(i) / e(i)); const t = Math.hypot(ext[i * 3]! - pos[i * 3]!, ext[i * 3 + 1]! - pos[i * 3 + 1]!, ext[i * 3 + 2]! - pos[i * 3 + 2]!); exc = Math.max(exc, t - e(i)); if (regiao.has(i)) mov++; }
    const m = motivo ?? (exc > excessoMaxMm ? `A lente ficou ${exc.toFixed(3)} mm mais grossa que a receita sobre um sulco; o limite é ${excessoMaxMm} mm. Precisa de decisão do protético.` : null);
    return { ok: m === null, motivo: m, externa: ext, malha, antes, depois: x, verticesMovidos: mov, rodadas: rod, menorDistanciaMm: menor * (typeof espessura === "number" ? espessura : 1), maiorExcessoMm: exc };
  };
  const base = cruzamentosDaMalha(pos, idx); if (base.total + base.degeneradas > 0) return fim(`A camada interna já vem com ${base.total} cruzamento(s) e ${base.degeneradas} face(s) sem área: corrigir o recorte do dente antes da lente.`, 0);
  let ruins = defeituosos(), rod = 0;
  for (; ruins.size > 0 && rod < rodadas; rod++) {
    let borda = [...ruins]; for (const i of borda) regiao.add(i);
    for (let a = 0; a < 2 + rod; a++) { const prox: number[] = []; for (const i of borda) for (const j of viz[i]!) if (!regiao.has(j)) { regiao.add(j); prox.push(j); } borda = prox; }
    for (let s = 0; s < 10 * (rod + 1); s++) { const nova = new Map<number, V3>(); for (const i of regiao) { const v = no(dir, i); for (const j of viz[i]!) for (let k = 0; k < 3; k++) v[k]! += dir[j * 3 + k]!; nova.set(i, norma(v)); } for (const [i, v] of nova) dir.set(v, i * 3); }
    for (const i of regiao) { // a esfera vem de fora; cada passo é a folga que ainda existe, por isso nunca atravessa o dente
      const p = no(pos, i), d = no(dir, i), alvo = e(i), em = (t: number): V3 => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]; let t = alvo + excessoMaxMm + 2 * alvo;
      if (distanciaDaMalha(em(t), pos, idx, arv) < alvo) return fim("Há parede do dente na frente da lente: a direção de saída não está livre. Conferir recorte e marcação.", rod + 1);
      for (let k = 0; k < 400; k++) { const s = distanciaDaMalha(em(t), pos, idx, arv) - alvo; if (s < 1e-5) break; t -= s; }
      ext.set(em(t), i * 3);
    }
    ({ malha, x } = avaliar()); ruins = defeituosos();
  }
  // Segunda defesa (25/12/2026): sobra dobra da externa sobre ela mesma quando pontos vizinhos descem por direções diferentes. Alisa só ali e devolve a espessura, sem nunca entrar no dente.
  for (let r = 0; r < relaxamentos && x.total > 0; r++) {
    const zona = new Set<number>(); for (const f of x.faces) for (let k = 0; k < 3; k++) zona.add(malha.idx[f * 3 + k]! % nv);
    let borda = [...zona]; for (let a = 0; a < 2 + Math.floor(r / 3); a++) { const prox: number[] = []; for (const i of borda) for (const j of viz[i]!) if (!zona.has(j)) { zona.add(j); prox.push(j); } borda = prox; }
    for (const i of zona) regiao.add(i);
    for (let v = 0; v < 12; v++) {
      const nova = new Map<number, V3>(); for (const i of zona) { const m: V3 = [0, 0, 0], q = viz[i]!; for (const j of q) for (let k = 0; k < 3; k++) m[k]! += ext[j * 3 + k]! / q.size; const o = no(ext, i); nova.set(i, [o[0] + 0.6 * (m[0] - o[0]), o[1] + 0.6 * (m[1] - o[1]), o[2] + 0.6 * (m[2] - o[2])]); }
      for (const [i, p] of nova) { const d = no(dir, i); for (let k = 0; k < 12; k++) { const falta = e(i) - distanciaDaMalha(p, pos, idx, arv, e(i) * 1.01); if (falta <= folgaMm / 4) break; for (let c = 0; c < 3; c++) p[c]! += d[c]! * Math.max(falta, 1e-4); } ext.set(p, i * 3); }
    }
    ({ malha, x } = avaliar()); ruins = defeituosos(); rod++;
  }
  return fim(x.total + x.degeneradas > 0 ? `Ainda há ${x.total} cruzamento(s), ${x.internoExterno} entre as camadas interna e externa, depois de ${rod} rodada(s).` : ruins.size > 0 ? `${ruins.size} ponto(s) abaixo da espessura da receita depois de ${rod} rodada(s).` : null, rod);
}
