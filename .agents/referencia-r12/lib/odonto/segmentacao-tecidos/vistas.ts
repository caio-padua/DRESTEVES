// Vistas da arcada feitas no servidor: a MESMA câmera desenha a foto que a IA pinta e diz qual triângulo está em cada pixel.
// Recupera o caminho do Lovable (ScanCanvas.tsx) sem depender do navegador, e acrescenta a vista por dentro (palatina/lingual).
import type { Topologia } from "./topologia";

type V3 = [number, number, number];
/** mvp em colunas, como no three.js: as câmeras salvas pelo Lovable também servem. */
export interface Camera { id: string; largura: number; altura: number; mvp: number[]; /** Da peça para a câmera. */ direcao: V3 }
/** Eixos no sistema do próprio STL. Arquivo da ficha de estudo: frente = -y, gengiva = +z (arcada superior). */
export interface Eixos { frente: V3; gengiva: V3 }
export const FUNDO: V3 = [0x0b, 0x16, 0x30];
const esc = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], un = (a: V3): V3 => { const l = Math.hypot(...a); if (!(l > 0)) throw new Error("Eixo da arcada inválido."); return [a[0] / l, a[1] / l, a[2] / l]; };
const vet = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function camerasClinicas(t: Topologia, eixos: Eixos, largura = 1536, altura = 1024): Camera[] {
  const f = un(eixos.frente), g = un(eixos.gengiva); if (Math.abs(esc(f, g)) > 0.2) throw new Error("Frente e gengiva precisam ser perpendiculares.");
  const lado = un(vet(g, f)), giro = (graus: number, sobe = 0): V3 => { const a = (graus * Math.PI) / 180, b = (sobe * Math.PI) / 180; return [0, 1, 2].map((k) => (f[k]! * Math.cos(a) + lado[k]! * Math.sin(a)) * Math.cos(b) + g[k]! * Math.sin(b)) as V3; };
  const vistas: Array<[string, V3]> = [["frente", giro(0)], ["lado_a_45", giro(-45)], ["lado_a_90", giro(-90)], ["lado_b_45", giro(45)], ["lado_b_90", giro(90)], ["oclusal", giro(0, -85)], ["por_dentro", giro(180, -35)]];
  return vistas.map(([id, dir]) => {
    const z = un(dir), x = un(vet(g, z)), y = vet(z, x), lim = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < t.vert.length; i += 3) { const p: V3 = [t.vert[i]!, t.vert[i + 1]!, t.vert[i + 2]!]; [x, y, z].forEach((e, k) => { const s = esc(p, e); lim[k * 2] = Math.min(lim[k * 2]!, s); lim[k * 2 + 1] = Math.max(lim[k * 2 + 1]!, s); }); }
    const meio = [0, 1, 2].map((k) => (lim[k * 2]! + lim[k * 2 + 1]!) / 2), mm = Math.max((lim[1]! - lim[0]!) / largura, (lim[3]! - lim[2]!) / altura) * 1.08, sx = 2 / (mm * largura), sy = 2 / (mm * altura), sz = -2 / ((lim[5]! - lim[4]!) * 1.1 || 1);
    return { id, largura, altura, direcao: z, mvp: [x[0] * sx, y[0] * sy, z[0] * sz, 0, x[1] * sx, y[1] * sy, z[1] * sz, 0, x[2] * sx, y[2] * sy, z[2] * sz, 0, -meio[0]! * sx, -meio[1]! * sy, -meio[2]! * sz, 1] };
  });
}

/** Número da face + 1 em cada pixel (0 = fundo). Só a superfície mais próxima da câmera aparece. */
export function facesPorPixel(t: Topologia, c: Camera): Int32Array {
  if (c.mvp.length !== 16) throw new Error("Câmera sem matriz completa.");
  const W = c.largura, H = c.altura, ids = new Int32Array(W * H), prof = new Float32Array(W * H).fill(Infinity), nv = t.vert.length / 3, tela = new Float64Array(nv * 3), m = c.mvp;
  for (let i = 0; i < nv; i++) {
    const x = t.vert[i * 3]!, y = t.vert[i * 3 + 1]!, z = t.vert[i * 3 + 2]!, w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
    if (!(w > 0)) { tela[i * 3] = NaN; continue; }
    tela[i * 3] = ((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w + 1) * 0.5 * W; tela[i * 3 + 1] = (1 - (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w) * 0.5 * H; tela[i * 3 + 2] = (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!) / w;
  }
  for (let f = 0; f < t.n; f++) {
    const a = t.idx[f * 3]! * 3, b = t.idx[f * 3 + 1]! * 3, d = t.idx[f * 3 + 2]! * 3, ax = tela[a]!, ay = tela[a + 1]!, bx = tela[b]!, by = tela[b + 1]!, dx = tela[d]!, dy = tela[d + 1]!;
    const ar = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax); if (!(Math.abs(ar) > 1e-9)) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, dx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, dx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, dy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, dy) - 0.5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, u = ((bx - px) * (dy - py) - (by - py) * (dx - px)) / ar, v = ((dx - px) * (ay - py) - (dy - py) * (ax - px)) / ar, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue;
      const z = u * tela[a + 2]! + v * tela[b + 2]! + w * tela[d + 2]!, q = y * W + x; if (z < prof[q]!) { prof[q] = z; ids[q] = f + 1; }
    }
  }
  return ids;
}

/** Foto cinza da vista (RGBA), no enquadramento exato que a pintura precisa devolver. */
export function fotoCinza(t: Topologia, c: Camera, ids: Int32Array): Uint8Array {
  const o = new Uint8Array(ids.length * 4), d = c.direcao;
  for (let q = 0; q < ids.length; q++) {
    const f = ids[q]! - 1; o[q * 4 + 3] = 255;
    if (f < 0) { o[q * 4] = FUNDO[0]; o[q * 4 + 1] = FUNDO[1]; o[q * 4 + 2] = FUNDO[2]; continue; }
    const l = Math.abs(t.normal[f * 3]! * d[0] + t.normal[f * 3 + 1]! * d[1] + t.normal[f * 3 + 2]! * d[2]), g = Math.round(95 + 140 * l); o[q * 4] = o[q * 4 + 1] = o[q * 4 + 2] = g;
  }
  return o;
}
