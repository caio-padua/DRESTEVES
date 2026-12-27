// Encaixe por construção (a ideia "foguete de ré" do Lovable, feita em malha de verdade).
// 1) escolhe o eixo em que a peça entra com menos retenção; 2) vê o dente por esse eixo e desce uma esfera do tamanho da folga até encostar;
// 3) a face interna é o lugar onde a esfera parou. Assim ela nunca toca o dente, nunca prende e a folga é medida na perpendicular, também na parede inclinada.
// A folga é parâmetro do laboratório (material, cimento, máquina). Nada aqui é tolerância clínica.
import { distanciaPelaSuperficie, type Topologia } from "../segmentacao-tecidos/topologia";
import { denteDoRotulo, type Segmentacao } from "../segmentacao-tecidos/segmentar";
import { direcoesFaciais, recortarFace, type Recorte } from "../segmentacao-tecidos/lente-por-dente";
import type { Eixos } from "../segmentacao-tecidos/vistas";
import { eixoDoGancho, regiaoDoGancho, type OpcoesGancho } from "./gancho";
import { amostrar, base, distanciaComSinal, esc, ponto, prepararAlvo, raio, soma, subMalha, tam, un, type Alvo, type Malha, type V3 } from "./geometria";

type P2 = [number, number];
/** Toque fino do protético na linha já traçada: perto de `ponto`, a borda anda `mm` sobre o dente (positivo = a lente cresce, negativo = recua), sumindo suave até `larguraMm`. */
export interface AjusteDaLinha { ponto: V3; mm: number; larguraMm: number }
export interface OpcoesAssentamento { ajustes?: AjusteDaLinha[] | undefined; eixos: Eixos; /** Espaço do cimento no miolo. */ folgaMm: number; /** Espaço junto à borda. */ folgaBordaMm: number; /** Largura em que a folga passa da borda para o miolo. */ faixaBordaMm: number; passoMm?: number; recuoDaGengivaMm?: number; recuoDoVizinhoMm?: number | undefined; /** Força o eixo, por decisão do protético. */ eixo?: V3; /** Lente que abraça a borda. Sem isto, vai só até onde a frente alcança. */ gancho?: OpcoesGancho | undefined }
export interface Assentamento { /** Para cada ponto da linha, a direção sobre o dente em que a lente cresce. */ paraFora: V3[]; /** Trechos em que a linha encosta na gengiva ou passa para outro dente. */ linhaForaDoDente: number; /** Quanto a lente desceu de fato por trás da borda, em mm (0 sem gancho). */ ganchoMm: number; fdi: number; eixo: V3; inclinacaoGraus: number; interna: Malha; /** 0 na cervical, 1 na borda incisal. */ altura: Float64Array; distBordaMm: Float64Array; /** Linha planejada da borda, sobre o dente. */ contorno: V3[]; alvo: Alvo; vizinhanca: Alvo | null; recorte: Recorte; folgaMm: number; folgaBordaMm: number; faixaBordaMm: number; elevacoes: number; /** Quanto a linha alisada se afastou do serrilhado dos triângulos do recorte. */ desvioDoRecorteMm: number }

/** Área da face que prende (normal contra a saída, com `margem` graus de sobra). */
function areaPresa(m: Malha, d: V3, margem: number): number { let a = 0; const s = Math.sin((margem * Math.PI) / 180); for (const x of amostrar(m)) if (esc(x.normal, d) < s) a += x.area; return a; }
export function escolherEixo(rec: Malha, frente: V3, gengiva: V3, maxGraus = 20): V3 {
  const { u, v, d } = base(frente, gengiva); let melhor = d, nota = Infinity;
  for (let i = -maxGraus; i <= maxGraus; i += 5) for (let j = -maxGraus; j <= maxGraus; j += 5) { if (Math.hypot(i, j) > maxGraus) continue; const e = un(soma(soma(d, u, Math.tan((i * Math.PI) / 180)), v, Math.tan((j * Math.PI) / 180))); const n = areaPresa(rec, e, 0) * 100 + areaPresa(rec, e, 5) * 10 + areaPresa(rec, e, 12) + Math.hypot(i, j) * 0.02; if (n < nota - 1e-9) { nota = n; melhor = e; } }
  return melhor;
}
/** Maior contorno do recorte, em ordem. */
export function contornoDe(m: Malha): V3[] {
  const seg = new Map<number, number>(), nv = m.pos.length / 3, tem = new Set<number>(); for (let f = 0; f < m.idx.length; f += 3) for (let k = 0; k < 3; k++) tem.add(m.idx[f + k]! * nv + m.idx[f + ((k + 1) % 3)]!);
  for (const c of tem) { const a = Math.floor(c / nv), b = c % nv; if (!tem.has(b * nv + a)) seg.set(a, b); } let maior: number[] = [], mm = 0;
  while (seg.size) { const ini = seg.keys().next().value as number, l = [ini]; let a = seg.get(ini)!, c = 0; seg.delete(ini); while (a !== ini) { l.push(a); const b = seg.get(a); if (b === undefined) break; seg.delete(a); a = b; } for (let i = 0; i < l.length; i++) c += tam(soma(ponto(m.pos, l[i]!), ponto(m.pos, l[(i + 1) % l.length]!), -1)); if (c > mm) { mm = c; maior = l; } }
  if (maior.length < 8) throw new Error("O recorte do dente não tem contorno fechado."); return maior.map((i) => ponto(m.pos, i));
}
function reamostrar(p: P2[], passo: number): P2[] { let c = 0; const s = [0]; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; c += Math.hypot(b[0] - a[0], b[1] - a[1]); s.push(c); } const n = Math.max(16, Math.round(c / passo)), r: P2[] = []; for (let k = 0, i = 0; k < n; k++) { const x = (c * k) / n; while (s[i + 1]! < x) i++; const a = p[i]!, b = p[(i + 1) % p.length]!, w = (x - s[i]!) / (s[i + 1]! - s[i]! || 1); r.push([a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]); } return r; }
const cruza = (a: P2, b: P2, c: P2, d: P2) => { const o = (p: P2, q: P2, r: P2) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };

export function assentar(t: Topologia, s: Segmentacao, fdi: number, op: OpcoesAssentamento): Assentamento {
  const { folgaMm, folgaBordaMm, faixaBordaMm, passoMm: h = 0.13 } = op;
  for (const [n, v] of [["folga", folgaMm], ["folga da borda", folgaBordaMm], ["faixa da borda", faixaBordaMm]] as const) if (!Number.isFinite(v) || v < 0) throw new Error(`Informar ${n} em mm.`);
  if (!(folgaMm > 0) || folgaMm > 0.5 || folgaBordaMm > folgaMm) throw new Error("Folga precisa ser maior que zero, até 0,5 mm, e a da borda não pode passar da do miolo.");
  const g = un(op.eixos.gengiva), dirs = direcoesFaciais(t, s, op.eixos), facial = dirs.get(fdi); if (!facial) throw new Error(`Dente ${fdi} não foi separado.`);
  const gancho = op.gancho ? regiaoDoGancho(t, s, fdi, facial, g, op.gancho.palatinoMm) : null;
  const corta = (d: V3) => recortarFace(t, s, fdi, { eixos: op.eixos, recuoDaGengivaMm: op.recuoDaGengivaMm ?? 0.2, recuoDoVizinhoMm: op.recuoDoVizinhoMm, regiao: gancho?.dentro }, new Map(dirs).set(fdi, d));
  const eixo = op.eixo ? un(op.eixo) : gancho ? eixoDoGancho((e) => corta(e).areaMm2, facial, g, op.gancho!.inclinacaoMaxGraus).eixo : escolherEixo(corta(facial), facial, g), rec = corta(eixo), B = base(eixo, g), emUV = (p: V3): P2 => [esc(p, B.u), esc(p, B.v)];
  // apoio = o dente e mais 0,5 mm de superfície em volta: sem isso a malha acabaria bem na borda da peça e a esfera passaria por fora dela
  const doDente: number[] = [], outros: number[] = [], c0 = ponto(rec.pos, 0), nucleo: number[] = []; for (let f = 0; f < t.n; f++) if (denteDoRotulo(s.rotulo[f]!) === fdi) nucleo.push(f); const volta = distanciaPelaSuperficie(t, nucleo, 1.5);
  for (let f = 0; f < t.n; f++) if (volta[f]! <= 0.5) doDente.push(f); else if (Math.abs(t.centro[f * 3]! - c0[0]) + Math.abs(t.centro[f * 3 + 1]! - c0[1]) + Math.abs(t.centro[f * 3 + 2]! - c0[2]) < 30) outros.push(f);
  const alvo = prepararAlvo(subMalha(t.vert, t.idx, doDente)), vizinhanca = outros.length ? prepararAlvo(subMalha(t.vert, t.idx, outros)) : null;
  // contorno alisado no plano do eixo: tira o serrilhado dos triângulos; o desvio máximo é medido e informado
  const bruto = contornoDe(rec); let c = reamostrar(bruto.map(emUV), h); for (let v = 0; v < 24; v++) c = c.map((p, i) => { const a = c[(i + c.length - 1) % c.length]!, b = c[(i + 1) % c.length]!; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  const uvB = bruto.map(emUV); let desvioDoRecorteMm = 0; for (const p of c) { let m = Infinity; for (let i = 0; i < uvB.length; i++) { const a = uvB[i]!, b = uvB[(i + 1) % uvB.length]!, ex = b[0] - a[0], ey = b[1] - a[1], w = Math.min(1, Math.max(0, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey || 1))); m = Math.min(m, Math.hypot(p[0] - a[0] - w * ex, p[1] - a[1] - w * ey)); } desvioDoRecorteMm = Math.max(desvioDoRecorteMm, m); }
  let topo = -Infinity; for (let i = 0; i < alvo.pos.length / 3; i++) topo = Math.max(topo, esc(ponto(alvo.pos, i), B.d)); topo += folgaMm + 0.5;
  const em = (p: P2, a: number): V3 => soma(soma(soma([0, 0, 0], B.u, p[0]), B.v, p[1]), B.d, a), pele = (p: P2): V3 | null => { const r = raio(em(p, topo), [-B.d[0], -B.d[1], -B.d[2]], alvo); return r < Infinity ? em(p, topo - r) : null; };
  // direção em que a linha cresce, deitada sobre a superfície do dente: assim 0,05 mm pedido é 0,05 mm no dente, mesmo com o eixo inclinado
  const giro = Math.sign(c.reduce((k, p, i) => { const q = c[(i + 1) % c.length]!; return k + p[0] * q[1] - q[0] * p[1]; }, 0)), crescer = (i: number): V3 => { const a = c[(i + c.length - 2) % c.length]!, b = c[(i + 2) % c.length]!, x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, p = pele(c[i]!), fora = soma(soma([0, 0, 0], B.u, (giro * y) / l), B.v, (-giro * x) / l); if (!p) return fora; const f = distanciaComSinal(p, alvo).face * 3, n: V3 = [alvo.normal[f]!, alvo.normal[f + 1]!, alvo.normal[f + 2]!], k = esc(n, B.d); return k > 0.05 ? un(soma(fora, B.d, -esc(fora, n) / k)) : fora; };
  for (const aj of op.ajustes ?? []) {
    if (!Number.isFinite(aj.mm) || Math.abs(aj.mm) > 1 || !(aj.larguraMm >= 0.3) || aj.ponto.some((x) => !Number.isFinite(x))) throw new Error("Ajuste da linha inválido: até 1 mm por toque, com largura de pelo menos 0,3 mm.");
    const P = c.map(pele), d = P.map((p) => (p ? tam(soma(p, aj.ponto, -1)) : Infinity)), i0 = d.indexOf(Math.min(...d)); if (!(d[i0]! < 1)) throw new Error("O ponto do ajuste está longe da linha deste dente.");
    c = c.map((p, i) => { const r = P[i] && P[i0] ? tam(soma(P[i]!, P[i0]!, -1)) : Infinity; if (r >= aj.larguraMm) return p; const m = aj.mm * 0.5 * (1 + Math.cos((Math.PI * r) / aj.larguraMm)), q = crescer(i); return [p[0] + m * esc(q, B.u), p[1] + m * esc(q, B.v)]; });
  }
  const paraFora = c.map((_, i) => crescer(i)); let linhaForaDoDente = 0; for (const p of c) { const q = pele(p); if (!q) { linhaForaDoDente++; continue; } const f = distanciaComSinal(q, alvo).face; if (s.dente[doDente[f]!] !== fdi) linhaForaDoDente++; }
  for (let i = 0; i < c.length; i++) for (let j = i + 2; j < c.length; j++) if ((i !== 0 || j !== c.length - 1) && cruza(c[i]!, c[i + 1]!, c[j]!, c[(j + 1) % c.length]!)) throw new Error(`Dente ${fdi}: vista pelo eixo de entrada, a borda dobra sobre ela mesma. Rever eixo ou recorte.`);
  const lado = (x: number, y: number): { s: number; q: P2 } => { let m = Infinity, q: P2 = [x, y], dentro = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) { const a = c[j]!, b = c[i]!; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) dentro = !dentro; const ex = b[0] - a[0], ey = b[1] - a[1], w = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))), px = a[0] + w * ex, py = a[1] + w * ey, d = (x - px) ** 2 + (y - py) ** 2; if (d < m) { m = d; q = [px, py]; } } return { s: Math.sqrt(m) * (dentro ? 1 : -1), q }; };
  // grade regular; nó perto do contorno anda até ele, e a célula cortada termina exatamente no contorno
  const x0 = Math.min(...c.map((p) => p[0])) - h, y0 = Math.min(...c.map((p) => p[1])) - h, W = Math.ceil((Math.max(...c.map((p) => p[0])) + h - x0) / h) + 1, H = Math.ceil((Math.max(...c.map((p) => p[1])) + h - y0) / h) + 1, nos: Array<{ p: P2; s: number }> = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p: P2 = [x0 + i * h, y0 + j * h], l = lado(...p); nos.push(Math.abs(l.s) < 0.35 * h ? { p: l.q, s: 0 } : { p, s: l.s }); }
  const uv: P2[] = [], borda: number[] = [], id = new Map<string, number>(), idx: number[] = [], no = (k: string, p: P2, d: number) => { let i = id.get(k); if (i === undefined) { i = uv.length; id.set(k, i); uv.push(p); borda.push(d); } return i; };
  const tri = (q: [number, number, number]) => { const r: number[] = []; if (!q.some((a) => nos[a]!.s > 0)) return; for (let k = 0; k < 3; k++) { const a = q[k]!, b = q[(k + 1) % 3]!, A = nos[a]!, C = nos[b]!; if (A.s >= 0) r.push(no(`${a}`, A.p, A.s)); if (A.s * C.s < 0) { const w = A.s / (A.s - C.s); r.push(no(a < b ? `${a}-${b}` : `${b}-${a}`, [A.p[0] + (C.p[0] - A.p[0]) * w, A.p[1] + (C.p[1] - A.p[1]) * w], 0)); } } for (let k = 1; k + 1 < r.length; k++) { const [a, b, e] = [uv[r[0]!]!, uv[r[k]!]!, uv[r[k + 1]!]!]; if ((b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]) > 1e-7) idx.push(r[0]!, r[k]!, r[k + 1]!); } };
  for (let j = 0; j + 1 < H; j++) for (let i = 0; i + 1 < W; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; if ((i + j) % 2) { tri([a, b, e]); tri([a, e, d]); } else { tri([a, b, d]); tri([b, e, d]); } }
  const folga = (d: number) => { const k = faixaBordaMm > 0 ? Math.min(1, d / faixaBordaMm) : 1; return folgaBordaMm + (folgaMm - folgaBordaMm) * k * k * (3 - 2 * k); }, pos = new Float64Array(uv.length * 3), contorno: V3[] = [];
  const descer = (p: P2, alvoMm: number): number => { let a = topo; for (let k = 0; k < 600; k++) { const falta = Math.abs(distanciaComSinal(em(p, a), alvo).mm) - alvoMm; if (falta < 2e-4) return a; a -= falta; if (a < topo - 40) break; } throw new Error(`Dente ${fdi}: há um furo no dente na vista do eixo de entrada. Rever a separação ou o escaneamento.`); };
  for (let i = 0; i < uv.length; i++) pos.set(em(uv[i]!, descer(uv[i]!, folga(borda[i]!))), i * 3);
  for (const p of c) { const r = raio(em(p, topo), [-B.d[0], -B.d[1], -B.d[2]], alvo); contorno.push(r < Infinity ? em(p, topo - r) : em(p, descer(p, 0.001))); }
  // entre um nó e outro a face é plana e o dente não: sobe só onde a folga ficou menor que a pedida
  const interna: Malha = { pos, idx: Int32Array.from(idx) }; let elevacoes = 0;
  for (let r = 0; r < 6; r++) { const sobe = new Map<number, number>(); let k = 0; for (const a of amostrar(interna)) { const f = Math.floor(k++ / 4), v = [0, 1, 2].map((j) => idx[f * 3 + j]!), quer = folga(v.reduce((x, i) => x + borda[i]!, 0) / 3), falta = quer - distanciaComSinal(a.p, alvo).mm; if (falta > 0.002) for (const i of v) sobe.set(i, Math.max(sobe.get(i) ?? 0, falta)); } if (!sobe.size) break; elevacoes += sobe.size; for (const [i, q] of sobe) pos.set(soma(ponto(pos, i), B.d, q), i * 3); }
  let ganchoMm = 0; if (gancho) for (const f of rec.faces) if (gancho.atras(f)) { const p = ponto(t.centro, f); ganchoMm = Math.max(ganchoMm, esc(p, g) - gancho.bordaEm(esc(p, gancho.u))); }
  const alt = new Float64Array(uv.length); let mn = Infinity, mx = -Infinity; for (let i = 0; i < alt.length; i++) { alt[i] = esc(ponto(pos, i), g); mn = Math.min(mn, alt[i]!); mx = Math.max(mx, alt[i]!); } for (let i = 0; i < alt.length; i++) alt[i] = (mx - alt[i]!) / (mx - mn || 1);
  return { ganchoMm, paraFora, linhaForaDoDente, fdi, eixo, inclinacaoGraus: (Math.acos(Math.min(1, esc(eixo, un(facial)))) * 180) / Math.PI, interna, altura: alt, distBordaMm: Float64Array.from(borda), contorno, alvo, vizinhanca, recorte: rec, folgaMm, folgaBordaMm, faixaBordaMm, elevacoes, desvioDoRecorteMm };
}
