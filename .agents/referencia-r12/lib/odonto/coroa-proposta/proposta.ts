// Coroa para o dente que falta: forma inicial fechada, na posição e na proporção da boca, para o protético ajustar.
// Ordem: 1) dente do outro lado, espelhado; 2) se ele também falta, modelo anatômico do mesmo dente, na proporção medida dos dentes que a pessoa tem.
// É a mesma ordem do motor do DRESTEVES (chooseAnatomy). As medidas típicas também vêm de lá. O que este arquivo acrescenta: proporção da arcada, espaço repartido quando faltam vizinhos, contato medido e mapa do que foi copiado e do que foi completado.
// Só a forma de fora. A parte de dentro depende de onde a coroa se apoia (preparo, implante ou ponte) e não é inventada aqui.
import { buccolingual } from "@/lib/arch-teeth";
import { crownSize } from "@/lib/implants";
import { distanciaPelaSuperficie, type Topologia } from "../segmentacao-tecidos/topologia";
import { denteDoRotulo, type Segmentacao } from "../segmentacao-tecidos/segmentar";
import { direcoesFaciais, stlBinario } from "../segmentacao-tecidos/lente-por-dente";
import type { Eixos } from "../segmentacao-tecidos/vistas";
import { travaAutointersecao } from "../travas-lente";
import { sha256 } from "../segmentacao-tecidos/revisao";
import { distanciaComSinal, esc, menos, ponto, prepararAlvo, raio, soma, subMalha, un, vet, type Alvo, type Malha, type V3 } from "../encaixe/geometria";

const ARCO = { superior: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], inferior: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38] };
export const contralateral = (fdi: number) => fdi + (Math.floor(fdi / 10) % 2 === 1 ? 10 : -10);
export interface Medida { larguraMm: number; profundidadeMm: number; alturaMm: number }
interface Quadro { o: V3; u: V3; d: V3; c: V3 } // u = ao longo da arcada, d = para fora, c = para a borda que morde
interface DenteMedido extends Medida { quadro: Quadro; malha: Malha }
/** Modelo anatômico na posição dele: superfície da coroa, com as três direções. A origem e a licença ficam escritas no resultado. */
export interface ModeloAnatomico { malha: Malha; paraFora: V3; paraBorda: V3; origem: string }
export interface OpcoesCoroa { eixos: Eixos; /** Espaço deixado em cada contato; valor do protético. */ contatoMm: number; /** Só é chamado se o dente do outro lado não servir. */ modelo?: (fdi: number) => ModeloAnatomico | null; /** Ignora o outro lado, por decisão do protético. */ usarModelo?: boolean; detalhe?: number; /** O dente existe, mas está preparado (coto): a forma de fora vem do outro lado ou do modelo, e a de dentro é feita depois, sobre o coto. */ preparado?: boolean; /** Superfície do próprio dente escaneado antes do preparo, na mesma posição de boca: quando existe, é a melhor forma de fora, e não se espelha nada. */ antes?: Malha; /** Outros cotos e espaços da mesma peça (ponte): não servem de molde, de vizinho nem de proporção. */ ignorar?: number[] }
export interface CoroaProposta { fdi: number; origem: "outro_lado" | "modelo" | "antes_do_preparo"; deQue: string; medida: Medida; /** Centro da coroa e direção ao longo da arcada, para medir o contato de novo depois de qualquer mudança. */ meio: V3; aoLongo: V3; proporcao: Medida & { dentesUsados: number }; malha: Malha; /** 1 = copiado de superfície real; 0 = completado pelo programa. */ copiado: Uint8Array; copiadoPct: number; contatos: Array<{ vizinho: number; folgaMm: number }>; esticouLarguraPct: number; stl: Buffer; stlSha256: string; avisos: string[]; situacao: "PARA_AJUSTE" | "REVER" }

const mediana = (v: number[]) => { const o = [...v].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m]! : (o[m - 1]! + o[m]!) / 2; };
function medir(t: Topologia, s: Segmentacao, fdi: number, facial: V3, gengiva: V3): DenteMedido {
  const f0: number[] = []; for (let f = 0; f < t.n; f++) if (denteDoRotulo(s.rotulo[f]!) === fdi) f0.push(f); const malha = subMalha(t.vert, t.idx, f0), c = un(soma([0, 0, 0], gengiva, -1)), d = un(soma(facial, c, -esc(facial, c))), u = un(vet(c, d));
  return { malha, ...caixa(malha, u, d, c) };
}
function caixa(m: Malha, u: V3, d: V3, c: V3): Medida & { quadro: Quadro } { const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity], e = [u, d, c]; for (let i = 0; i < m.pos.length / 3; i++) for (let k = 0; k < 3; k++) { const x = esc(ponto(m.pos, i), e[k]!); a[k] = Math.min(a[k]!, x); b[k] = Math.max(b[k]!, x); } let o: V3 = [0, 0, 0]; for (let k = 0; k < 3; k++) o = soma(o, e[k]!, (a[k]! + b[k]!) / 2); return { larguraMm: b[0]! - a[0]!, profundidadeMm: b[1]! - a[1]!, alturaMm: b[2]! - a[2]!, quadro: { o, u, d, c } }; }

/** Bola de triângulos quase iguais. */
function bola(nivel: number): { v: V3[]; idx: number[] } {
  const p = (1 + Math.sqrt(5)) / 2, v = ([[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]] as V3[]).map(un);
  let idx = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let n = 0; n < nivel; n++) { const m = new Map<string, number>(), r: number[] = [], meio = (a: number, b: number) => { const k = a < b ? `${a}-${b}` : `${b}-${a}`; let i = m.get(k); if (i === undefined) { i = v.length; m.set(k, i); v.push(un(soma(v[a]!, v[b]!))); } return i; }; for (let f = 0; f < idx.length; f += 3) { const [a, b, c] = [idx[f]!, idx[f + 1]!, idx[f + 2]!], x = meio(a, b), y = meio(b, c), z = meio(c, a); r.push(a, x, z, b, y, x, c, z, y, x, y, z); } idx = r; }
  return { v, idx };
}
/** Fecha a coroa: do centro dela, lança raios em todas as direções. Onde há superfície, copia; no contato e na base, onde o escaneamento não viu, completa com curva lisa. Medidas em fração da caixa do dente. */
function fecharEmFracao(m: Malha, q: Quadro, tam: Medida, nivel: number, /** 0 = contato cheio; 0,7 = contato quase plano. */ plano = 0.6): { v: V3[]; idx: number[]; copiado: Uint8Array } {
  const L: V3 = [tam.larguraMm, tam.profundidadeMm, tam.alturaMm], e = [q.u, q.d, q.c], pos = new Float64Array(m.pos.length); for (let i = 0; i < pos.length / 3; i++) { const x = menos(ponto(m.pos, i), q.o); for (let k = 0; k < 3; k++) pos[i * 3 + k] = esc(x, e[k]!) / L[k]!; }
  const alvo = prepararAlvo({ pos, idx: m.idx }), B = bola(nivel), n = B.v.length, r = new Float64Array(n), copiado = new Uint8Array(n), viz: number[][] = Array.from({ length: n }, () => []); for (let i = 0; i < B.idx.length; i += 3) for (let k = 0; k < 3; k++) viz[B.idx[i + k]!]!.push(B.idx[i + ((k + 1) % 3)]!);
  // o ponto de partida fica abaixo do meio: assim o raio enxerga a vertente das cúspides por trás do sulco
  const BAIXO: V3 = [0, 0, -0.2]; let soma0 = 0, c = 0; for (let i = 0; i < n; i++) { const x = raio(BAIXO, B.v[i]!, alvo); if (x < 2) { r[i] = x; copiado[i] = 1; soma0 += x; c++; } } if (c < n * 0.25) throw new Error("A superfície de origem cobre muito pouco do dente para virar coroa.");
  // tira batida solta que atravessou buraco estreito
  for (let i = 0; i < n; i++) if (copiado[i] && viz[i]!.filter((j) => copiado[j]).length <= 1) copiado[i] = 0;
  // completa pelo inverso do raio: assim um buraco cercado por uma borda plana fecha plano, e o contato não vira uma barriga que invade o vizinho
  const w = new Float64Array(n), passo = Math.acos(Math.min(1, esc(B.v[B.idx[0]!]!, B.v[B.idx[1]!]!))), ganho = 1 / Math.cos(passo * plano); for (let i = 0; i < n; i++) w[i] = copiado[i] ? 1 / r[i]! : c / soma0;
  for (let k = 0; k < 4000; k++) { let mx = 0; for (let i = 0; i < n; i++) if (!copiado[i]) { let a = 0; for (const j of viz[i]!) a += w[j]!; a = (a / viz[i]!.length) * ganho; mx = Math.max(mx, Math.abs(a - w[i]!)); w[i] = a; } if (mx < 1e-6) break; } for (let i = 0; i < n; i++) if (!copiado[i]) r[i] = 1 / w[i]!;
  return { v: B.v.map((d, i) => soma(BAIXO, d, r[i]!)), idx: B.idx, copiado };
}

/** Fecha um dente escaneado, no lugar dele: completa as faces de contato que o escaneamento não viu. */
export function completarDente(m: Malha, paraFora: V3, paraBorda: V3, detalhe = 5, plano = 0.25): { malha: Malha; copiado: Uint8Array } {
  const c = un(paraBorda), d = un(soma(paraFora, c, -esc(paraFora, c))), q = caixa(m, un(vet(c, d)), d, c), f = fecharEmFracao(m, q.quadro, q, detalhe, plano), pos = new Float64Array(f.v.length * 3), idx = Int32Array.from(f.idx); f.v.forEach((v, i) => pos.set(soma(soma(soma(q.quadro.o, q.quadro.u, v[0] * q.larguraMm), d, v[1] * q.profundidadeMm), c, v[2] * q.alturaMm), i * 3));
  for (let i = 0; i < idx.length; i += 3) { const x = idx[i + 1]!; idx[i + 1] = idx[i + 2]!; idx[i + 2] = x; } return { malha: { pos, idx }, copiado: f.copiado };
}

export function proporCoroa(t: Topologia, s: Segmentacao, fdi: number, op: OpcoesCoroa): CoroaProposta {
  if (op.antes && !op.preparado) throw new Error("A forma de antes do preparo só vale para dente preparado.");
  if (!Number.isFinite(op.contatoMm) || op.contatoMm < 0 || op.contatoMm > 0.5) throw new Error("Informar o espaço do contato, de 0 a 0,5 mm.");
  const g = un(op.eixos.gengiva), arco = Math.floor(fdi / 10) <= 2 ? ARCO.superior : ARCO.inferior, i0 = arco.indexOf(fdi); if (i0 < 0) throw new Error(`Número de dente inválido: ${fdi}.`);
  const dirs = direcoesFaciais(t, s, op.eixos), D = new Map<number, DenteMedido>(); for (const [f, d] of dirs) if (arco.includes(f)) D.set(f, medir(t, s, f, d, g)); if (op.preparado) D.delete(fdi); for (const f of op.ignorar ?? []) D.delete(f); if (D.has(fdi)) throw new Error(`O dente ${fdi} existe no escaneamento. Esta ferramenta é para dente que falta.`);
  if (D.size < 3) throw new Error("São precisos pelo menos três dentes separados para saber a proporção da arcada."); const avisos: string[] = [];
  // compara com dentes do mesmo grupo (frente ou fundo) quando há pelo menos três deles
  const grupo = [...D].filter(([n]) => n % 10 <= 3 === fdi % 10 <= 3), base3 = grupo.length >= 3 ? grupo : [...D], razao = (f: (m: DenteMedido, n: number) => number) => mediana(base3.map(([n, m]) => f(m, n))), proporcao = { larguraMm: razao((m, n) => m.larguraMm / crownSize(n).width), profundidadeMm: razao((m, n) => m.profundidadeMm / buccolingual(n)), alturaMm: razao((m, n) => m.alturaMm / crownSize(n).height), dentesUsados: base3.length };
  // vizinhos presentes e a parte deste dente no espaço, quando faltam vários em seguida
  let a = i0 - 1, b = i0 + 1; while (a >= 0 && !D.has(arco[a]!)) a--; while (b < arco.length && !D.has(arco[b]!)) b++; const A = a >= 0 && i0 - a <= 3 ? arco[a]! : null, Z = b < arco.length && b - i0 <= 3 ? arco[b]! : null; if (A === null && Z === null) throw new Error(`Não há vizinho perto do ${fdi} para posicionar a coroa.`);
  // plano do meio da arcada, pelos pares que existem
  const pares = [...D.keys()].filter((f) => Math.floor(f / 10) % 2 === 1 && D.has(contralateral(f))); if (!pares.length) throw new Error("Não há nenhum par de dentes iguais dos dois lados para achar o meio da arcada.");
  let n: V3 = [0, 0, 0]; for (const f of pares) { const x = menos(D.get(contralateral(f))!.quadro.o, D.get(f)!.quadro.o); n = soma(n, soma(x, g, -esc(x, g))); } n = un(n); const meio = mediana(pares.map((f) => (esc(D.get(f)!.quadro.o, n) + esc(D.get(contralateral(f))!.quadro.o, n)) / 2)), espelhar = (p: V3) => soma(p, n, -2 * (esc(p, n) - meio)), virar = (p: V3) => soma(p, n, -2 * esc(p, n));
  // de onde vem a forma
  const outro = D.get(contralateral(fdi)), tipico: Medida = { larguraMm: crownSize(fdi).width * proporcao.larguraMm, profundidadeMm: buccolingual(fdi) * proporcao.profundidadeMm, alturaMm: crownSize(fdi).height * proporcao.alturaMm };
  const serve = outro && (["larguraMm", "profundidadeMm", "alturaMm"] as const).every((k) => outro[k] > tipico[k] * 0.6 && outro[k] < tipico[k] * 1.5); if (outro && !serve) avisos.push(`O dente ${contralateral(fdi)} existe, mas a medida dele foge muito do resto da arcada; não foi usado.`);
  let fonte: ReturnType<typeof fecharEmFracao>, espelha: boolean, medida: Medida, q: Quadro, deQue: string; const nivel = op.detalhe ?? 5, c = un(soma([0, 0, 0], g, -1));
  const facial = dirs.get(fdi); if (op.antes && !facial) throw new Error(`O dente ${fdi} preparado não foi separado.`);
  if (op.antes && facial) { const d = un(soma(facial, c, -esc(facial, c))), cx = caixa(op.antes, un(vet(c, d)), d, c); fonte = fecharEmFracao(op.antes, cx.quadro, cx, nivel, 0.25); espelha = false; medida = { larguraMm: cx.larguraMm, profundidadeMm: cx.profundidadeMm, alturaMm: cx.alturaMm }; q = cx.quadro; deQue = `próprio dente ${fdi}, do escaneamento de antes do preparo`; }
  else if (outro && serve && !op.usarModelo) { fonte = fecharEmFracao(outro.malha, outro.quadro, outro, nivel); espelha = true; medida = { larguraMm: outro.larguraMm, profundidadeMm: outro.profundidadeMm, alturaMm: outro.alturaMm }; const d = virar(outro.quadro.d); q = { o: espelhar(outro.quadro.o), u: un(vet(c, d)), d, c }; deQue = `dente ${contralateral(fdi)} da própria boca, espelhado`; }
  else {
    const mod = op.modelo?.(fdi) ?? null; if (!mod) throw new Error(`O dente ${contralateral(fdi)} não serve de molde e não há modelo anatômico do ${fdi}.`); const mc = un(mod.paraBorda), md = un(soma(mod.paraFora, mc, -esc(mod.paraFora, mc))), cx = caixa(mod.malha, un(vet(mc, md)), md, mc); fonte = fecharEmFracao(mod.malha, cx.quadro, cx, nivel); espelha = false; medida = { ...tipico }; deQue = mod.origem;
    // posição: curva da arcada pelos centros dos dentes que existem
    const viz0 = [A, Z].filter((f): f is number => f !== null).map((f) => D.get(f)!), y = un(vet(g, n)), xy = [...D.values()].map((m) => [esc(m.quadro.o, n) - meio, esc(m.quadro.o, y)] as const), perto = viz0.reduce((k, m) => k + Math.abs(esc(m.quadro.o, n) - meio), 0) / viz0.length, ajuste = curvaPar(xy, perto), viz = viz0, pos = (m: DenteMedido) => esc(m.quadro.o, n) - meio; let x: number;
    // anda pela curva da arcada, e não em linha reta
    const passo = 0.02, andar = (de: number, mm: number) => { let p = de, f = 0; const v = Math.sign(mm); while (f < Math.abs(mm)) { p += v * passo; f += passo * Math.hypot(1, ajuste.derivada(p)); } return p; }, comprimento = (de: number, ate: number) => { let f = 0; for (let p = Math.min(de, ate); p < Math.max(de, ate); p += passo) f += passo * Math.hypot(1, ajuste.derivada(p)); return f; };
    if (A !== null && Z !== null) { const pa = pos(viz[0]!), pz = pos(viz[1]!), v = Math.sign(pz - pa), tip = (l: number[]) => l.reduce((k, f) => k + crownSize(f).width, 0), livre = comprimento(pa, pz) - (viz[0]!.larguraMm + viz[1]!.larguraMm) / 2, total = tip(arco.slice(a + 1, b)); if (!(livre > 1)) throw new Error("O espaço entre os vizinhos é pequeno demais para uma coroa."); medida.larguraMm = (livre * crownSize(fdi).width) / total; x = andar(pa, v * (viz[0]!.larguraMm / 2 + (livre * (tip(arco.slice(a + 1, i0)) + crownSize(fdi).width / 2)) / total)); }
    else { const m = viz[0]!, p = pos(m), fora = (A !== null ? 1 : -1) * Math.sign(esc(menos(D.get(pares[0]!)!.quadro.o, D.get(contralateral(pares[0]!))!.quadro.o), n)) * (arco.indexOf(pares[0]!) < arco.indexOf(contralateral(pares[0]!)) ? -1 : 1); x = andar(p, fora * ((m.larguraMm + medida.larguraMm) / 2)); }
    const incl = ajuste.derivada(x), dl = un(soma(soma([0, 0, 0], n, -incl), y, 1)), fora = esc(dl, viz.reduce((k, m) => soma(k, m.quadro.d), [0, 0, 0] as V3)) >= 0 ? dl : soma([0, 0, 0], dl, -1), cerv = viz.reduce((k, m) => k + esc(m.quadro.o, c) - m.alturaMm / 2, 0) / viz.length;
    q = { o: soma(soma(soma([0, 0, 0], n, x + meio), y, ajuste.valor(x)), c, cerv + medida.alturaMm / 2), u: un(vet(c, fora)), d: fora, c };
  }
  // encaixe no espaço: mede a distância até cada vizinho e corrige lado e largura
  const lados = [A !== null && i0 - a === 1 ? A : null, Z !== null && b - i0 === 1 ? Z : null], sinalA = Math.sign(esc(menos(D.get((A ?? Z)!)!.quadro.o, q.o), q.u)) * (A !== null ? 1 : -1), larguraIni = espelha || op.antes ? medida.larguraMm : tipico.larguraMm; let o = q.o, L = medida.larguraMm;
  const montar = (): Malha => { const p = new Float64Array(fonte.v.length * 3); fonte.v.forEach((v, i) => p.set(soma(soma(soma(o, q.u, (espelha ? -v[0] : v[0]) * L), q.d, v[1] * medida.profundidadeMm), q.c, v[2] * medida.alturaMm), i * 3)); const idx = Int32Array.from(fonte.idx); /* a base (u, d, c) é canhota: sem espelhar, a ordem das faces precisa virar para a normal sair para fora */ if (!espelha) for (let i = 0; i < idx.length; i += 3) { const x = idx[i + 1]!; idx[i + 1] = idx[i + 2]!; idx[i + 2] = x; } return { pos: p, idx }; };
  if (A !== null && Z !== null && b - a > 2 && !op.antes) avisos.push(`Faltam ${b - a - 1} dentes seguidos: o espaço foi repartido pela largura típica de cada um.`);
  const alvos = lados.map((f) => (f === null ? null : arredores(t, s, f))), 
    folga = (m: Malha, v: Alvo, sentido: number) => folgaAteVizinho(m, o, soma([0, 0, 0], q.u, sentido), v); let F: Array<number | null> = [];
  for (let r = 0; r < (op.antes ? 0 : 24); r++) { const m = montar(); F = alvos.map((v, k) => (v ? folga(m, v, k === 0 ? sinalA : -sinalA) : null)); if (F.some((x) => x === Infinity)) break; const e = F.map((x) => (x === null ? null : x - op.contatoMm)); if (e.every((x) => x === null || Math.abs(x) < 0.004)) break; const [ea, ez] = e as [number | null, number | null]; if (ea !== null && ez !== null) { L += (ea + ez) * 0.7; o = soma(o, q.u, (sinalA * (ea - ez)) / 2 * 0.7); } else if (ea !== null) o = soma(o, q.u, sinalA * ea * 0.8); else if (ez !== null) o = soma(o, q.u, -sinalA * ez * 0.8); if (!(L > 1)) throw new Error("O espaço entre os vizinhos é pequeno demais para uma coroa."); }
  const malha = montar();
  // o próprio dente não sai do lugar: só o contato, que o escaneamento não viu, recua até o espaço pedido
  if (op.antes) { for (let i = 0; i < malha.pos.length / 3; i++) { const p = ponto(malha.pos, i), v = menos(p, o); for (const a of alvos) { if (!a) continue; let k = 1; for (let x = 0; x < 200 && k > 0.5; x++) { const g = distanciaComSinal(soma(o, v, k), a, 2).mm; if (g >= op.contatoMm - 5e-4 || g < -1.5) break; k -= Math.max(0.002, (op.contatoMm - g) * 0.08); } if (k < 1) { const q = soma(o, v, k); v[0] = q[0] - o[0]; v[1] = q[1] - o[1]; v[2] = q[2] - o[2]; malha.pos.set(q, i * 3); } } } F = alvos.map((v, k) => (v ? folga(malha, v, k === 0 ? sinalA : -sinalA) : null)); }
  const esticouLarguraPct = (L / (larguraIni || 1) - 1) * 100, contatos = lados.flatMap((f, k) => (f === null ? [] : [{ vizinho: f, folgaMm: F[k]! }])); medida = { ...medida, larguraMm: L };
  if (Math.abs(esticouLarguraPct) > 15) avisos.push(`Para caber no espaço, a largura mudou ${esticouLarguraPct.toFixed(0)}%. Rever o plano: pode faltar ou sobrar espaço.`);
  for (const x of contatos) if (Math.abs(x.folgaMm - op.contatoMm) > 0.03) avisos.push(`Contato com o ${x.vizinho} ${x.folgaMm === Infinity ? "não foi achado: o vizinho está longe ou em outra altura" : `ficou em ${x.folgaMm.toFixed(2).replace(".", ",")} mm`}.`);
  const trava = travaAutointersecao(malha.pos, malha.idx); if (!trava.medidaPermitida) avisos.push(trava.motivo ?? "A malha se cruza."); const copiadoPct = (fonte.copiado.reduce((k, x) => k + x, 0) / fonte.copiado.length) * 100;
  const fixos = op.preparado || op.ignorar?.length ? 0 : 2; if (fixos) avisos.push("Mordida com os dentes de baixo não conferida: falta a arcada inferior na posição de mordida.", "A parte de dentro da coroa ainda não existe: depende de preparo, implante ou ponte."); const stl = stlBinario(malha.pos, malha.idx, `PAX coroa proposta ${fdi}`);
  return { fdi, origem: op.antes ? "antes_do_preparo" : espelha ? "outro_lado" : "modelo", deQue, medida, meio: o, aoLongo: q.u, proporcao, malha, copiado: fonte.copiado, copiadoPct, contatos, esticouLarguraPct, stl, stlSha256: sha256(stl), avisos, situacao: avisos.length > fixos + (avisos.some((x) => x.startsWith("Faltam")) ? 1 : 0) ? "REVER" : "PARA_AJUSTE" };
}
/** Espaço ao longo da arcada: do meio da coroa até o vizinho, menos do meio até a pele da coroa, na mesma altura e profundidade. Vale mesmo com malha aberta, e fica negativo se houver invasão. */
export function folgaAteVizinho(m: Malha, meio: V3, sentido: V3, v: Alvo): number { const o0 = esc(meio, sentido); let x = Infinity; for (let i = 0; i < m.pos.length / 3; i++) { const p = ponto(m.pos, i), k = esc(p, sentido) - o0; if (k <= 0) continue; const bate = raio(soma(p, sentido, -k), sentido, v, 1e-6, k + 4); if (bate < Infinity) x = Math.min(x, bate - k); } return x; }
/** Superfície do vizinho com um pouco de gengiva em volta, para o sinal da distância valer na beira. */
export function arredores(t: Topologia, s: Segmentacao, fdi: number): Alvo { const o: number[] = []; for (let f = 0; f < t.n; f++) if (denteDoRotulo(s.rotulo[f]!) === fdi) o.push(f); return prepararAlvo(subMalha(t.vert, t.idx, distanciaMenor(t, o))); }
function distanciaMenor(t: Topologia, o: number[]): number[] { const d = distanciaPelaSuperficie(t, o, 1), r: number[] = []; for (let f = 0; f < t.n; f++) if (d[f]! <= 0.4) r.push(f); return r; }
/** Curva simétrica y = a + b x² + c x⁴ por mínimos quadrados, com mais peso nos dentes perto do espaço. */
function curvaPar(p: ReadonlyArray<readonly [number, number]>, perto: number): { valor: (x: number) => number; derivada: (x: number) => number } {
  const k = p.length >= 6 ? 3 : 2, e = 1 / Math.max(...p.map((q) => Math.abs(q[0])), 1), M = Array.from({ length: k }, () => new Array<number>(k + 1).fill(0)); for (const [x, y] of p) { const v = [1, (x * e) ** 2, (x * e) ** 4], w = 1 / (1 + ((Math.abs(x) - perto) / 5) ** 4); for (let i = 0; i < k; i++) { for (let j = 0; j < k; j++) M[i]![j]! += w * v[i]! * v[j]!; M[i]![k]! += w * v[i]! * y; } }
  for (let i = 0; i < k; i++) { let m = i; for (let j = i + 1; j < k; j++) if (Math.abs(M[j]![i]!) > Math.abs(M[m]![i]!)) m = j; [M[i], M[m]] = [M[m]!, M[i]!]; if (Math.abs(M[i]![i]!) < 1e-9) throw new Error("Não deu para achar a curva da arcada."); for (let j = 0; j < k; j++) if (j !== i) { const f = M[j]![i]! / M[i]![i]!; for (let q = i; q <= k; q++) M[j]![q]! -= f * M[i]![q]!; } }
  const w = M.map((l, i) => l[k]! / l[i]!); return { valor: (x) => w[0]! + w[1]! * (x * e) ** 2 + (w[2] ?? 0) * (x * e) ** 4, derivada: (x) => 2 * w[1]! * x * e * e + 4 * (w[2] ?? 0) * x ** 3 * e ** 4 };
}
