// Arcada superior INVENTADA, só para testar algoritmo: a resposta certa é conhecida por construção. Não representa ninguém e não mede acerto clínico.
import type { Camera } from "../../lib/odonto/segmentacao-tecidos/vistas";
export interface ArcadaSintetica { pos: Float32Array; verdade: Uint8Array; sementes: Array<{ fdi: number; ponto: [number, number, number] }>; margemZ: (x: number, y: number) => number; divisas: number[]; zCentro: number; zPapila: number }
export const ORDEM = [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26], LARG = [10, 6.8, 7, 7.6, 6.6, 8.5, 8.5, 6.6, 7.6, 7, 6.8, 10];
export function sorteio(s: number): () => number { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function arcadaSintetica(op: { passo?: number; ruido?: number; retracao?: number[]; semente?: number; vale?: number; /** Altura das três ondinhas da borda dos incisivos (mamelos), em mm. */ mamelosMm?: number; /** Dentes que faltam: no lugar fica só o rebordo de gengiva. */ ausentes?: number[]; /** Aumenta ou diminui a arcada inteira. */ escala?: number; /** Dentes de trás iguais dos dois lados. Desligado, 24 e 25 são mais finos que 14 e 15, como na versão R8. */ simetrica?: boolean } = {}): ArcadaSintetica {
  const { passo = 0.3, ruido = 0.008, retracao = [13, 23], semente = 7, vale = 0.4, mamelosMm = 0, ausentes = [], escala = 1, simetrica = false } = op, rnd = sorteio(semente), total = LARG.reduce((a, b) => a + b, 0), div = [-total / 2]; for (const l of LARG) div.push(div.at(-1)! + l);
  const curva = (() => { const N = 4000, p: Array<[number, number]> = [], s = [0]; for (let i = 0; i <= N; i++) { const a = -Math.PI * 0.62 + (Math.PI * 1.24 * i) / N; p.push([25 * Math.sin(a), 6 - 34 * Math.cos(a)]); if (i) s.push(s[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1])); } const m = s[N]! / 2; return (x: number) => { let a = 0, b = N; while (b - a > 1) { const c = (a + b) >> 1; if (s[c]! - m <= x) a = c; else b = c; } const k = (x + m - s[a]!) / (s[b]! - s[a]!), dx = p[b]![0] - p[a]![0], dy = p[b]![1] - p[a]![1], l = Math.hypot(dx, dy); return { p: [p[a]![0] + k * dx, p[a]![1] + k * dy] as const, n: [dy / l, -dx / l] as const }; }; })();
  const qual = (s: number) => { let i = 0; while (i < LARG.length - 1 && s > div[i + 1]!) i++; return i; }, zC = 10.6, zP = 7.4;
  const zm = (s: number) => { const i = qual(s), u = Math.min(1, Math.abs((2 * (s - div[i]!)) / LARG[i]! - 1)); return zC - (zC - zP) * u ** 2.2; };
  const NS = Math.round(total / passo), NT = Math.round(46 / passo), P: Array<[number, number, number]> = [], info: Array<[number, number]> = [];
  for (let a = 0; a <= NS; a++) for (let b = 0; b <= NT; b++) {
    const s = div[0]! + (total * a) / NS, t = b / NT, i = qual(s), dd = Math.min(Math.abs(s - div[i]!), Math.abs(s - div[i + 1]!)), post = LARG[i]! > 6.7 && (i % 11 < 3 || (simetrica && i > 8)) ? 1 : 0;
    const seg = 0.42, larg = post ? 4 : 2.6, R = larg * 0.55; let z: number, lado: number, topo = 0; if (t < seg) { z = 15 - (15 - R) * (t / seg); lado = 1; } else if (t > 1 - seg) { z = 15 - (15 - R) * ((1 - t) / seg); lado = -1; } else { const q = ((t - seg) / (1 - 2 * seg)) * Math.PI; z = R - R * Math.sin(q); lado = Math.cos(q); topo = 1; }
    if (mamelosMm && ORDEM[i]! % 10 < 3 && z < 3) z += mamelosMm * (1 - z / 3) ** 2 * 0.5 * (1 - Math.cos(((s - div[i]!) / LARG[i]!) * 6 * Math.PI)) * -1 + mamelosMm * (1 - z / 3) ** 2;
    const falta = ausentes.includes(ORDEM[i]!) && z < zm(s); if (falta) { const mm = zm(s), tm = (seg * (15 - mm)) / (15 - R), q = Math.min(1, Math.max(0, (t - tm) / (1 - 2 * tm))) * Math.PI; lado = Math.cos(q); z = mm + 1e-6 - Math.sin(q); }
    const m = zm(s), coroa = (topo ? 1 : 0.55 + 0.45 * Math.min(1, z / 5) ** 0) * larg * (1 - vale * Math.exp(-((dd / 0.7) ** 2))) * (0.72 + 0.28 * Math.sin(Math.min(1, Math.max(0, z / m)) * Math.PI * 0.75)), acima = Math.max(0, z - m), base = z > m ? larg * (0.72 + 0.28 * Math.sin(Math.PI * 0.75)) * (1 - vale * Math.exp(-((dd / 0.7) ** 2)) * Math.exp(-acima / 1.2)) + 0.75 * (1 - Math.exp(-acima / 0.7)) + acima * 0.12 : coroa;
    const c = curva(s), o = base * lado, r = () => (rnd() - 0.5) * 2 * ruido; P.push([c.p[0] + c.n[0] * o + r(), c.p[1] + c.n[1] * o + r(), z + r()]); info.push([s, falta ? 15 : z]);
  }
  const pos: number[] = [], ver: number[] = [], em = (a: number, b: number) => a * (NT + 1) + b;
  const tri = (i: number, j: number, k: number) => { for (const q of [i, j, k]) pos.push(...P[q]!); const s = (info[i]![0] + info[j]![0] + info[k]![0]) / 3, z = (info[i]![1] + info[j]![1] + info[k]![1]) / 3, q0 = qual(s), perto = s - div[q0]! < div[q0 + 1]! - s ? q0 - 1 : q0 + 1, d = ausentes.includes(ORDEM[q0]!) ? (ORDEM[perto] ?? 1) : ORDEM[q0]!, m = zm(s); ver.push(z > m || ausentes.includes(d) ? 1 : retracao.includes(d) && z > m - 1 ? 100 + d : d); };
  for (let a = 0; a < NS; a++) for (let b = 0; b < NT; b++) { const i = em(a, b), j = em(a + 1, b), k = em(a + 1, b + 1), l = em(a, b + 1); if ((a + b) % 2) { tri(i, k, j); tri(i, l, k); } else { tri(i, l, j); tri(j, l, k); } }
  const sementes = ORDEM.map((fdi, i) => { const s = (div[i]! + div[i + 1]!) / 2; let m = 0, dm = Infinity; info.forEach((v, q) => { if (q % (NT + 1) > NT * 0.42) return; const d = Math.abs(v[0] - s) + Math.abs(v[1] - 5); if (d < dm) { dm = d; m = q; } }); return { fdi, ponto: P[m]! }; });
  return { pos: Float32Array.from(pos, (x) => x * escala), verdade: Uint8Array.from(ver), sementes, margemZ: zm, divisas: div, zCentro: zC, zPapila: zP };
}
/** Pintura simulada: mesma vista, com deslocamento, margem errada e um borrão, como uma IA de imagem erra. */
export function pinturaSimulada(c: Camera, ids: Int32Array, verdade: ArrayLike<number>, op: { dx?: number; dy?: number; ondaPx?: number; borrao?: { x: number; y: number; r: number }; semente?: number } = {}): Uint8Array {
  const { dx = 0, dy = 0, ondaPx = 0, borrao, semente = 1 } = op, W = c.largura, H = c.altura, o = new Uint8Array(W * H * 4), rnd = sorteio(semente), f1 = rnd() * 6, f2 = rnd() * 6;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4, ox = x - dx, oy = y - dy; o[p + 3] = 255; const dentro = ox >= 0 && oy >= 0 && ox < W && oy < H ? ids[oy * W + ox]! : 0; if (!dentro) { o[p] = 0x0b; o[p + 1] = 0x16; o[p + 2] = 0x30; continue; }
    const wy = Math.round(oy + ondaPx * Math.sin(ox / 23 + f1) + ondaPx * 0.6 * Math.sin(ox / 9 + f2)), viz = wy >= 0 && wy < H ? ids[wy * W + ox]! || dentro : dentro, r = verdade[viz - 1]!, b = borrao && Math.hypot(ox - borrao.x, oy - borrao.y) < borrao.r, cor = b || r === 1 ? [0xe8, 0x8f, 0x9a] : r > 100 ? [0xc9, 0xa8, 0x7c] : [0xf2, 0xea, 0xd8]; for (let k = 0; k < 3; k++) o[p + k] = cor[k]! + Math.round((rnd() - 0.5) * 6);
  }
  return o;
}
