// Diz ONDE e POR QUE a casca dobrou, sem imprimir coordenada nenhuma. Serve para rodar na bancada privada e colar o resultado.
import { cruzamentosDaMalha } from "./autointersecao-exata";
import { fecharLente } from "./camada-externa";

export type CausaProvavel = "paredes_frente_a_frente" | "perto_do_corte" | "sulco_ou_relevo_local";
export interface DobraMedida { faceInterna: number; faceExterna: number; segmentoMm: number; aneisAteOCorteInterna: number; aneisAteOCorteExterna: number; anguloEntreParedesGraus: number; distanciaEntreParedesMm: number; causaProvavel: CausaProvavel }
/** interna/externa com a MESMA numeração de vértices e faces (a externa f nasceu da interna f). `soFaces` limita a pares escolhidos. */
export function diagnosticarDobra(interna: ArrayLike<number>, externa: ArrayLike<number>, idx: ArrayLike<number>, aneisDoCorte = 2): { total: number; porCausa: Record<CausaProvavel, number>; dobras: DobraMedida[] } {
  const nf = idx.length / 3, nv = interna.length / 3, m = fecharLente(interna, externa, idx), c = cruzamentosDaMalha(m.pos, m.idx, m.camadaDaFace, Infinity);
  const viz: Set<number>[] = Array.from({ length: nv }, () => new Set()), uso = new Map<number, number>();
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const a = idx[f * 3 + k]!, b = idx[f * 3 + (k + 1) % 3]!, h = Math.min(a, b) * nv + Math.max(a, b); viz[a]!.add(b); viz[b]!.add(a); uso.set(h, (uso.get(h) ?? 0) + 1); }
  const anel = new Int32Array(nv).fill(-1); let fila: number[] = [];
  for (const [h, n] of uso) if (n === 1) for (const v of [Math.floor(h / nv), h % nv]) if (anel[v]! < 0) { anel[v] = 0; fila.push(v); }
  for (let d = 1; fila.length; d++) { const p: number[] = []; for (const i of fila) for (const j of viz[i]!) if (anel[j]! < 0) { anel[j] = d; p.push(j); } fila = p; }
  const face = (f: number) => {
    const [a, b, q] = [0, 1, 2].map((k) => [0, 1, 2].map((e) => interna[idx[f * 3 + k]! * 3 + e]!)) as [number[], number[], number[]], u = b.map((x, k) => x - a[k]!), v = q.map((x, k) => x - a[k]!);
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(...n) || 1;
    return { n: n.map((x) => x / l), c: a.map((x, k) => (x + b[k]! + q[k]!) / 3), anel: Math.min(...[0, 1, 2].map((k) => { const r = anel[idx[f * 3 + k]!]!; return r < 0 ? Infinity : r; })) };
  };
  const porCausa: Record<CausaProvavel, number> = { paredes_frente_a_frente: 0, perto_do_corte: 0, sulco_ou_relevo_local: 0 }, dobras: DobraMedida[] = [];
  for (const x of c.exemplos) {
    if (!(x.camadas!.includes("interna") && x.camadas!.includes("externa"))) continue;
    const fe = x.camadas![0] === "externa" ? x.faceA : x.faceB, fi = (x.camadas![0] === "externa" ? x.faceB : x.faceA) - nf, i = face(fi), e = face(fe), cos = i.n.reduce((s, v, k) => s + v * e.n[k]!, 0);
    const causaProvavel: CausaProvavel = Math.min(i.anel, e.anel) <= aneisDoCorte ? "perto_do_corte" : cos < 0 ? "paredes_frente_a_frente" : "sulco_ou_relevo_local"; porCausa[causaProvavel]++;
    dobras.push({ faceInterna: fi, faceExterna: fe, segmentoMm: x.segmentoMm, aneisAteOCorteInterna: i.anel, aneisAteOCorteExterna: e.anel, anguloEntreParedesGraus: Math.acos(Math.min(1, Math.max(-1, cos))) * 180 / Math.PI, distanciaEntreParedesMm: Math.hypot(...i.c.map((v, k) => v - e.c[k]!)), causaProvavel });
  }
  return { total: dobras.length, porCausa, dobras };
}
