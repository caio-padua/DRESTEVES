// Ponte: coroas sobre os dentes de apoio, dente suspenso no meio (pôntico) e as uniões entre eles, num sólido só.
// As coroas e o dente suspenso vêm das mesmas funções da coroa unitária; aqui só entram a base do suspenso, as uniões e a soma dos sólidos.
// A soma e a subtração de sólidos usam manifold-3d, a mesma biblioteca que o DRESTEVES já usa na coroa sobre implante. Ela é recebida de fora: este arquivo não a instala.
// Área mínima da união e largura máxima do vão são do fabricante do material; sem elas no perfil, a ponte nunca sai aprovada.
import { stlBinario } from "../segmentacao-tecidos/lente-por-dente";
import { sha256 } from "../segmentacao-tecidos/revisao";
import { distanciaComSinal, esc, menos, ponto, prepararAlvo, soma, tam, un, vet, type Alvo, type Malha, type V3 } from "../encaixe/geometria";
import { soldar, volume, type CoroaCompleta } from "./por-dentro";
import { folgaAteVizinho, type CoroaProposta } from "./proposta";

interface Solido { add(o: Solido): Solido; subtract(o: Solido): Solido; intersect(o: Solido): Solido; volume(): number; status(): string; decompose(): Solido[]; getMesh(): { numProp: number; vertProperties: Float32Array; triVerts: Uint32Array }; slice(h: number): { area(): number; delete(): void }; transform(m: number[]): Solido; delete(): void }
/** O que se usa de manifold-3d, já iniciado (`await Module(); api.setup()`). */
export interface MotorDeSolidos { Manifold: { new (m: unknown): Solido; ofMesh?: unknown }; Mesh: new (o: { numProp: number; vertProperties: Float32Array; triVerts: Uint32Array }) => unknown }
export interface LimitesPonte { uniaoMinMm2?: number; vaoMaxMm?: number }
export interface OpcoesPonte { /** Altura e largura de cada união. */ uniaoAlturaMm: number; uniaoLarguraMm: number; /** Quanto a união sobe em relação ao meio do dente suspenso, para ficar na altura do contato e longe da gengiva. */ uniaoSobeMm?: number; /** Quanto o dente suspenso entra nas coroas: some a fresta e a união fica cheia. 0 só encosta. */ sobreporMm?: number; /** Espaço entre a base do dente suspenso e a gengiva; 0 encosta sem apertar. */ gengivaMm: number; paraBorda: V3 }
export interface Ponte { malha: Malha; stl: Buffer; stlSha256: string; unioes: Array<{ entre: [number, number]; areaMm2: number }>; vaoMm: number; gengivaMenorMm: number; volumeMm3: number; situacao: "PARA_AJUSTE" | "REVER"; avisos: string[] }

const virg = (n: number, c = 1) => n.toFixed(c).replace(".", ",");
/** Reparte o vão entre as três peças, na mesma proporção, antes de fazer a parte de dentro. As pontas não saem do lugar em que encostam nos dentes naturais. Ordem: apoio, suspenso, apoio. */
export function repartirVao(p: readonly [CoroaProposta, CoroaProposta, CoroaProposta]): { pecas: [CoroaProposta, CoroaProposta, CoroaProposta]; mudouPct: number } {
  let q = [...p] as [CoroaProposta, CoroaProposta, CoroaProposta], total = 1; const largura = (c: CoroaProposta, k: number, meio: V3): CoroaProposta => { const pos = Float64Array.from(c.malha.pos); for (let i = 0; i < pos.length / 3; i++) { const v = menos(ponto(pos, i), c.meio); pos.set(soma(soma(meio, v), c.aoLongo, esc(v, c.aoLongo) * (k - 1)), i * 3); } return { ...c, malha: { pos, idx: c.malha.idx }, meio, medida: { ...c.medida, larguraMm: c.medida.larguraMm * k } }; }, paraFora = (c: CoroaProposta, m: CoroaProposta) => soma([0, 0, 0], c.aoLongo, Math.sign(esc(menos(c.meio, m.meio), c.aoLongo)) || 1);
  for (let r = 0; r < 40; r++) {
    const f = [0, 2].map((i) => folgaAteVizinho(q[1].malha, q[1].meio, soma([0, 0, 0], q[1].aoLongo, Math.sign(esc(menos(q[i]!.meio, q[1].meio), q[1].aoLongo)) || 1), prepararAlvo(q[i]!.malha))); if (f.some((x) => !Number.isFinite(x))) throw new Error("As três peças da ponte não estão em sequência."); if (f.every((x) => Math.abs(x) < 0.02)) break;
    const W = q[0].medida.larguraMm + q[1].medida.larguraMm + q[2].medida.larguraMm, k = 1 + ((f[0]! + f[1]!) / W) * 0.8; total *= k; if (!(total > 0.5)) throw new Error("O vão é pequeno demais para três peças."); const lado = paraFora(q[0], q[1]), ponta = (c: CoroaProposta) => { const w = paraFora(c, q[1]); let alem = 0; for (let i = 0; i < c.malha.pos.length / 3; i++) alem = Math.max(alem, esc(menos(ponto(c.malha.pos, i), c.meio), w)); return largura(c, k, soma(c.meio, w, alem * (1 - k))); }, a = ponta(q[0]), b = ponta(q[2]); q = [a, largura(q[1], k, soma(q[1].meio, un(lado), (f[0]! - f[1]!) * 0.4)), b];
  }
  return { pecas: q, mudouPct: (total - 1) * 100 };
}
/** Estreita ou alarga o dente suspenso até ele só encostar nas duas coroas: assim sobra o vão de cada lado, e quem segura é a união. */
export function caberEntre(c: CoroaProposta, coroas: readonly Malha[], sobreporMm = 0): { proposta: CoroaProposta; mudouPct: number } {
  if (!(sobreporMm >= 0) || sobreporMm > 1) throw new Error("Sobreposição do dente suspenso: de 0 a 1 mm."); const alvos = coroas.map((m) => ({ a: prepararAlvo(m), lado: soma([0, 0, 0], c.aoLongo, Math.sign(esc(menos(centro(m), c.meio), c.aoLongo)) || 1) })); let k = 1, meio = c.meio; const em = (): Malha => { const pos = Float64Array.from(c.malha.pos); for (let i = 0; i < pos.length / 3; i++) { const v = menos(ponto(pos, i), c.meio); pos.set(soma(soma(meio, v), c.aoLongo, esc(v, c.aoLongo) * (k - 1)), i * 3); } return { pos, idx: c.malha.idx }; }; let m = em();
  for (let r = 0; r < 24; r++) { const f = alvos.map((x) => folgaAteVizinho(m, meio, x.lado, x.a) + sobreporMm); if (f.some((x) => !Number.isFinite(x))) throw new Error("O dente suspenso não está entre as duas coroas."); if (f.every((x) => Math.abs(x) < 0.01)) break; k += ((f[0]! + f[1]!) / c.medida.larguraMm) * 0.7; meio = soma(soma(meio, alvos[0]!.lado, f[0]! * 0.35), alvos[1]!.lado, f[1]! * 0.35); if (!(k > 0.3)) throw new Error("O vão é pequeno demais para um dente suspenso."); m = em(); }
  return { proposta: { ...c, malha: m, meio, medida: { ...c.medida, larguraMm: c.medida.larguraMm * k } }, mudouPct: (k - 1) * 100 };
}
/** Prepara o dente suspenso: afina a metade de baixo para a escova e o fio passarem, encosta nas duas coroas pelo ponto de contato e para antes da arcada oposta, sem degrau. */
export function prepararSuspenso(c: CoroaProposta, coroas: readonly Malha[], paraBorda: V3, op: { afinarPct: number; sobreporMm?: number; oposta?: { alvo: Alvo; espacoMm: number } }): { proposta: CoroaProposta; mudouPct: number; mordidaBaixouMm: number } {
  if (!(op.afinarPct >= 0) || op.afinarPct > 40) throw new Error("Afinar a base: de 0 a 40%."); const d = un(paraBorda), pos = Float64Array.from(c.malha.pos), n = pos.length / 3; let fundo = 0; for (let i = 0; i < n; i++) fundo = Math.min(fundo, esc(menos(ponto(pos, i), c.meio), d));
  for (let i = 0; i < n; i++) { const p = ponto(pos, i), v = menos(p, c.meio), h = Math.min(1, Math.max(0, (esc(v, d) - 0.5) / (fundo - 0.5))), k = (op.afinarPct / 100) * h * h * (3 - 2 * h); pos.set(soma(p, c.aoLongo, -k * esc(v, c.aoLongo)), i * 3); }
  const { proposta, mudouPct } = caberEntre({ ...c, malha: { pos, idx: c.malha.idx } }, coroas, op.sobreporMm); if (!op.oposta) return { proposta, mudouPct, mordidaBaixouMm: 0 };
  const { alvo, espacoMm } = op.oposta, m = proposta.malha, w: V3[] = [], l = new Float64Array(n), r = new Float64Array(n), viz: number[][] = Array.from({ length: n }, () => []); for (let f = 0; f < m.idx.length; f += 3) for (let k = 0; k < 3; k++) viz[m.idx[f + k]!]!.push(m.idx[f + ((k + 1) % 3)]!); let mordidaBaixouMm = 0;
  for (let i = 0; i < n; i++) { const v = menos(ponto(m.pos, i), proposta.meio); l[i] = tam(v); w.push(un(v)); r[i] = l[i]!; if (esc(w[i]!, d) < 0) continue; for (let k = 0; k < 60; k++) { const x = distanciaComSinal(soma(proposta.meio, w[i]!, r[i]!), alvo, 6).mm; if (x >= espacoMm - 5e-4) break; r[i] = r[i]! - Math.max(0.005, (espacoMm - x) * 0.6); } }
  for (let v = 0; v < 25; v++) for (let i = 0; i < n; i++) { if (esc(w[i]!, d) < 0) continue; let a = 0; for (const j of viz[i]!) a += l[j]! - r[j]!; r[i] = Math.min(r[i]!, l[i]! - a / viz[i]!.length + 0.004); }
  for (let i = 0; i < n; i++) { mordidaBaixouMm = Math.max(mordidaBaixouMm, l[i]! - r[i]!); m.pos.set(soma(proposta.meio, w[i]!, r[i]!), i * 3); } return { proposta, mudouPct, mordidaBaixouMm };
}
/** Base do dente suspenso: lisa e arredondada, parada antes da gengiva, para a escova e o fio limparem. */
export function baseDoSuspenso(c: CoroaProposta, gengiva: Alvo, paraBorda: V3, espacoMm: number): { malha: Malha; menorMm: number } {
  if (!(espacoMm >= 0) || espacoMm > 2) throw new Error("Espaço da gengiva: de 0 a 2 mm."); const d = un(paraBorda), pos = Float64Array.from(c.malha.pos), n = pos.length / 3; let menorMm = Infinity;
  const w: V3[] = [], l = new Float64Array(n), r = new Float64Array(n), viz: number[][] = Array.from({ length: n }, () => []); for (let f = 0; f < c.malha.idx.length; f += 3) for (let k = 0; k < 3; k++) viz[c.malha.idx[f + k]!]!.push(c.malha.idx[f + ((k + 1) % 3)]!);
  for (let i = 0; i < n; i++) { const v = menos(ponto(pos, i), c.meio); l[i] = tam(v); w.push(un(v)); r[i] = l[i]!; if (esc(w[i]!, d) > 0.2) continue; let x = 0; for (let k = 0; k < 200 && x < l[i]!; k++) { const y = distanciaComSinal(soma(c.meio, w[i]!, x), gengiva).mm - espacoMm; if (y < 5e-4) break; x += Math.max(y, 5e-4); } r[i] = Math.min(x, l[i]!); }
  // só tira, nunca põe: alisa o degrau onde a gengiva começa a mandar na forma
  for (let v = 0; v < 60; v++) for (let i = 0; i < n; i++) { let m = 0; for (const j of viz[i]!) m += r[j]!; r[i] = Math.min(r[i]!, m / viz[i]!.length + 0.01); }
  for (let i = 0; i < n; i++) pos.set(soma(c.meio, w[i]!, r[i]!), i * 3);
  for (let i = 0; i < n; i++) menorMm = Math.min(menorMm, Math.abs(distanciaComSinal(ponto(pos, i), gengiva, 5).mm)); return { malha: { pos, idx: c.malha.idx }, menorMm };
}
export function montarPonte(motor: MotorDeSolidos, coroas: readonly [CoroaCompleta, CoroaCompleta], dente: CoroaProposta, gengiva: Alvo, limites: LimitesPonte, op: OpcoesPonte): Ponte {
  const avisos: string[] = [], soltar: Solido[] = [], g = <T extends Solido>(s: T) => { soltar.push(s); return s; }, solido = (m: Malha, nome: string) => { const x = soldar(m), s = g(new motor.Manifold(new motor.Mesh({ numProp: 3, vertProperties: Float32Array.from(x.pos), triVerts: Uint32Array.from(x.idx) }))); if (s.status() !== "NoError" || !(s.volume() > 0)) throw new Error(`${nome} não é um sólido fechado.`); return s; };
  if (esc(coroas[0].eixo, coroas[1].eixo) < Math.cos((0.5 * Math.PI) / 180)) throw new Error("As duas coroas da ponte precisam do mesmo eixo de entrada: refazer com um eixo só.");
  if (!(op.uniaoAlturaMm > 1) || !(op.uniaoLarguraMm > 1)) throw new Error("Informar altura e largura da união."); const d = un(op.paraBorda), { proposta: suspenso, mudouPct } = caberEntre(dente, coroas.map((c) => c.malha), op.sobreporMm); if (Math.abs(mudouPct) > 15) avisos.push(`Para caber no vão, o dente suspenso mudou ${mudouPct.toFixed(0)}% na largura.`);
  try {
    const base = baseDoSuspenso(suspenso, gengiva, d, op.gengivaMm), meio = solido(base.malha, "O dente suspenso"), partes = coroas.map((c) => solido(c.malha, `A coroa do ${c.fdi}`)), vazios = coroas.map((c) => solido(c.vazio, `O espaço do ${c.fdi}`)); let total = meio; const unioes: Ponte["unioes"] = [], cortes: Array<{ o: V3; e: V3 }> = [];
    coroas.forEach((c, k) => {
      // união: cilindro oval do meio do suspenso até o meio da coroa, na altura do dente suspenso
      const cen = centro(c.malha), ini = soma(suspenso.meio, d, op.uniaoSobeMm ?? 0), alvo = soma(cen, d, esc(menos(ini, cen), d)), e = un(menos(alvo, ini)), L = tam(menos(alvo, ini)), larg = un(vet(d, e)), alt = vet(e, larg), pos: number[] = [], idx: number[] = [], n = 48, m = 28, s1 = sai(ini, e, base.malha), s2 = L - sai(alvo, soma([0, 0, 0], e, -1), c.malha), cintura = (Math.min(s1, s2) + Math.max(s1, s2)) / 2;
      // a parte mais fina fica entre os dentes; dos dois lados ela abre em curva, sem quina onde a tensão se junta, e some dentro dos dentes
      const o = (q: number) => soma(ini, e, (L * q) / m), v = (q: number, i: number) => { const h = Math.abs((L * q) / m - cintura) / 1.3, k = h <= 1 ? 1 + 0.35 * h * h : Math.max(0.5, 1.35 - 0.6 * (h - 1)), w = (2 * Math.PI * i) / n; return soma(soma([0, 0, 0], alt, (k * Math.cos(w) * op.uniaoAlturaMm) / 2), larg, (k * Math.sin(w) * op.uniaoLarguraMm) / 2); };
      // a união também respeita a gengiva, senão a curva sairia por baixo do dente; o recuo se espalha em volta para não deixar dente de serra
      let recuo = Array.from({ length: m + 1 }, (_, q) => Array.from({ length: n }, (_, i) => { let y = 1; const p = v(q, i); if (esc(p, d) < 0) while (y > 0.1 && distanciaComSinal(soma(o(q), p, y), gengiva).mm < op.gengivaMm + 0.02) y -= 0.02; return y; }));
      for (let r = 0; r < 6; r++) recuo = recuo.map((l, q) => l.map((y, i) => Math.min(y, (y + l[(i + 1) % n]! + l[(i + n - 1) % n]! + (recuo[q + 1]?.[i] ?? y) + (recuo[q - 1]?.[i] ?? y)) / 5 + 0.01)));
      for (let q = 0; q <= m; q++) for (let i = 0; i < n; i++) pos.push(...soma(o(q), v(q, i), recuo[q]![i]!));
      const a = pos.length / 3, f = m * n; pos.push(...ini, ...alvo); for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (let q = 0; q < m; q++) idx.push(q * n + i, q * n + j, (q + 1) * n + i, q * n + j, (q + 1) * n + j, (q + 1) * n + i); idx.push(a, j, i, a + 1, f + i, f + j); }
      const barra = solido({ pos: Float64Array.from(pos), idx: Int32Array.from(idx) }, "A união"), dentroDaCoroa = g(g(barra.add(partes[k]!)).add(meio)); total = g(total.add(dentroDaCoroa));
      // a parte mais fina fica entre a saída do suspenso e a entrada da coroa: é ali que a área é medida
      for (let q = 0; q <= 6; q++) cortes.push({ o: soma(ini, e, Math.min(s1, s2) - 0.6 + ((Math.abs(s2 - s1) + 1.2) * q) / 6), e }); unioes.push({ entre: [suspenso.fdi, c.fdi], areaMm2: Infinity });
    });
    for (const v of vazios) total = g(total.subtract(v)); const n = total.decompose(); for (const x of n) x.delete(); if (n.length !== 1) throw new Error(`A ponte saiu em ${n.length} pedaços: aumentar a união.`);
    cortes.forEach((c, i) => { const a = areaDoCorte(total, c.o, c.e, g), u = unioes[Math.floor(i / 7)]!; if (a > 0) u.areaMm2 = Math.min(u.areaMm2, a); });
    const m = total.getMesh(), malha: Malha = { pos: Float64Array.from({ length: (m.vertProperties.length / m.numProp) * 3 }, (_, i) => m.vertProperties[Math.floor(i / 3) * m.numProp + (i % 3)]!), idx: Int32Array.from(m.triVerts) }, stl = stlBinario(malha.pos, malha.idx, `PAX ponte ${coroas[0].fdi}-${coroas[1].fdi}`);
    const vaoMm = suspenso.medida.larguraMm;
    if (limites.uniaoMinMm2 === undefined || limites.vaoMaxMm === undefined) avisos.push("O perfil não tem a área mínima da união e a largura máxima do vão para este material."); else { for (const u of unioes) if (u.areaMm2 < limites.uniaoMinMm2) avisos.push(`A união ${u.entre.join("-")} tem ${virg(u.areaMm2)} mm² e o material pede ${virg(limites.uniaoMinMm2)}.`); if (vaoMm > limites.vaoMaxMm) avisos.push(`O dente suspenso tem ${virg(vaoMm)} mm e o material aceita até ${virg(limites.vaoMaxMm)}.`); }
    for (const c of coroas) if (c.situacao === "REVER") avisos.push(`Rever a coroa do ${c.fdi}: ${c.avisos.join(" ")}`);
    return { malha, stl, stlSha256: sha256(stl), unioes, vaoMm, gengivaMenorMm: base.menorMm, volumeMm3: volume(malha), situacao: avisos.length ? "REVER" : "PARA_AJUSTE", avisos };
  } finally { for (const s of soltar.reverse()) s.delete(); }
}
function centro(m: Malha): V3 { let a: V3 = [Infinity, Infinity, Infinity], b: V3 = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < m.pos.length / 3; i++) { const p = ponto(m.pos, i); a = a.map((x, k) => Math.min(x, p[k]!)) as V3; b = b.map((x, k) => Math.max(x, p[k]!)) as V3; } return soma([0, 0, 0], soma(a, b), 0.5); }
function sai(o: V3, e: V3, m: Malha): number { let x = 0; for (let f = 0; f < m.idx.length; f += 3) { const t = bate(o, e, ponto(m.pos, m.idx[f]!), ponto(m.pos, m.idx[f + 1]!), ponto(m.pos, m.idx[f + 2]!)); if (t > x) x = t; } return x; }
function bate(o: V3, d: V3, a: V3, b: V3, c: V3): number { const p = menos(b, a), q = menos(c, a), h = vet(d, q), k = esc(p, h); if (Math.abs(k) < 1e-14) return -1; const s = menos(o, a), u = esc(s, h) / k, r = vet(s, p), v = esc(d, r) / k; return u < 0 || v < 0 || u + v > 1 ? -1 : esc(q, r) / k; }
/** Área do sólido cortado pelo plano que passa em `o` com normal `e`. */
function areaDoCorte(s: Solido, o: V3, e: V3, g: (x: Solido) => Solido): number { const x = un(vet(Math.abs(e[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], e)), y = vet(e, x), t = g(s.transform([x[0], y[0], e[0], 0, x[1], y[1], e[1], 0, x[2], y[2], e[2], 0, -esc(x, o), -esc(y, o), -esc(e, o), 1])), c = t.slice(0), a = c.area(); c.delete(); return a; }
