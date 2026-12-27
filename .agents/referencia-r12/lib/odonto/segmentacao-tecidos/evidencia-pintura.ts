// Da pintura da IA para os triângulos. Parte do Lovable (tissue-projection.ts), com cinco defesas novas:
//   1) cada vista dá UMA opinião por triângulo, qualquer que seja o número de pixels (antes, uma vista com 10 pixels vencia seis vistas);
//   2) superfície vista de lado pesa menos; 3) a pintura é conferida e realinhada contra o contorno da peça, ou recusada;
//   4) pixel de borda pesa menos; 5) a discordância entre vistas fica guardada e vira dúvida, não some na média.
import type { Topologia } from "./topologia";
import type { Camera } from "./vistas";

export const TECIDO = { NADA: 0, GENGIVA: 1, DENTE: 2, CERVICAL: 3 } as const;
/** Por face: peso de gengiva, dente e cervical (soma = quanto se viu, em "vistas de frente"). */
export interface Evidencia { peso: Float32Array; vistas: Uint8Array; aceitas: string[]; recusadas: Array<{ id: string; motivo: string }> }
export interface Alinhamento { dx: number; dy: number; sobreposicao: number }
export const LIMITES_PINTURA = { sobreposicaoMin: 0.93, deslocamentoMaxPx: 24, pixelsParaOpiniaoCheia: 4 } as const;

export function novaEvidencia(n: number): Evidencia { return { peso: new Float32Array(n * 3), vistas: new Uint8Array(n), aceitas: [], recusadas: [] }; }

function hsv(r: number, g: number, b: number): [number, number, number] {
  const M = Math.max(r, g, b), d = M - Math.min(r, g, b); let h = 0;
  if (d > 0) h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60; return [h < 0 ? h + 360 : h, M === 0 ? 0 : d / M, M / 255];
}
export function saturacaoDaCor(hex: string): number { const v = Number.parseInt(hex.slice(1), 16); if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error("Cor do esmalte inválida."); return hsv((v >> 16) & 255, (v >> 8) & 255, v & 255)[1]; }
/** Mesmas faixas de cor do Lovable (classifyPixel), para que as pinturas já pagas continuem valendo. */
export function tecidoDoPixel(r: number, g: number, b: number, satEsmalte: number): 0 | 1 | 2 | 3 {
  const [h, s, v] = hsv(r, g, b); if (v < 0.28 || b > r) return 0;
  if ((h >= 330 || h <= 16) && s >= 0.25) return 1;
  if (v >= 0.55 && s < satEsmalte + 0.09) return 2;
  return h > 16 && h <= 50 && s >= satEsmalte + 0.12 && s < 0.5 && v >= 0.6 ? 3 : 0;
}

/** Procura o deslocamento em que o contorno pintado cai sobre o contorno da peça. Pintura redesenhada em outra forma não passa. */
export function alinharPintura(ids: Int32Array, rgba: ArrayLike<number>, W: number, H: number, maxPx: number = LIMITES_PINTURA.deslocamentoMaxPx): Alinhamento {
  const peca = new Uint8Array(W * H), pint = new Uint8Array(W * H);
  for (let q = 0; q < W * H; q++) { peca[q] = ids[q]! > 0 ? 1 : 0; const r = rgba[q * 4]!, g = rgba[q * 4 + 1]!, b = rgba[q * 4 + 2]!; pint[q] = Math.max(r, g, b) >= 72 && b <= r + 8 ? 1 : 0; }
  const nota = (dx: number, dy: number, p: number) => { let i = 0, u = 0; for (let y = 0; y < H; y += p) for (let x = 0; x < W; x += p) { const X = x + dx, Y = y + dy, a = peca[y * W + x]!, b = X >= 0 && Y >= 0 && X < W && Y < H ? pint[Y * W + X]! : 0; i += a & b; u += a | b; } return u ? i / u : 0; };
  let m = { dx: 0, dy: 0, s: nota(0, 0, 4) }; const testa = (dx: number, dy: number, p: number) => { const s = nota(dx, dy, p); if (s > m.s) m = { dx, dy, s }; };
  for (let dy = -maxPx; dy <= maxPx; dy += 4) for (let dx = -maxPx; dx <= maxPx; dx += 4) testa(dx, dy, 4);
  const c = { ...m }; m.s = nota(c.dx, c.dy, 2); for (let dy = c.dy - 3; dy <= c.dy + 3; dy++) for (let dx = c.dx - 3; dx <= c.dx + 3; dx++) testa(dx, dy, 2);
  return { dx: m.dx, dy: m.dy, sobreposicao: nota(m.dx, m.dy, 1) };
}

/** Soma uma vista pintada. Devolve false (e registra o motivo) se a pintura não corresponde à peça. */
export function somarVista(e: Evidencia, t: Topologia, c: Camera, ids: Int32Array, rgba: ArrayLike<number>, satEsmalte: number): boolean {
  const W = c.largura, H = c.altura, recusar = (motivo: string) => { e.recusadas.push({ id: c.id, motivo }); return false; };
  if (ids.length !== W * H || rgba.length !== W * H * 4) return recusar("imagem com tamanho diferente da vista");
  const al = alinharPintura(ids, rgba, W, H);
  if (al.sobreposicao < LIMITES_PINTURA.sobreposicaoMin) return recusar(`a pintura não cobre a mesma forma da peça (${Math.round(al.sobreposicao * 100)}% de sobreposição; mínimo ${LIMITES_PINTURA.sobreposicaoMin * 100}%)`);
  const cor = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x + al.dx, Y = y + al.dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const p = (Y * W + X) * 4; cor[y * W + x] = tecidoDoPixel(rgba[p]!, rgba[p + 1]!, rgba[p + 2]!, satEsmalte); }
  const soma = new Map<number, [number, number, number]>();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const q = y * W + x, id = ids[q]!, k = cor[q]!; if (!id || !k) continue;
    const firme = cor[q - 1] === k && cor[q + 1] === k && cor[q - W] === k && cor[q + W] === k ? 1 : 0.35;
    let s = soma.get(id - 1); if (!s) { s = [0, 0, 0]; soma.set(id - 1, s); } s[k - 1]! += firme;
  }
  for (const [f, s] of soma) {
    const tot = s[0] + s[1] + s[2], frente = Math.abs(t.normal[f * 3]! * c.direcao[0] + t.normal[f * 3 + 1]! * c.direcao[1] + t.normal[f * 3 + 2]! * c.direcao[2]);
    const w = frente * Math.min(1, tot / LIMITES_PINTURA.pixelsParaOpiniaoCheia); for (let k = 0; k < 3; k++) e.peso[f * 3 + k]! += (w * s[k]!) / tot; e.vistas[f]!++;
  }
  e.aceitas.push(c.id); return true;
}
