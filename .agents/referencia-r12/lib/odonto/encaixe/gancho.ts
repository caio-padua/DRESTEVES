// Gancho da borda: a lente passa por cima da borda que morde e desce um pouco por trás, em vez de ficar só colada na frente.
// Côncavo na lente, convexo no dente, sempre liso: acompanha o relevo que o dente tem, sem criar dente de serra.
// O gancho só existe se a peça ainda entrar: por isso o eixo se inclina para a borda, e o que prenderia fica de fora do recorte.
// Medida do gancho e desgaste do dente são decisão do dentista. Aqui são parâmetros.
import type { Topologia } from "../segmentacao-tecidos/topologia";
import type { Segmentacao } from "../segmentacao-tecidos/segmentar";
import { base, esc, soma, un, type V3 } from "./geometria";

export interface OpcoesGancho { /** Quanto a lente desce por trás, a partir da borda que morde. */ palatinoMm: number; /** Inclinação máxima da entrada, da frente para a borda. */ inclinacaoMaxGraus?: number }
export interface RegiaoDoGancho { /** Face da frente, a borda e a faixa de trás permitida. */ dentro: (f: number) => boolean; atras: (f: number) => boolean; bordaEm: (x: number) => number; u: V3 }

const COS_FRENTE = 0.25;
/** Separa frente, borda e trás de um dente. A altura da borda é lida em cada ponto da largura, para seguir borda reta, inclinada ou com ondas. */
export function regiaoDoGancho(t: Topologia, s: Segmentacao, fdi: number, facial: V3, gengiva: V3, palatinoMm: number): RegiaoDoGancho {
  if (!Number.isFinite(palatinoMm) || palatinoMm <= 0 || palatinoMm > 2) throw new Error("O gancho precisa ter mais que zero e até 2 mm.");
  if (fdi % 10 > 3) throw new Error(`Dente ${fdi}: o gancho de borda vale para incisivos e caninos.`);
  const { u, d } = base(facial, gengiva), g = un(gengiva), passo = 0.4, em = (f: number, e: V3) => t.centro[f * 3]! * e[0] + t.centro[f * 3 + 1]! * e[1] + t.centro[f * 3 + 2]! * e[2], minimo = new Map<number, number>();
  for (let f = 0; f < t.n; f++) if (s.dente[f] === fdi) { const k = Math.round(em(f, u) / passo); minimo.set(k, Math.min(minimo.get(k) ?? Infinity, em(f, g))); }
  if (!minimo.size) throw new Error(`Dente ${fdi} não foi separado.`);
  const k0 = Math.min(...minimo.keys()), k1 = Math.max(...minimo.keys()), v: number[] = []; for (let k = k0; k <= k1; k++) v.push(minimo.get(k) ?? v[v.length - 1]!);
  const l = v.map((_, i) => { let a = 0, p = 0; for (let j = -2; j <= 2; j++) { const q = v[i + j]; if (q !== undefined) { const w = 3 - Math.abs(j); a += q * w; p += w; } } return a / p; });
  const bordaEm = (x: number) => { const k = Math.min(l.length - 1, Math.max(0, x / passo - k0)), i = Math.floor(k), w = k - i; return l[i]! * (1 - w) + (l[i + 1] ?? l[i]!) * w; };
  const n = (f: number) => t.normal[f * 3]! * d[0] + t.normal[f * 3 + 1]! * d[1] + t.normal[f * 3 + 2]! * d[2], atras = (f: number) => s.dente[f] === fdi && n(f) < 0;
  return { u, bordaEm, atras, dentro: (f) => n(f) >= COS_FRENTE || em(f, g) - bordaEm(em(f, u)) <= palatinoMm };
}
export const inclinar = (facial: V3, gengiva: V3, graus: number): V3 => { const { v, d } = base(facial, gengiva), a = (graus * Math.PI) / 180, sinal = esc(v, gengiva) > 0 ? -1 : 1; return un(soma(soma([0, 0, 0], d, Math.cos(a)), v, sinal * Math.sin(a))); };
/** Menor inclinação que aproveita (quase) todo o gancho pedido sem perder a frente. */
export function eixoDoGancho(area: (eixo: V3) => number, facial: V3, gengiva: V3, maxGraus = 70): { eixo: V3; graus: number } {
  const r: Array<{ g: number; a: number }> = []; for (let g = 0; g <= maxGraus; g += 5) { let a = 0; try { a = area(inclinar(facial, gengiva, g)); } catch { a = 0; } r.push({ g, a }); }
  const m = Math.max(...r.map((x) => x.a)); if (!(m > 0)) throw new Error("Não há direção em que a lente com gancho entre."); const g = r.find((x) => x.a >= 0.985 * m)!.g; return { eixo: inclinar(facial, gengiva, g), graus: g };
}
