// Batismo: as três IAs recebem as vistas numeradas e devolvem só uma tabela (retalho, nome). Aqui os votos são conferidos e viram pista para segmentarTecidos.
// Regras que faltavam nos códigos recebidos: uma IA = um voto; número de dente tem de existir e ser desta arcada; ordem e lado conferidos pela geometria;
// acordo de IA nunca trava nada, e a marca humana sempre vence. Este arquivo não chama provedor nenhum.
import type { Topologia } from "./topologia";
import type { Eixos } from "./vistas";
import { novaEvidencia, type Evidencia } from "./evidencia-pintura";
import { ehFdi, type Semente } from "./segmentar";
import { sha256 } from "./revisao";
import type { Retalhos, VistaNumerada } from "./retalhos";

export type Arcada = "superior" | "inferior";
/** 1 = gengiva; FDI = dente; "misto" = o retalho pega dois tecidos; null = não sei. */
export type Nome = number | "misto" | null;
export interface PedidoBatismo { versao: "batismo-1"; stlSha256: string; retalhosSha256: string; arcada: Arcada; vistas: Array<{ id: string; imagemSha256: string; numeros: number[] }>; instrucao: string; esquema: object }
export interface RespostaBatismo { provedor: string; modelo: string; pedidoSha256: string; votos: Array<{ retalho: number; nome: Nome }> }
export const hashDoPedido = (p: PedidoBatismo): string => sha256(JSON.stringify(p));
const daArcada = (n: number, a: Arcada) => ehFdi(n) && (a === "superior" ? n < 30 : n > 30);

export function pedidoDeBatismo(stlSha256: string, r: Retalhos, arcada: Arcada, vistas: VistaNumerada[]): PedidoBatismo {
  return { versao: "batismo-1", stlSha256, retalhosSha256: r.sha256, arcada, vistas: vistas.map((v) => ({ id: v.id, imagemSha256: sha256(v.rgba), numeros: v.numeros })),
    instrucao: `As imagens mostram a mesma arcada ${arcada} por vários lados. Cada região colorida tem um número. Para cada número, diga o que a região é: 1 para gengiva, ou o número FDI do dente (${arcada === "superior" ? "11 a 28" : "31 a 48"}). Na vista de frente, o lado direito do paciente fica à esquerda da imagem. Se a região pega dente e gengiva, ou dois dentes, responda "misto". Se não der para saber, responda null. Não adivinhe, não descreva raiz e não indique tratamento. Responda só com o JSON pedido.`,
    esquema: { type: "object", additionalProperties: false, required: ["votos"], properties: { votos: { type: "array", items: { type: "object", additionalProperties: false, required: ["retalho", "nome"], properties: { retalho: { type: "integer", minimum: 1, maximum: r.total }, nome: { anyOf: [{ type: "integer" }, { type: "string", enum: ["misto"] }, { type: "null" }] } } } } } } };
}
/** Recusa a resposta inteira quando ela não é deste pedido; recusa só o voto quando ele é impossível. */
export function conferirResposta(p: PedidoBatismo, x: RespostaBatismo): { votos: Map<number, Nome>; recusados: Array<{ retalho: number; motivo: string }> } {
  if (!x.provedor?.trim() || !x.modelo?.trim()) throw new Error("Resposta sem provedor ou modelo."); if (x.pedidoSha256 !== hashDoPedido(p)) throw new Error(`${x.provedor}: a resposta é de outro pedido.`); if (!Array.isArray(x.votos)) throw new Error(`${x.provedor}: resposta sem lista de votos.`);
  const visiveis = new Set(p.vistas.flatMap((v) => v.numeros)), votos = new Map<number, Nome>(), recusados: Array<{ retalho: number; motivo: string }> = [], ruins = new Set<number>(), fora = (retalho: number, motivo: string) => recusados.push({ retalho, motivo });
  for (const v of x.votos) { if (!visiveis.has(v.retalho)) fora(v.retalho, "número que não aparece em nenhuma vista"); else if (v.nome !== null && v.nome !== "misto" && v.nome !== 1 && !(typeof v.nome === "number" && daArcada(v.nome, p.arcada))) fora(v.retalho, `nome impossível nesta arcada: ${String(v.nome)}`); else if (votos.has(v.retalho) && votos.get(v.retalho) !== v.nome) { ruins.add(v.retalho); fora(v.retalho, "a mesma IA deu dois nomes"); } else votos.set(v.retalho, v.nome); }
  for (const r of ruins) votos.delete(r); return { votos, recusados };
}
export interface Consenso { retalho: number; nome: number | null; estado: "unanime" | "maioria" | "conflito" | "misto" | "sem_opiniao"; votos: Record<string, Nome> }
export interface ResultadoBatismo { consenso: Consenso[]; sementes: Semente[]; /** Dente por face, só onde houve acordo; vai em `nomes` de segmentarTecidos. */ nomes: Uint8Array; evidencia: Evidencia; paraConferir: number[]; avisos: string[] }
/** Junta as opiniões. Maioria = duas IAs diferentes no mesmo nome e nenhuma em outro dente ou tecido, a não ser que as três tenham votado. */
export function juntarVotos(t: Topologia, r: Retalhos, p: PedidoBatismo, respostas: RespostaBatismo[], eixos: Eixos): ResultadoBatismo {
  if (p.retalhosSha256 !== r.sha256) throw new Error("O pedido foi feito com outra divisão de retalhos."); const prov = respostas.map((x) => x.provedor.trim().toLowerCase()); if (new Set(prov).size !== prov.length) throw new Error("A mesma IA respondeu mais de uma vez: uma IA vale um voto."); if (respostas.length < 2) throw new Error("É preciso a resposta de pelo menos duas IAs.");
  const lidas = respostas.map((x) => ({ p: x.provedor.trim().toLowerCase(), ...conferirResposta(p, x) })), avisos = lidas.flatMap((l) => (l.recusados.length ? [`${l.p}: ${l.recusados.length} voto(s) recusado(s), ex.: retalho ${l.recusados[0]!.retalho}, ${l.recusados[0]!.motivo}.`] : [])), consenso: Consenso[] = [];
  for (let i = 1; i <= r.total; i++) { const votos: Record<string, Nome> = {}, c = new Map<number, number>(); let misto = 0, n = 0; for (const l of lidas) { const v = l.votos.get(i); if (v === undefined) continue; votos[l.p] = v; if (v === "misto") misto++; else if (v !== null) { c.set(v, (c.get(v) ?? 0) + 1); n++; } } const o = [...c].sort((a, b) => b[1] - a[1])[0]; const estado: Consenso["estado"] = misto >= 2 || (misto && (!o || o[1] < 2)) ? "misto" : !n ? "sem_opiniao" : o![1] >= 2 && o![1] === n && !misto && n === lidas.length ? "unanime" : o![1] >= 2 ? "maioria" : n === 1 ? "sem_opiniao" : "conflito"; consenso.push({ retalho: i, nome: estado === "unanime" || estado === "maioria" ? o![0] : null, estado, votos }); }
  // geometria confere a IA: lado do paciente e ordem dos dentes na arcada
  const g = eixos.gengiva, f = eixos.frente, cima = p.arcada === "superior" ? 1 : -1, x = [0, 1, 2].map((k) => cima * (g[(k + 1) % 3]! * f[(k + 2) % 3]! - g[(k + 2) % 3]! * f[(k + 1) % 3]!)), acu = new Map<number, { a: number; c: number[] }>(); for (const c of consenso) if (c.nome && c.nome > 1) { const m = r.miolo[c.retalho]!, w = r.areaMm2[c.retalho]!, q = acu.get(c.nome) ?? { a: 0, c: [0, 0, 0] }; q.a += w; for (let k = 0; k < 3; k++) q.c[k]! += t.centro[m * 3 + k]! * w; acu.set(c.nome, q); }
  const onde = [...acu].map(([d, q]) => ({ d, c: q.c.map((v) => v / q.a) })), meio = [0, 1, 2].map((k) => onde.reduce((s, o) => s + o.c[k]!, 0) / (onde.length || 1)), dir = (v: number[], e: ArrayLike<number>) => (v[0]! - meio[0]!) * e[0]! + (v[1]! - meio[1]!) * e[1]! + (v[2]! - meio[2]!) * e[2]!, posto = (d: number) => (Math.floor(d / 10) % 4 <= 1 ? -1 : 1) * (d % 10), ang = (o: { c: number[] }) => { let fundo = Infinity; for (const q of onde) fundo = Math.min(fundo, dir(q.c, f)); return Math.atan2(dir(o.c, x), dir(o.c, f) - fundo + 5); }, fila = onde.map((o) => ({ d: o.d, a: ang(o), k: posto(o.d) })).sort((a, b) => a.a - b.a), errados = new Set<number>();
  // maior sequência que respeita a ordem fica; quem está fora dela vai para a pessoa
  const L = fila.map(() => 1), A = fila.map(() => -1); let fim = 0; for (let i = 0; i < fila.length; i++) { for (let j = 0; j < i; j++) if (fila[j]!.k < fila[i]!.k && L[j]! + 1 > L[i]!) { L[i] = L[j]! + 1; A[i] = j; } if (L[i]! > L[fim]!) fim = i; } const bons = new Set<number>(); for (let i = fila.length ? fim : -1; i >= 0; i = A[i]!) bons.add(fila[i]!.d); for (const q of fila) if (!bons.has(q.d)) errados.add(q.d);
  if (fila.length >= 3 && bons.size * 2 <= fila.length) { avisos.push("A ordem dos dentes dada pelas IAs não bate com a arcada (lado trocado?). Nenhum número foi aceito."); for (const q of fila) errados.add(q.d); } else if (errados.size) avisos.push(`Fora da ordem da arcada, vai para conferência: ${[...errados].join(", ")}.`);
  for (const c of consenso) if (c.nome && errados.has(c.nome)) { c.nome = null; c.estado = "conflito"; }
  const evidencia = novaEvidencia(t.n), nomes = new Uint8Array(t.n), sementes: Semente[] = [], maior = new Map<number, number>(); evidencia.aceitas.push(...lidas.map((l) => `batismo:${l.p}`));
  for (const c of consenso) if (c.nome && c.nome > 1 && (r.areaMm2[c.retalho]! > (maior.has(c.nome) ? r.areaMm2[maior.get(c.nome)!]! : 1))) maior.set(c.nome, c.retalho); for (const [fdi, q] of maior) { const m = r.miolo[q]!; sementes.push({ fdi, ponto: [t.centro[m * 3]!, t.centro[m * 3 + 1]!, t.centro[m * 3 + 2]!] }); }
  for (let i = 0; i < t.n; i++) { const c = consenso[r.deFace[i]! - 1]!; if (!c.nome) continue; if (c.nome > 1) nomes[i] = c.nome; const w = c.estado === "unanime" ? 1 : 0.5; evidencia.peso[i * 3 + (c.nome === 1 ? 0 : 1)] = w; evidencia.vistas[i] = Object.keys(c.votos).length; }
  return { consenso, sementes: sementes.sort((a, b) => a.fdi - b.fdi), nomes, evidencia, paraConferir: consenso.filter((c) => c.nome === null).sort((a, b) => r.areaMm2[b.retalho]! - r.areaMm2[a.retalho]!).map((c) => c.retalho), avisos };
}
