// Separa gengiva, dente (um número por dente) e cervical visível, com probabilidade por triângulo.
// Três fontes, com pesos conhecidos: forma da malha (o corte prefere passar no fundo do vale), pintura da IA em várias vistas e correção humana.
// Correção humana é TRAVA: nenhuma pintura ou nova rodada passa por cima. Nada aqui chama IA, inventa raiz ou altera a geometria.
import { distanciaPelaSuperficie, pedacos, type Topologia } from "./topologia";
import type { Evidencia } from "./evidencia-pintura";

/** Mesmos códigos do Lovable: 1 = gengiva, 11 a 48 = dente, 100 + dente = cervical visível. 0 = não decidido. */
export const GENGIVA = 1;
export interface Semente { fdi: number; /** Ponto no meio da face do dente, nas coordenadas do STL. */ ponto: [number, number, number] }
export interface Entrada {
  topo: Topologia;
  /** Separação automática já existente (Lovable ou Manager): 0 ou 1 = gengiva, 2 a 10 = dente sem número, 11 a 48 = dente. Só opina de leve. */ automatico?: ArrayLike<number>;
  pintura?: Evidencia;
  /** Marca por face feita por gente (0 = não marcou). */ humano?: ArrayLike<number> | undefined;
  /** Um clique por dente. */ sementes?: Semente[];
  /** Nome por face vindo do batismo (0 = sem opinião). Só ajuda a separar um dente do outro; não decide gengiva e nunca vence a marca humana. */ nomes?: ArrayLike<number>;
}
export interface Parametros { curvaturaDoVale: number; pesoPintura: number; pesoAutomatico: number; faixaCervicalMm: number; raioSementeMm: number; dentroMin: number; ilhaMinMm2: number }
/** Pontos de partida para calibrar no exame de referência; não são metas clínicas. */
export const PARAMETROS: Readonly<Parametros> = { curvaturaDoVale: 0.35, pesoPintura: 1.5, pesoAutomatico: 0.03, faixaCervicalMm: 1.2, raioSementeMm: 1, dentroMin: 0.5, ilhaMinMm2: 2 };
export interface Segmentacao {
  /** Rótulo por face, na ordem do STL. */ rotulo: Uint8Array; /** Dente da face, também na cervical; 0 = gengiva. */ dente: Uint8Array;
  /** Probabilidade de ser tecido duro e de ser do dente escolhido. */ duro: Float32Array; doDente: Float32Array;
  /** 0 a 1. Junta as duas probabilidades, a discordância entre vistas e a falta de visão. */ confianca: Float32Array;
  dentes: number[]; avisos: string[];
}
const FDI = new Set([1, 2, 3, 4].flatMap((q) => [1, 2, 3, 4, 5, 6, 7, 8].map((d) => q * 10 + d)));
export const ehFdi = (n: number): boolean => FDI.has(n);
export function denteDoRotulo(r: number): number { return r > 100 ? r - 100 : r > GENGIVA ? r : 0; }
const TRAVA = 1e4;

/** 0 = superfície lisa, 1 = vale bem marcado. */
export function forcaDoVale(t: Topologia, aresta: number, vale: number = PARAMETROS.curvaturaDoVale): number { const c = Math.max(0, t.concavo[aresta]!) / vale; return (c * c) / (1 + c * c); }
/** Quanto custa separar duas faces vizinhas: barato no vale, caro na superfície lisa. */
function pesosDaMalha(t: Topologia, vale: number): Float32Array {
  const w = new Float32Array(t.n * 3);
  for (let e = 0; e < w.length; e++) if (t.viz[e]! >= 0) { const c = Math.max(0, t.concavo[e]!) / vale; w[e] = (t.aresta[e]! / t.passo[e]!) * Math.max(0.01, 1 / (1 + c * c * c * c)); }
  return w;
}
/** Acha a probabilidade mais suave que respeita as opiniões (peso p, valor b). Sistema linear, solução única: sem sorteio e sem ordem de visita. Fora de `ativa`, zero. */
function difundir(t: Topologia, w: Float32Array, p: Float32Array, b: Float32Array, ativa: Uint8Array | null): Float32Array {
  const faces: number[] = [], onde = new Int32Array(t.n).fill(-1); for (let f = 0; f < t.n; f++) if (!ativa || ativa[f]) { onde[f] = faces.length; faces.push(f); }
  const m = faces.length, V = new Int32Array(m * 3), G = new Float64Array(m * 3), diag = new Float64Array(m), x = new Float64Array(m), r = new Float64Array(m), z = new Float64Array(m), d = new Float64Array(m), q = new Float64Array(m), saida = new Float32Array(t.n);
  for (let i = 0; i < m; i++) { const f = faces[i]!; let s = p[f]! + 1e-7; for (let k = 0; k < 3; k++) { const g = t.viz[f * 3 + k]!, j = g >= 0 ? onde[g]! : -1; if (j < 0) { V[i * 3 + k] = i; continue; } V[i * 3 + k] = j; G[i * 3 + k] = w[f * 3 + k]!; s += w[f * 3 + k]!; } diag[i] = s; x[i] = b[f]!; }
  const A = (v: Float64Array) => { for (let i = 0, e = 0; i < m; i++, e += 3) q[i] = diag[i]! * v[i]! - G[e]! * v[V[e]!]! - G[e + 1]! * v[V[e + 1]!]! - G[e + 2]! * v[V[e + 2]!]!; };
  A(x); let rz = 0, alvo = 0; for (let i = 0; i < m; i++) { const f = faces[i]!, c = (p[f]! + 1e-7) * b[f]!; r[i] = c - q[i]!; z[i] = r[i]! / diag[i]!; d[i] = z[i]!; rz += r[i]! * z[i]!; alvo += (c * c) / diag[i]!; }
  // a trava humana já nasce resolvida e tem peso enorme: medir só contra ela faria a conta parar antes de decidir o resto da boca
  const fim = Math.min(Math.max(alvo, 1e-12) * 1e-9, Math.max(rz, 1e-300) * 1e-9);
  for (let it = 0; it < 8000 && rz > fim; it++) {
    A(d); let dq = 0; for (let i = 0; i < m; i++) dq += d[i]! * q[i]!; if (!(dq > 0)) break;
    const a = rz / dq; let novo = 0; for (let i = 0; i < m; i++) { x[i]! += a * d[i]!; r[i]! -= a * q[i]!; z[i] = r[i]! / diag[i]!; novo += r[i]! * z[i]!; }
    const be = novo / rz; rz = novo; for (let i = 0; i < m; i++) d[i] = z[i]! + be * d[i]!;
  }
  for (let i = 0; i < m; i++) saida[faces[i]!] = Math.min(1, Math.max(0, x[i]!)); return saida;
}

export function segmentarTecidos(e: Entrada, par: Partial<Parametros> = {}): Segmentacao {
  const t = e.topo, n = t.n, P = { ...PARAMETROS, ...par }, avisos: string[] = [], sementes = e.sementes ?? [];
  for (const [nome, v] of [["automatico", e.automatico], ["humano", e.humano], ["nomes", e.nomes], ["pintura", e.pintura && { length: e.pintura.peso.length / 3 }]] as const) if (v && v.length !== n) throw new Error(`${nome}: ${v.length} faces, mas o STL tem ${n}. Marcação de outro arquivo não é aceita.`);
  for (const s of sementes) if (!ehFdi(s.fdi)) throw new Error(`Número de dente inválido: ${s.fdi}.`);
  if (new Set(sementes.map((s) => s.fdi)).size !== sementes.length) throw new Error("Há dois cliques com o mesmo número de dente.");
  if (e.humano) for (let f = 0; f < n; f++) { const h = e.humano[f]!; if (h !== 0 && h !== GENGIVA && !ehFdi(denteDoRotulo(h))) throw new Error(`Marca humana inválida na face ${f}: ${h}.`); }

  const w = pesosDaMalha(t, P.curvaturaDoVale), daSemente = new Uint8Array(n);
  for (const s of sementes) {
    let m = -1, dm = Infinity; for (let f = 0; f < n; f++) { const d = (t.centro[f * 3]! - s.ponto[0]) ** 2 + (t.centro[f * 3 + 1]! - s.ponto[1]) ** 2 + (t.centro[f * 3 + 2]! - s.ponto[2]) ** 2; if (d < dm) { dm = d; m = f; } }
    if (dm > 4) throw new Error(`O clique do dente ${s.fdi} está a ${Math.sqrt(dm).toFixed(1)} mm da malha.`);
    const d = distanciaPelaSuperficie(t, [m], P.raioSementeMm); for (let f = 0; f < n; f++) if (d[f]! <= P.raioSementeMm) { if (daSemente[f] && daSemente[f] !== s.fdi) throw new Error(`Os cliques dos dentes ${daSemente[f]} e ${s.fdi} estão no mesmo lugar.`); daSemente[f] = s.fdi; }
  }
  // 1) tecido duro contra gengiva
  const p = new Float32Array(n), b = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let so = 0, va = 0; const a = t.area[f]!; const soma = (peso: number, valor: number) => { so += peso; va += peso * valor; };
    if (e.automatico) soma(P.pesoAutomatico * a, e.automatico[f]! > GENGIVA ? 1 : 0);
    if (e.pintura) { const g = e.pintura.peso[f * 3]!, d = e.pintura.peso[f * 3 + 1]! + e.pintura.peso[f * 3 + 2]!; if (g + d > 0) soma(P.pesoPintura * a * (g + d), d / (g + d)); }
    if (daSemente[f]) soma(TRAVA * a, 1);
    const h = e.humano?.[f] ?? 0; if (h) { so = TRAVA * TRAVA * Math.max(a, 1e-6); va = h === GENGIVA ? 0 : so; }
    p[f] = so; b[f] = so > 0 ? va / so : P.dentroMin;
  }
  if (!p.some((v) => v > 0)) throw new Error("Sem nenhuma informação para separar: falta separação automática, pintura, clique ou marcação.");
  const duro = difundir(t, w, p, b, null), solido = new Uint8Array(n); for (let f = 0; f < n; f++) solido[f] = duro[f]! >= P.dentroMin ? 1 : 0;
  // ilhas pequenas sem mão humana voltam para o tecido em volta
  for (const lado of [1, 0]) for (const g of pedacos(t, (f) => solido[f] === lado)) if (g.areaMm2 < P.ilhaMinMm2 && !g.faces.some((f) => (e.humano?.[f] ?? 0) !== 0 || daSemente[f])) for (const f of g.faces) solido[f] = 1 - lado;

  // 2) cada dente contra os outros, só dentro do tecido duro
  const nomes = new Set<number>(sementes.map((s) => s.fdi)); const contagem = new Map<number, number>();
  for (let f = 0; f < n; f++) { const h = denteDoRotulo(e.humano?.[f] ?? 0); if (h) nomes.add(h); const a = e.automatico?.[f] ?? 0; if (ehFdi(a) && solido[f]) contagem.set(a, (contagem.get(a) ?? 0) + t.area[f]!); }
  if (!sementes.length) for (const [d, a] of contagem) if (a >= 5) nomes.add(d); // com cliques, só vale o que a pessoa numerou
  const dentes = [...nomes].sort((a, b2) => a - b2), dente = new Uint8Array(n), doDente = new Float32Array(n), segundo = new Float32Array(n);
  if (!dentes.length) avisos.push("Nenhum dente numerado: só gengiva e tecido duro foram separados.");
  // Duas passadas: a primeira parte dos cliques; a segunda reforça o miolo já decidido, e a dúvida que sobra fica só perto do contato entre dentes.
  for (const passada of [1, 2]) { const antes = Uint8Array.from(dente), miolo = Float32Array.from(doDente, (v, f) => v - segundo[f]!); dente.fill(0); doDente.fill(0); segundo.fill(0); for (const d of dentes) {
    const pd = new Float32Array(n), bd = new Float32Array(n);
    for (let f = 0; f < n; f++) { if (!solido[f]) continue; const a = t.area[f]!, h = denteDoRotulo(e.humano?.[f] ?? 0), s = daSemente[f]!, au = e.automatico?.[f] ?? 0; if (h) { pd[f] = TRAVA * TRAVA * Math.max(a, 1e-6); bd[f] = h === d ? 1 : 0; } else if (s) { pd[f] = TRAVA * a; bd[f] = s === d ? 1 : 0; } else if (nomes.has(e.nomes?.[f] ?? 0)) { pd[f] = 0.5 * a; bd[f] = e.nomes![f] === d ? 1 : 0; } else if (nomes.has(au)) { pd[f] = P.pesoAutomatico * a; bd[f] = au === d ? 1 : 0; } else if (passada === 2 && miolo[f]! >= 0.2) { pd[f] = 0.5 * a; bd[f] = antes[f] === d ? 1 : 0; } }
    const x = difundir(t, w, pd, bd, solido);
    for (let f = 0; f < n; f++) if (solido[f]) { if (x[f]! > doDente[f]!) { segundo[f] = doDente[f]!; doDente[f] = x[f]!; dente[f] = d; } else if (x[f]! > segundo[f]!) segundo[f] = x[f]!; }
  } }
  // cada dente é um pedaço só: sobra solta fica sem número e vai para a revisão
  for (const d of dentes) { const g = pedacos(t, (f) => dente[f] === d); if (!g.length) avisos.push(`Dente ${d}: nenhuma face encontrada.`); for (const x of g.slice(1)) if (!x.faces.some((f) => denteDoRotulo(e.humano?.[f] ?? 0) === d)) for (const f of x.faces) { dente[f] = 0; doDente[f] = 0; segundo[f] = 0; } }

  for (const d of dentes) { // dente sem clique acaba engolido pelo vizinho: largura impossível denuncia
    let L = 0; const q: number[] = []; for (let f = 0; f < n; f += 3) if (dente[f] === d) q.push(f); const c = [0, 1, 2].map((k) => q.reduce((s, f) => s + t.centro[f * 3 + k]!, 0) / (q.length || 1)); for (const f of q) L = Math.max(L, Math.hypot(...[0, 1, 2].map((k) => t.centro[f * 3 + k]! - c[k]!)));
    if (L > 9) avisos.push(`Dente ${d}: maior do que um dente costuma ser. Pode haver dois dentes juntos ou faltar um clique.`);
  }
  const divisa = new Map<string, [number, number]>(); // divisa entre dentes que não passa por um vale também denuncia clique esquecido
  for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) { const g = t.viz[f * 3 + k]!; if (g <= f || !dente[f] || !dente[g] || dente[f] === dente[g]) continue; const c = [dente[f]!, dente[g]!].sort((x, y) => x - y).join(" e "), v = divisa.get(c) ?? [0, 0], l = t.aresta[f * 3 + k]!; v[0] += l; v[1] += l * forcaDoVale(t, f * 3 + k, P.curvaturaDoVale); divisa.set(c, v); }
  for (const [c, [l, v]] of divisa) if (l > 3 && v / l < 0.3) avisos.push(`Entre os dentes ${c} a divisa não segue um vale. Pode haver dois dentes juntos ou faltar um clique.`);
  // 3) cervical visível: precisa ser vista na pintura E estar junto da gengiva, medindo pela superfície
  const rotulo = new Uint8Array(n); for (let f = 0; f < n; f++) rotulo[f] = !solido[f] ? GENGIVA : dente[f]!;
  if (e.pintura || e.humano) {
    let c = new Float32Array(n), q = new Float32Array(n);
    if (e.pintura) for (let f = 0; f < n; f++) if (solido[f]) { const d = e.pintura.peso[f * 3 + 1]!, x = e.pintura.peso[f * 3 + 2]!; c[f] = x * t.area[f]!; q[f] = (d + x) * t.area[f]!; }
    for (let r = 0; r < 3; r++) { const c2 = Float32Array.from(c), q2 = Float32Array.from(q); for (let f = 0; f < n; f++) if (solido[f]) for (let k = 0; k < 3; k++) { const g = t.viz[f * 3 + k]!; if (g >= 0 && solido[g]) { c2[f]! += c[g]!; q2[f]! += q[g]!; } } c = c2; q = q2; }
    const org: number[] = []; for (let f = 0; f < n; f++) if (!solido[f]) org.push(f);
    const dist = distanciaPelaSuperficie(t, org, P.faixaCervicalMm);
    for (let f = 0; f < n; f++) { const h = e.humano?.[f] ?? 0; if (h) { rotulo[f] = h; continue; } if (dente[f] && q[f]! > 0 && c[f]! / q[f]! >= 0.5 && dist[f]! <= P.faixaCervicalMm) rotulo[f] = 100 + dente[f]!; }
  }
  // 4) confiança
  const confianca = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    if (e.humano?.[f]) { confianca[f] = 1; continue; }
    let v = Math.abs(2 * duro[f]! - 1); for (let k = 0; k < 3; k++) { const g = t.viz[f * 3 + k]!; if (g >= 0 && solido[g] !== solido[f]) v = Math.max(v, forcaDoVale(t, f * 3 + k, P.curvaturaDoVale)); } // corte no fundo de um vale nítido é corte seguro
    if (solido[f] && dentes.length) v = Math.min(v, dente[f] ? Math.max(0, doDente[f]! - segundo[f]!) : 0);
    if (e.pintura) { const g = e.pintura.peso[f * 3]!, d = e.pintura.peso[f * 3 + 1]! + e.pintura.peso[f * 3 + 2]!; if (g + d > 0) v = Math.min(v, Math.abs(g - d) / (g + d)); else v = Math.min(v, 0.5); } // ninguém viu: nunca é "certeza"
    confianca[f] = v;
  }
  if (e.pintura?.recusadas.length) avisos.push(...e.pintura.recusadas.map((r) => `Vista ${r.id} recusada: ${r.motivo}.`));
  return { rotulo, dente, duro, doDente, confianca, dentes, avisos };
}
