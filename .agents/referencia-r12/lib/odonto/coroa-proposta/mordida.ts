// Conferência da mordida parada: quanto a peça toca, entra ou fica longe da arcada oposta, na posição de mordida que veio do escaneamento.
// Não simula mastigação nem movimento de lado: isso pede articulador ou registro de movimento.
import { amostrar, base, distanciaComSinal, esc, ponto, raio, soma, un, type Alvo, type Malha, type V3 } from "../encaixe/geometria";

export interface Mordida { /** Maior profundidade em que a peça entra na outra arcada; 0 se não entra. */ entraMm: number; /** Menor distância, quando não entra. */ menorMm: number; /** Área a menos de 0,05 mm da outra arcada. */ contatoMm2: number; /** Centros dos pontos de contato, do maior para o menor. */ pontos: Array<{ centro: V3; areaMm2: number }> }
/** `paraBorda` = sentido em que a peça olha para a outra arcada. */
export function medirMordida(externa: Malha, oposta: Alvo, paraBorda: V3, toqueMm = 0.05): Mordida {
  let entraMm = 0, menorMm = Infinity, contatoMm2 = 0; const toque: Array<{ p: V3; area: number }> = [];
  for (const a of amostrar(externa)) { if (esc(a.normal, paraBorda) < -0.2) continue; const d = distanciaComSinal(a.p, oposta, 3); if (d.face < 0) continue; let x = d.mm; if (x < 0 && !atravessou(a.p, paraBorda, oposta)) x = -x; if (x < 0) entraMm = Math.max(entraMm, -x); menorMm = Math.min(menorMm, x); if (x <= toqueMm) { contatoMm2 += a.area; toque.push({ p: a.p, area: a.area }); } }
  // junta amostras a menos de 0,7 mm no mesmo ponto de contato
  const pontos: Mordida["pontos"] = [], solto = new Set(toque.map((_, i) => i)); while (solto.size) { const ini = solto.values().next().value as number, fila = [ini]; solto.delete(ini); let area = 0, c: V3 = [0, 0, 0]; while (fila.length) { const a = toque[fila.pop()!]!; area += a.area; c = soma(c, a.p, a.area); for (const j of solto) { const b = toque[j]!.p; if (Math.hypot(a.p[0] - b[0], a.p[1] - b[1], a.p[2] - b[2]) < 0.7) { solto.delete(j); fila.push(j); } } } pontos.push({ centro: soma([0, 0, 0], c, 1 / area), areaMm2: area }); }
  return { entraMm, menorMm: Math.max(0, menorMm), contatoMm2, pontos: pontos.sort((a, b) => b.areaMm2 - a.areaMm2) };
}
/** A arcada oposta é malha aberta: perto do fim dela o sinal engana. Só conta como entrada se a superfície oposta está mesmo atrás do ponto, também olhando um pouco para os lados. */
export function atravessou(p: V3, d: V3, o: Alvo): boolean { const B = base(d, Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]); let n = 0; for (const [x, y] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]] as const) if (raio(p, un(soma(soma(soma([0, 0, 0], B.d, -1), B.u, x), B.v, y)), o, 0, 3) < Infinity) n++; return n >= 4; }
/** Espaço livre entre o dente preparado e a outra arcada, antes de desenhar. É a primeira conta: se não cabe material, nenhuma coroa resolve. */
export function espacoSobreOPreparo(apoio: Alvo, oposta: Alvo, paraBorda: V3): { menorMm: number; onde: V3 } {
  let menorMm = Infinity, onde: V3 = [0, 0, 0]; for (let i = 0; i < apoio.pos.length / 3; i++) { const p = ponto(apoio.pos, i), x = Math.abs(distanciaComSinal(p, oposta, 6).mm); if (raio(p, paraBorda, oposta, 0, 12) === Infinity) continue; if (x < menorMm) { menorMm = x; onde = p; } } return { menorMm, onde };
}
