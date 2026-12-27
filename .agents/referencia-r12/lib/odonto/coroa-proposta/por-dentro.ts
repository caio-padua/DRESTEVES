// Parte de dentro da coroa: a peça que veste o apoio (dente preparado ou pilar do implante) e termina na linha de margem.
// Um só desenho serve aos dois casos: o apoio muda, a conta é a mesma.
// 1) de um ponto fundo no eixo de entrada, lança raios para o apoio e para a forma de fora; as duas superfícies usam os MESMOS raios, então uma nunca cruza a outra;
// 2) dentro: recua do apoio até a folga pedida, medida na perpendicular; onde a parede prenderia a peça, abre o espaço (alívio);
// 3) fora: forma da coroa proposta, com a parte baixa curvada até a margem;
// 4) se houver arcada oposta na posição de mordida, para antes de encostar nela.
// Nada aqui engrossa a peça para esconder falta de espaço: se ficou fina, o resultado diz onde e quanto.
// Folga, espessura e espaço da mordida são valores do protético e do dentista, por material e máquina.
import { distanciaPelaSuperficie, type Topologia } from "../segmentacao-tecidos/topologia";
import { denteDoRotulo, type Segmentacao } from "../segmentacao-tecidos/segmentar";
import { stlBinario } from "../segmentacao-tecidos/lente-por-dente";
import { sha256 } from "../segmentacao-tecidos/revisao";
import { triangulosDoStl } from "../espessura-stl";
import { travaAutointersecao } from "../travas-lente";
import { contornoDe } from "../encaixe/assentamento";
import { provarEncaixe, type LimitesEncaixe, type ProvaDeEncaixe } from "../encaixe/prova-de-encaixe";
import { amostrar, base, distanciaComSinal, esc, menos, ponto, prepararAlvo, quantil, raio, soma, subMalha, tam, un, type Alvo, type Malha, type V3 } from "../encaixe/geometria";
import { arredores, folgaAteVizinho, type CoroaProposta } from "./proposta";
import { atravessou, medirMordida, type Mordida } from "./mordida";

/** Onde a coroa se apoia. `linha` é a margem, em ordem, sobre a superfície do apoio. */
export interface Apoio { tipo: "preparo" | "pilar"; alvo: Alvo; linha: V3[]; origem: string }
export interface OpcoesPorDentro {
  /** Para onde a coroa sai (do apoio para a mordida). Sem isto, procura o eixo que menos prende. Em pilar, usar o eixo do implante. */ eixo?: V3 | undefined;
  /** Aproximação do eixo quando ele não é informado. */ paraBorda: V3;
  folgaMm: number; folgaBordaMm: number; faixaBordaMm: number;
  /** Altura em que a forma de fora se curva até a margem. */ emergenciaMm?: number;
  /** Só em pilar: furo de acesso ao parafuso, no eixo de entrada. */ canalMm?: number;
  /** Arcada oposta na posição de mordida, no mesmo sistema de coordenadas, e o espaço a deixar. */ oposta?: { alvo: Alvo; espacoMm: number } | undefined;
  /** Canino mais pontudo (positivo) ou menos pontudo (negativo), em mm na ponta. */ pontaMm?: number;
  voltas?: number; aneis?: number;
}
export interface LimitesCoroa extends LimitesEncaixe { espessuraMinParedeMm?: number; espessuraMinMordidaMm?: number; /** Quanto pode entrar na arcada oposta. */ mordidaMaxMm?: number }
export interface CoroaCompleta {
  fdi: number; apoio: Apoio["tipo"]; eixo: V3; inclinacaoGraus: number; malha: Malha; facesExternas: number; facesInternas: number;
  /** Superfície de dentro fechada até um ponto fundo: serve para descontar o espaço do dente numa ponte. */ vazio: Malha;
  prova: ProvaDeEncaixe; espessura: { paredeMinMm: number; mordidaMinMm: number; p50Mm: number; onde: V3; situacao: "ENCAIXA" | "FINA" | "SEM_PROVA"; motivo: string };
  /** Inclinação típica da parede do apoio em relação ao eixo. */ paredeGraus: number; aliviadoPct: number; contatos: Array<{ vizinho: number; folgaMm: number }>;
  mordida: Mordida | null; mordidaBaixouMm: number; stl: Buffer; stlSha256: string; avisos: string[]; situacao: "PARA_AJUSTE" | "REVER";
}

/** Apoio a partir do dente preparado já separado no escaneamento. A margem é a borda da separação revisada, ou a linha marcada pela pessoa. */
export function apoioDoPreparo(t: Topologia, s: Segmentacao, fdi: number, linha?: V3[]): Apoio {
  const f0: number[] = []; for (let f = 0; f < t.n; f++) if (denteDoRotulo(s.rotulo[f]!) === fdi) f0.push(f); if (!f0.length) throw new Error(`O dente preparado ${fdi} não foi separado.`);
  const d = distanciaPelaSuperficie(t, f0, 1), perto: number[] = []; for (let f = 0; f < t.n; f++) if (d[f]! <= 0.5) perto.push(f);
  return { tipo: "preparo", alvo: prepararAlvo(subMalha(t.vert, t.idx, perto)), linha: linha ?? contornoDe(subMalha(t.vert, t.idx, f0)), origem: `dente ${fdi} preparado, do escaneamento` };
}
/** Apoio a partir do pilar do implante (arquivo do fabricante ou escaneado), já na posição da boca. */
export function apoioDoPilar(malha: Malha, linha: V3[], origem: string): Apoio { if (linha.length < 8) throw new Error("Informar a linha de margem do pilar."); if (!origem.trim()) throw new Error("Informar de onde veio o pilar (fabricante, modelo e arquivo)."); return { tipo: "pilar", alvo: prepararAlvo(malha), linha, origem }; }

const liso = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); }, mm = (n: number) => n.toFixed(2).replace(".", ",");
/** Eixo em que o apoio menos prende, perto do sentido da mordida. */
export function eixoDeEntrada(a: Apoio, paraBorda: V3, maxGraus = 15): V3 {
  const B = base(paraBorda, Math.abs(paraBorda[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]), h0 = Math.min(...a.linha.map((p) => esc(p, B.d))), am = amostrar(a.alvo).filter((x) => esc(x.p, B.d) > h0 + 0.3 && a.linha.every((q) => tam(menos(q, x.p)) > 0.6)); let melhor = B.d, nota = Infinity;
  for (let i = -maxGraus; i <= maxGraus; i += 2.5) for (let j = -maxGraus; j <= maxGraus; j += 2.5) { if (Math.hypot(i, j) > maxGraus) continue; const e = un(soma(soma(B.d, B.u, Math.tan((i * Math.PI) / 180)), B.v, Math.tan((j * Math.PI) / 180))); let n = Math.hypot(i, j) * 0.002; for (const x of am) { const k = esc(x.normal, e); if (k < 0.2) n += x.area * (0.2 - k) ** 2 * (k < 0 ? 100 : 1); } if (n < nota - 1e-9) { nota = n; melhor = e; } }
  return melhor;
}

export function coroaSobreApoio(c: CoroaProposta, a: Apoio, limites: LimitesCoroa, op: OpcoesPorDentro, boca?: { t: Topologia; s: Segmentacao; vizinhos?: number[] }): CoroaCompleta {
  const { folgaMm, folgaBordaMm, faixaBordaMm, emergenciaMm = 2.5, voltas: N = 180, aneis: K = 64, canalMm = 0, pontaMm = 0 } = op, avisos: string[] = [];
  for (const [n, v] of [["folga", folgaMm], ["folga da borda", folgaBordaMm], ["faixa da borda", faixaBordaMm]] as const) if (!Number.isFinite(v) || v < 0) throw new Error(`Informar ${n} em mm.`);
  if (!(folgaMm > 0) || folgaMm > 0.5 || folgaBordaMm > folgaMm) throw new Error("Folga precisa ser maior que zero, até 0,5 mm, e a da borda não pode passar da do miolo.");
  if (canalMm && a.tipo !== "pilar") throw new Error("Furo de parafuso só existe em coroa sobre implante."); if (canalMm < 0 || canalMm > 4) throw new Error("Furo de parafuso: de 0 a 4 mm.");
  if (Math.abs(pontaMm) > 1) throw new Error("A ponta muda até 1 mm por vez."); if (pontaMm && c.fdi % 10 !== 3) throw new Error("O ajuste de ponta é do canino.");
  const eixo = op.eixo ? un(op.eixo) : eixoDeEntrada(a, un(op.paraBorda)), ref: V3 = Math.abs(eixo[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], B = base(eixo, ref), fora = prepararAlvo(c.malha);
  // margem em volta do eixo: uma altura e um raio para cada direção
  let cen: V3 = [0, 0, 0]; for (const p of a.linha) cen = soma(cen, p, 1 / a.linha.length); const raioMedio = a.linha.reduce((k, p) => { const v = menos(p, cen); return k + tam(soma(v, B.d, -esc(v, B.d))) / a.linha.length; }, 0), O = soma(cen, B.d, -raioMedio);
  const pol = a.linha.map((p) => { const v = menos(p, O); return { a: Math.atan2(esc(v, B.v), esc(v, B.u)), r: Math.hypot(esc(v, B.u), esc(v, B.v)), z: esc(v, B.d) }; }), R = new Float64Array(N).fill(NaN), Z = new Float64Array(N);
  for (let i = 0; i < pol.length; i++) { const p = pol[i]!, q = pol[(i + 1) % pol.length]!; let da = q.a - p.a; da -= 2 * Math.PI * Math.round(da / (2 * Math.PI)); if (Math.abs(da) > 1) throw new Error("A margem não dá a volta no eixo de entrada."); const x0 = (p.a / (2 * Math.PI)) * N, x1 = x0 + (da / (2 * Math.PI)) * N; for (let k = Math.ceil(Math.min(x0, x1)); k <= Math.max(x0, x1); k++) { const w = x1 === x0 ? 0 : (k - x0) / (x1 - x0), j = ((k % N) + N) % N, r = p.r + (q.r - p.r) * w; if (!(R[j]! >= r)) { R[j] = r; Z[j] = p.z + (q.z - p.z) * w; } } }
  if (R.some((x) => Number.isNaN(x))) throw new Error("A margem não dá a volta completa no apoio."); const suave = (v: Float64Array) => { for (let k = 0; k < 4; k++) { const o = v.slice(); for (let i = 0; i < N; i++) v[i] = (o[(i + N - 1) % N]! + 2 * o[i]! + o[(i + 1) % N]!) / 4; } }; suave(R); suave(Z);
  const dir = (i: number, f: number): V3 => { const w = (2 * Math.PI * i) / N, s = Math.sin(f); return [0, 1, 2].map((k) => B.d[k]! * Math.cos(f) + s * (Math.cos(w) * B.u[k]! + Math.sin(w) * B.v[k]!)) as V3; };
  // batida mais de fora: vem de longe para dentro
  const LONGE = 40, pele = (d: V3, m: Alvo) => { const x = raio(soma(O, d, LONGE), [-d[0], -d[1], -d[2]], m, 1e-6, LONGE); return x < Infinity ? LONGE - x : NaN; };
  const dentro = Array.from({ length: N }, () => new Float64Array(K + 1)), rFora = Array.from({ length: N }, () => new Float64Array(K + 1)), ang = Array.from({ length: N }, () => new Float64Array(K + 1)), linha: V3[] = [], M = 240; let buracos = 0;
  for (let i = 0; i < N; i++) {
    const fm = Math.atan2(R[i]!, Z[i]!); if (!(fm > 0.1 && fm < 2.2)) throw new Error("A margem está fora do alcance do eixo de entrada."); const dm = dir(i, fm), rm0 = pele(dm, a.alvo), rm = Number.isNaN(rm0) || Math.abs(rm0 - Math.hypot(R[i]!, Z[i]!)) > 0.5 ? Math.hypot(R[i]!, Z[i]!) : rm0; linha.push(soma(O, dm, rm));
    const ri = new Float64Array(M + 1), re = new Float64Array(M + 1); for (let k = 0; k <= M; k++) { const d = dir(i, (fm * k) / M); ri[k] = k === M ? rm : pele(d, a.alvo); re[k] = pele(d, fora); }
    for (const v of [ri, re]) { const ok = [...v.keys()].filter((k) => !Number.isNaN(v[k]!)); if (ok.length < M * 0.5) throw new Error(v === ri ? "O apoio tem buraco grande demais: escanear de novo." : "A forma de fora não cobre o apoio."); if (v === ri) buracos += M + 1 - ok.length; for (let k = 0, q = 0; k <= M; k++) if (Number.isNaN(v[k]!)) { while (q + 1 < ok.length && ok[q + 1]! < k) q++; const p = ok[q]!, n = ok[Math.min(q + 1, ok.length - 1)]!; v[k] = n > k && p < k ? v[p]! + ((v[n]! - v[p]!) * (k - p)) / (n - p) : v[p]!; } }
    // aneis repartidos pelo comprimento das duas superfícies, para a parede quase reta não ficar com pontos esticados
    const em = (v: Float64Array, k: number): [number, number] => [v[k]! * Math.sin((fm * k) / M), v[k]! * Math.cos((fm * k) / M)], s = new Float64Array(M + 1); for (let k = 1; k <= M; k++) { const [x0, y0] = em(ri, k - 1), [x1, y1] = em(ri, k), [x2, y2] = em(re, k - 1), [x3, y3] = em(re, k); s[k] = s[k - 1]! + Math.hypot(x1 - x0, y1 - y0) + 0.7 * Math.min(1, Math.hypot(x3 - x2, y3 - y2)) + 0.004; }
    for (let k = 0, q = 0; k <= K; k++) { const x = (s[M]! * k) / K; while (q < M - 1 && s[q + 1]! < x) q++; const w = (x - s[q]!) / (s[q + 1]! - s[q]! || 1); ang[i]![k] = (fm * (q + Math.min(1, w))) / M; dentro[i]![k] = ri[q]! + (ri[q + 1]! - ri[q]!) * w; rFora[i]![k] = re[q]! + (re[q + 1]! - re[q]!) * w; }
  }
  if (buracos > 0) avisos.push("O escaneamento do apoio tem falhas pequenas; ali a parte de dentro foi completada em linha lisa.");
  for (const v of [dentro, rFora]) { const m = v.reduce((k, x) => k + x[0]!, 0) / N; for (const x of v) x[0] = m; }
  const p3 = (v: Float64Array[], i: number, k: number) => soma(O, dir(i, ang[i]![k]!), v[i]![k]!), alvoLinha = (p: V3) => { let m = Infinity; for (const q of linha) m = Math.min(m, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2); return Math.sqrt(m); };
  // folga: do lado de fora para dentro, até a distância pedida do apoio
  for (let i = 0; i < N; i++) for (let k = 0; k <= K; k++) {
    if (k === 0 && i) { dentro[i]![0] = dentro[0]![0]!; continue; } const d = dir(i, ang[i]![k]!), b = p3(dentro, i, k), g = k === K ? folgaBordaMm : folgaBordaMm + (folgaMm - folgaBordaMm) * liso(alvoLinha(b) / (faixaBordaMm || 1e-6)); let r = dentro[i]![k]! + 1.5; for (let v = 0; v < 60; v++) { const x = distanciaComSinal(soma(O, d, r), a.alvo).mm - g; if (x < 2e-4) break; r -= Math.max(x, 1e-4); if (r < dentro[i]![k]! - 0.05) { r = dentro[i]![k]!; break; } } dentro[i]![k] = Math.max(r, dentro[i]![k]!);
  }
  // alívio: o que ficaria debaixo de uma parte mais larga do apoio é aberto, senão a peça não entra
  const face = (v: Float64Array[], k0 = 0): Malha => { const pos: number[] = [], idx: number[] = []; for (let i = 0; i < N; i++) for (let k = k0; k <= K; k++) pos.push(...p3(v, i, k)); const L = K + 1 - k0, id = (i: number, k: number) => (i % N) * L + k; for (let i = 0; i < N; i++) for (let k = 0; k + 1 < L; k++) { if (k || k0) idx.push(id(i, k), id(i, k + 1), id(i + 1, k)); idx.push(id(i + 1, k), id(i, k + 1), id(i + 1, k + 1)); } return { pos: Float64Array.from(pos), idx: Int32Array.from(idx) }; };
  let aliviado = 0; const m0 = prepararAlvo(a.alvo), sombra = (p: V3) => raio(soma(p, B.d, 0.02), B.d, m0, 1e-6) < Infinity || [0, 1, 2, 3].some((q) => { const w = (q * Math.PI) / 2; return raio(soma(soma(soma(p, B.u, folgaMm * 0.9 * Math.cos(w)), B.v, folgaMm * 0.9 * Math.sin(w)), B.d, 0.05), B.d, m0, 1e-6) < Infinity; });
  for (let i = 0; i < N; i++) for (let k = 1; k < K; k++) { const d = dir(i, ang[i]![k]!); let r = dentro[i]![k]!; if (k > K - 3) continue; const ini = r; while (r < ini + 3 && sombra(soma(O, d, r))) r += 0.02; if (r > ini) { aliviado++; dentro[i]![k] = r; } }
  if (aliviado > N * K * 0.02) avisos.push(`Em ${((aliviado / (N * K)) * 100).toFixed(0)}% da parte de dentro o apoio prende: a folga foi aberta ali. Rever o preparo ou o eixo.`);
  // fora: curva até a margem; canino mais ou menos pontudo
  for (let i = 0; i < N; i++) { const rm = dentro[i]![K]!, dif = rFora[i]![K]! - rm, v = rFora[i]!; let s = 0, ant = p3(rFora, i, K); const w = new Float64Array(K + 1); w[K] = 1; for (let k = K - 1; k >= 0; k--) { const p = p3(rFora, i, k); s += tam(menos(p, ant)); ant = p; w[k] = 1 - liso(s / emergenciaMm); } for (let k = 0; k <= K; k++) v[k] = v[k]! - dif * w[k]!; v[K] = rm; }
  if (pontaMm) { let pi = 0, pk = 0, h = -Infinity; for (let i = 0; i < N; i++) for (let k = 0; k <= K; k++) { const x = esc(p3(rFora, i, k), B.d); if (x > h) { h = x; pi = i; pk = k; } } const ap = p3(rFora, pi, pk), alto = h - esc(O, B.d), tira = -pontaMm; for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { if (pontaMm > 0) { const q = tam(menos(p3(rFora, i, k), ap)); rFora[i]![k]! += pontaMm * Math.exp(-((q / 1.4) ** 2)); } else { /* menos pontudo: achata suave só o que passa da altura nova */ const y = rFora[i]![k]! * Math.cos(ang[i]![k]!), y0 = alto - 2 * tira; if (y > y0) rFora[i]![k]! *= (y0 + (y - y0) / 2) / y; } } const m = rFora.reduce((x, v) => x + v[0]!, 0) / N; for (const v of rFora) v[0] = m; }
  // mordida: anda de dentro para fora e para antes de chegar na arcada oposta
  let baixou = 0; if (op.oposta) {
    const { alvo, espacoMm } = op.oposta; if (!Number.isFinite(espacoMm) || espacoMm < 0 || espacoMm > 1) throw new Error("Informar o espaço da mordida, de 0 a 1 mm."); const corte = rFora.map((v) => v.slice()), fimAntes = rFora.map((v) => v.slice()); for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const d = dir(i, ang[i]![k]!), ini = dentro[i]![k]!, fim = rFora[i]![k]!; if (distanciaComSinal(soma(O, d, fim), alvo, 12).mm > 6) continue; let r = ini; for (let v = 0; v < 200 && r < fim; v++) { const x = Math.abs(distanciaComSinal(soma(O, d, r), alvo).mm) - espacoMm; if (x < 5e-4) break; r += Math.max(x, 5e-4); } corte[i]![k] = Math.min(r, fim); }
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const novo = k ? corte[i]![k]! : Math.min(...corte.map((v) => v[0]!)); baixou = Math.max(baixou, rFora[i]![k]! - novo); rFora[i]![k] = novo; }
    // entre um ponto e outro a outra arcada pode ter uma quina: confere o meio de cada quadrinho e baixa o que faltar
    for (let v = 0; v < 6; v++) { let mudou = false; for (let i = 0; i < N; i++) for (let k = 0; k + 1 < K; k++) { const j = (i + 1) % N, cs = [[i, k], [j, k], [i, k + 1], [j, k + 1]] as const; let c: V3 = [0, 0, 0]; for (const [x, y] of cs) c = soma(c, p3(rFora, x, y), 0.25); const d = distanciaComSinal(c, alvo, 1.5); if (d.face < 0 || d.mm > espacoMm * 0.5 || !atravessou(c, B.d, alvo)) continue; mudou = true; for (const [x, y] of cs) if (y) { const ini = rFora[x]![y]!; rFora[x]![y] = Math.max(dentro[x]![y]!, ini - (espacoMm * 0.5 - d.mm) - 0.002); baixou = Math.max(baixou, fimAntes[x]![y]! - rFora[x]![y]!); } } if (!mudou) break; }
    if (baixou > 0.02) avisos.push(`A mordida pediu para baixar a coroa em até ${mm(baixou)} mm.`);
  }
  // vizinho: a coroa não pode ficar debaixo da barriga do dente do lado, senão não desce
  const viz = boca ? prepararAlvo(emVolta(boca.t, boca.s, c.fdi, O)) : null; let aparou = 0; if (viz) for (let i = 0; i < N; i++) for (let k = 1; k < K; k++) { const d = dir(i, ang[i]![k]!), ini = rFora[i]![k]!; let r = ini; while (r > dentro[i]![k]! + 0.05 && raio(soma(O, d, r), B.d, viz, 1e-3) < Infinity) r -= 0.01; if (r < ini) { rFora[i]![k] = r - 0.005; aparou = Math.max(aparou, ini - r); } } if (aparou > 0.3) avisos.push(`Para a coroa descer entre os vizinhos, o lado foi aparado em até ${mm(aparou)} mm. Rever o eixo de entrada.`);
  // nunca deixa as camadas se tocarem no arquivo; a espessura real é medida e informada
  let colou = 0; for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) if (rFora[i]![k]! < dentro[i]![k]! + 0.05) { rFora[i]![k] = dentro[i]![k]! + 0.05; if (k < K - 4) colou++; }
  for (const v of rFora) v[0] = Math.max(...rFora.map((x) => x[0]!)); if (colou) avisos.push("Em parte da coroa não sobra espaço para o material.");
  const { malha, nE, nI } = fechar(O, B.d, N, K, dir, ang, rFora, dentro, canalMm / 2), stl = stlBinario(malha.pos, malha.idx, `PAX coroa ${c.fdi} ${a.tipo}`);
  // tudo o que vem a seguir é medido no arquivo REABERTO
  const lido = reabrir(stl, malha.idx.length / 3), trava = travaAutointersecao(malha.pos, malha.idx); if (!trava.medidaPermitida) throw new Error(trava.motivo ?? "A coroa se cruza.");
  const prova = provarEncaixe({ peca: { ...lido, facesExternas: nE, facesInternas: nI }, dente: a.alvo, vizinhanca: viz, eixo, gengiva: ref, contorno: linha, faixaBordaMm, limites }); prova.berco.paraOndeDesliza = "para o lado"; prova.berco.motivo = `Deslize de até ${prova.berco.deslizeMm.toFixed(3).replace(".", ",")} mm para o lado.`; if (canalMm) { prova.borda = bordaDoCanal(prova.borda, lido, nE, nI, linha, a.alvo, limites, B.d, O, canalMm / 2); prova.situacao = (["NAO_ENCAIXA", "SEM_PROVA", "AJUSTA", "ENCAIXA"] as const).find((x) => [prova.folga, prova.entrada, prova.borda, prova.berco].some((y) => y.situacao === x))!; }
  const intA = prepararAlvo(subMalha(lido.pos, lido.idx, Array.from({ length: nI }, (_, i) => nE + i))), E = amostrar(lido, 0, nE).filter((x) => alvoLinha(x.p) > 1.2 && (!canalMm || doEixo(x.p, O, B.d) > canalMm / 2 + 0.3)).map((x) => ({ x: Math.abs(distanciaComSinal(x.p, intA).mm), peso: x.area, p: x.p, topo: esc(x.normal, B.d) > 0.6 }));
  const menor = (l: typeof E) => l.reduce((m, x) => (x.x < m.x ? x : m), { x: Infinity, peso: 0, p: O, topo: false }), par = menor(E.filter((x) => !x.topo)), top = menor(E.filter((x) => x.topo)), lP = limites.espessuraMinParedeMm, lT = limites.espessuraMinMordidaMm, finaP = lP !== undefined && par.x < lP - 1e-3, finaT = lT !== undefined && top.x < lT - 1e-3;
  const espessura: CoroaCompleta["espessura"] = { paredeMinMm: par.x, mordidaMinMm: top.x, p50Mm: quantil(E, 0.5), onde: finaT || (!finaP && top.x < par.x) ? top.p : par.p, ...(lP === undefined || lT === undefined ? { situacao: "SEM_PROVA" as const, motivo: "Medida, mas o perfil não tem a espessura mínima do material." } : finaP || finaT ? { situacao: "FINA" as const, motivo: finaT ? `Na mordida sobram ${mm(top.x)} mm e o material pede ${mm(lT)} mm.` : `Na parede sobram ${mm(par.x)} mm e o material pede ${mm(lP)} mm.` } : { situacao: "ENCAIXA" as const, motivo: "Espessura dentro do mínimo do material." }) };
  const inc = amostrar(a.alvo).filter((x) => esc(menos(x.p, cen), B.d) > 0.5 && Math.abs(esc(x.normal, B.d)) < 0.5).map((x) => ({ x: (Math.asin(esc(x.normal, B.d)) * 180) / Math.PI, peso: x.area })), externa = subMalha(lido.pos, lido.idx, Array.from({ length: nE }, (_, i) => i));
  const contatos = (boca?.vizinhos ?? c.contatos.map((x) => x.vizinho)).flatMap((v) => { if (!boca) return []; const alvo = arredores(boca.t, boca.s, v), lado = Math.sign(esc(menos(ponto(alvo.pos, 0), c.meio), c.aoLongo)) || 1; return [{ vizinho: v, folgaMm: folgaAteVizinho(externa, c.meio, soma([0, 0, 0], c.aoLongo, lado), alvo) }]; });
  let contatoMudou = false; for (const x of contatos) { const y = c.contatos.find((k) => k.vizinho === x.vizinho); if (y && Math.abs(x.folgaMm - y.folgaMm) > 0.03) { contatoMudou = true; avisos.push(`O contato com o ${x.vizinho} ficou em ${mm(x.folgaMm)} mm: conferir se fecha.`); } }
  const mordida = op.oposta ? medirMordida(externa, op.oposta.alvo, B.d) : null; if (!op.oposta) avisos.push("Mordida não conferida: falta a arcada oposta na posição de mordida.");
  if (espessura.situacao === "FINA") avisos.push(`${espessura.motivo} O caminho é ajustar o preparo, a mordida ou o material.`); const lM = limites.mordidaMaxMm; if (mordida && lM !== undefined && mordida.entraMm > lM) avisos.push(`A coroa entra ${mm(mordida.entraMm)} mm nos dentes da outra arcada.`);
  const v = face(dentro), fundo = v.pos.length / 3, vz: number[] = Array.from(v.pos); vz.push(...O); const vi = Array.from(v.idx); for (let i = 0; i < N; i++) vi.push(i * (K + 1) + K, fundo, ((i + 1) % N) * (K + 1) + K); const vazio = soldar({ pos: Float64Array.from(vz), idx: Int32Array.from(vi) });
  const incl = (Math.acos(Math.min(1, esc(eixo, un(op.paraBorda)))) * 180) / Math.PI, situacao = prova.situacao === "ENCAIXA" && espessura.situacao === "ENCAIXA" && op.oposta && !colou && !contatoMudou && !(mordida && lM !== undefined && mordida.entraMm > lM) && c.situacao === "PARA_AJUSTE" ? "PARA_AJUSTE" : "REVER";
  return { fdi: c.fdi, apoio: a.tipo, eixo, inclinacaoGraus: incl, malha, facesExternas: nE, facesInternas: nI, vazio, prova, espessura, paredeGraus: quantil(inc, 0.5), aliviadoPct: (aliviado / (N * K)) * 100, contatos, mordida, mordidaBaixouMm: baixou, stl, stlSha256: sha256(stl), avisos: [...c.avisos, ...avisos], situacao };
}

/** Costura fora + dentro num sólido só. As duas terminam no mesmo ponto da margem. Com canal, abre o furo no eixo. */
function fechar(O: V3, eixo: V3, N: number, K: number, dir: (i: number, f: number) => V3, ang: Float64Array[], fora: Float64Array[], dentro: Float64Array[], furo: number): { malha: Malha; nE: number; nI: number } {
  const pos: number[] = [], novo = (p: V3) => { pos.push(...p); return pos.length / 3 - 1; }, margem = Array.from({ length: N }, (_, i) => novo(soma(O, dir(i, ang[i]![K]!), dentro[i]![K]!)));
  const camada = (v: Float64Array[]) => { const topo = furo ? -1 : novo(soma(O, eixo, v[0]![0]!)), col = Array.from({ length: N }, (_, i) => { const l: number[] = []; let k0 = 1; if (furo) { const ro = (k: number) => v[i]![k]! * Math.sin(ang[i]![k]!); k0 = 0; while (k0 < K && ro(k0) < furo) k0++; if (k0 >= K) throw new Error("O furo do parafuso é maior que a coroa."); const w = (furo - ro(k0 - 1)) / (ro(k0) - ro(k0 - 1) || 1), a = ponto2(O, dir, v, ang, i, k0 - 1), b = ponto2(O, dir, v, ang, i, k0), m = soma(a, menos(b, a), w), h = esc(menos(m, O), eixo), q = dir(i, Math.PI / 2); l.push(novo(soma(soma(O, eixo, h), q, furo))); if (tam(menos(m, b)) < 0.02) k0++; } for (let k = k0; k < K; k++) l.push(novo(ponto2(O, dir, v, ang, i, k))); l.push(margem[i]!); return l; }); return { topo, col }; };
  // costura duas colunas vizinhas com número de pontos diferente, sempre pela diagonal mais curta
  const costurar = (c: ReturnType<typeof camada>): number[] => { const q: number[] = [], P = (i: number) => ponto(pos, i); for (let i = 0; i < N; i++) { const a = c.col[i]!, b = c.col[(i + 1) % N]!; if (c.topo >= 0) q.push(c.topo, a[0]!, b[0]!); let x = 0, y = 0; while (x < a.length - 1 || y < b.length - 1) { const pa = x < a.length - 1 ? tam(menos(P(a[x + 1]!), P(b[y]!))) : Infinity, pb = y < b.length - 1 ? tam(menos(P(b[y + 1]!), P(a[x]!))) : Infinity, resto = a.length - x - (b.length - y); if (pb === Infinity || (pa !== Infinity && (resto > 1 || (resto >= -1 && pa <= pb)))) { q.push(a[x]!, a[x + 1]!, b[y]!); x++; } else { q.push(a[x]!, b[y + 1]!, b[y]!); y++; } } } return q; };
  const E = camada(fora), I = camada(dentro), fe = costurar(E), fi = costurar(I); for (let f = 0; f < fi.length; f += 3) { const x = fi[f + 1]!; fi[f + 1] = fi[f + 2]!; fi[f + 2] = x; } const par: number[] = []; if (furo) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = E.col[i]![0]!, b = E.col[j]![0]!, c = I.col[i]![0]!, d = I.col[j]![0]!; par.push(a, b, d, a, d, c); }
  const idx = Int32Array.from([...fe, ...fi, ...par]), malha = { pos: Float64Array.from(pos), idx }; if (volume(malha) < 0) for (let f = 0; f < idx.length; f += 3) { const x = idx[f + 1]!; idx[f + 1] = idx[f + 2]!; idx[f + 2] = x; } return { malha, nE: fe.length / 3, nI: fi.length / 3 };
}
const ponto2 = (O: V3, dir: (i: number, f: number) => V3, v: Float64Array[], ang: Float64Array[], i: number, k: number) => soma(O, dir(i, ang[i]![k]!), v[i]![k]!), doEixo = (p: V3, O: V3, d: V3) => { const v = menos(p, O); return tam(soma(v, d, -esc(v, d))); };
export function volume(m: Malha): number { let v = 0; for (let f = 0; f < m.idx.length; f += 3) { const a = ponto(m.pos, m.idx[f]!), b = ponto(m.pos, m.idx[f + 1]!), c = ponto(m.pos, m.idx[f + 2]!); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return v; }
/** Junta pontos iguais, para virar sólido de verdade. */
export function soldar(m: Malha): Malha { const k = new Map<string, number>(), pos: number[] = [], de = new Int32Array(m.pos.length / 3); for (let i = 0; i < de.length; i++) { const p = ponto(m.pos, i), c = p.map((x) => Math.round(x * 1e5)).join(); let j = k.get(c); if (j === undefined) { j = pos.length / 3; k.set(c, j); pos.push(...p); } de[i] = j; } const idx: number[] = []; for (let f = 0; f < m.idx.length; f += 3) { const [a, b, c] = [de[m.idx[f]!]!, de[m.idx[f + 1]!]!, de[m.idx[f + 2]!]!]; if (a !== b && b !== c && c !== a) idx.push(a, b, c); } const r = { pos: Float64Array.from(pos), idx: Int32Array.from(idx) }; if (volume(r) < 0) for (let f = 0; f < r.idx.length; f += 3) { const x = r.idx[f + 1]!; r.idx[f + 1] = r.idx[f + 2]!; r.idx[f + 2] = x; } return r; }
function reabrir(stl: Buffer, faces: number): Malha { const bruto = triangulosDoStl(stl); if (!bruto || bruto.length !== faces * 9) throw new Error("O arquivo reaberto não confere com o que foi gravado."); const k = new Map<string, number>(), pos: number[] = [], idx = new Int32Array(bruto.length / 3); for (let i = 0; i < idx.length; i++) { const p = ponto(bruto, i), c = p.join(); let j = k.get(c); if (j === undefined) { j = pos.length / 3; k.set(c, j); pos.push(...p); } idx[i] = j; } return { pos: Float64Array.from(pos), idx }; }
/** Dentes vizinhos em volta do apoio, sem o próprio dente nem a gengiva. */
function emVolta(t: Topologia, s: Segmentacao, fdi: number, O: V3): Malha { const l: number[] = []; for (let f = 0; f < t.n; f++) { const d = denteDoRotulo(s.rotulo[f]!); if (d && d !== fdi && Math.hypot(t.centro[f * 3]! - O[0], t.centro[f * 3 + 1]! - O[1], t.centro[f * 3 + 2]! - O[2]) < 20) l.push(f); } return subMalha(t.vert, t.idx, l); }
/** Com furo, a parte de dentro tem duas bordas; só a da margem é comparada com a linha planejada. */
function bordaDoCanal(b: ProvaDeEncaixe["borda"], m: Malha, nE: number, nI: number, linha: V3[], dente: Alvo, L: LimitesCoroa, d: V3, O: V3, furo: number): ProvaDeEncaixe["borda"] {
  const nv = m.pos.length / 3, uso = new Map<number, number>(); for (let f = nE; f < nE + nI; f++) for (let k = 0; k < 3; k++) { const x = m.idx[f * 3 + k]!, y = m.idx[f * 3 + ((k + 1) % 3)]!, c = Math.min(x, y) * nv + Math.max(x, y); uso.set(c, (uso.get(c) ?? 0) + 1); } const pts = [...new Set([...uso].filter(([, n]) => n === 1).flatMap(([c]) => [Math.floor(c / nv), c % nv]))].map((i) => ponto(m.pos, i)).filter((p) => doEixo(p, O, d) > furo + 0.05);
  const p95 = quantil(pts.map((p) => ({ x: Math.min(...linha.map((q) => tam(menos(p, q)))), peso: 1 })), 0.95), ab = quantil(pts.map((p) => ({ x: Math.abs(distanciaComSinal(p, dente).mm), peso: 1 })), 0.95); if (L.bordaP95MaxMm === undefined || L.aberturaP95MaxMm === undefined) return { ...b, p95Mm: p95, aberturaP95Mm: ab }; const s = p95 > L.bordaP95MaxMm ? "NAO_ENCAIXA" : ab > L.aberturaP95MaxMm ? "AJUSTA" : "ENCAIXA"; return { ...b, p95Mm: p95, maxMm: null, aberturaP95Mm: ab, situacao: s, motivo: s === "ENCAIXA" ? "Borda na linha planejada." : `Borda a ${mm(p95)} mm da linha, aberta ${mm(ab)} mm.` };
}
