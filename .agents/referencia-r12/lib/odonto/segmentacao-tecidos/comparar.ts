// Compara métodos de separação na MESMA malha contra uma referência revisada por gente. Sem referência, só mede concordância, e o texto diz isso.
import type { Topologia } from "./topologia";
import { denteDoRotulo } from "./segmentar";

export interface NotaDente { fdi: number; /** Área em comum dividida pela área somada. */ iou: number; /** Parte do que o método chamou de dente que é gengiva na referência. */ vazaNaGengiva: number; vazaNoVizinho: number; faltou: number }
export interface Comparacao { metodo: string; acertoGengivaDente: number; iouMedio: number; cervicalIou: number | null; dentes: NotaDente[] }
export function compararComReferencia(t: Topologia, metodo: string, rotulo: ArrayLike<number>, referencia: ArrayLike<number>, dentes?: number[]): Comparacao {
  if (rotulo.length !== t.n || referencia.length !== t.n) throw new Error("Os rótulos não são desta malha.");
  const lista = dentes ?? [...new Set(Array.from(referencia, denteDoRotulo))].filter((d) => d > 0).sort((a, b) => a - b), q = new Map(lista.map((d) => [d, { i: 0, a: 0, r: 0, g: 0, v: 0 }]));
  let certo = 0, tot = 0, ci = 0, cu = 0, temC = false;
  for (let f = 0; f < t.n; f++) {
    const r = referencia[f]!, m = rotulo[f]!, a = t.area[f]!, dr = denteDoRotulo(r), dm = denteDoRotulo(m); if (r === 0) continue; // a pessoa não revisou esta face
    tot += a; if (dr > 0 === dm > 0 && m !== 0) certo += a; const cr = r > 100, cm = m > 100; if (cr) temC = true; if (cr && cm && dr === dm) ci += a; if (cr || cm) cu += a;
    const x = q.get(dm); if (x) { x.a += a; if (dr === dm) x.i += a; else if (dr === 0) x.g += a; else x.v += a; } const y = q.get(dr); if (y) y.r += a;
  }
  const n = lista.map((fdi) => { const x = q.get(fdi)!, s = x.a || 1; return { fdi, iou: x.i / (x.a + x.r - x.i || 1), vazaNaGengiva: x.g / s, vazaNoVizinho: x.v / s, faltou: 1 - x.i / (x.r || 1) }; });
  return { metodo, acertoGengivaDente: certo / (tot || 1), iouMedio: n.reduce((s, x) => s + x.iou, 0) / (n.length || 1), cervicalIou: temC ? ci / (cu || 1) : null, dentes: n };
}
