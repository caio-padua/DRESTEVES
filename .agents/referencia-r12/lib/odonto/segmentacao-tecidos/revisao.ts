// Revisão do protético: ele vê só o que está em dúvida, corrige, e a correção fica travada nas rodadas seguintes.
// Cada revisão é um registro novo ligado ao STL e à revisão anterior. Nada é apagado, e receita de outra revisão não é aceita.
import { createHash } from "node:crypto";
import { pedacos, type Topologia } from "./topologia";
import { denteDoRotulo, ehFdi, GENGIVA, type Segmentacao } from "./segmentar";

export interface Duvida { ordem: number; areaMm2: number; centro: [number, number, number]; dentes: number[]; /** Entre dentes, na gengiva ou sem número. */ tipo: "margem" | "entre_dentes" | "sem_numero"; confiancaMedia: number; faces: number[] }
export function filaDeDuvidas(t: Topologia, s: Segmentacao, limite = 0.5, areaMinMm2 = 0.3): Duvida[] {
  const duvida = (f: number) => s.confianca[f]! < limite || s.rotulo[f] === 0, porTecido = [...new Set(s.dente)].flatMap((d) => pedacos(t, (f) => s.dente[f] === d && duvida(f)));
  return porTecido.filter((g) => g.areaMm2 >= areaMinMm2).sort((a, b) => b.areaMm2 - a.areaMm2).map((g, i) => {
    const c: [number, number, number] = [0, 0, 0], d = new Set<number>(); let conf = 0, gum = false, sem = false;
    for (const f of g.faces) { for (let k = 0; k < 3; k++) c[k]! += t.centro[f * 3 + k]! / g.faces.length; conf += s.confianca[f]! / g.faces.length; if (s.dente[f]) d.add(s.dente[f]!); if (s.rotulo[f] === GENGIVA) gum = true; for (let k = 0; k < 3; k++) { const h = t.viz[f * 3 + k]!; if (h < 0) continue; if (s.dente[h]) d.add(s.dente[h]!); if (s.rotulo[h] === GENGIVA) gum = true; } if (s.rotulo[f] === 0) sem = true; }
    return { ordem: i + 1, areaMm2: g.areaMm2, centro: c, dentes: [...d].sort((a, b) => a - b), tipo: sem ? "sem_numero" : gum ? "margem" : "entre_dentes", confiancaMedia: conf, faces: g.faces } as Duvida;
  });
}
export const sha256 = (b: Uint8Array | string): string => createHash("sha256").update(b).digest("hex");
export interface Correcao { faces: number[]; /** 1 = gengiva, FDI, 100 + FDI = cervical, 0 = desfazer a marca. */ rotulo: number }
export interface Revisao { revisaoId: string; stlSha256: string; anterior: string | null; numero: number; autor: string; em: string; faces: number; correcoes: Correcao[]; marcasSha256: string }
const conteudo = (r: Omit<Revisao, "revisaoId">) => JSON.stringify([r.stlSha256, r.anterior, r.numero, r.autor, r.em, r.faces, r.correcoes.map((c) => [c.rotulo, c.faces]), r.marcasSha256]);

/** Refaz as marcas humanas na ordem das revisões; qualquer alteração no histórico é percebida. */
export function marcasDoHistorico(hist: readonly Revisao[], stlSha256: string, faces: number): Uint8Array {
  const m = new Uint8Array(faces); let ant: string | null = null;
  hist.forEach((r, i) => {
    if (r.stlSha256 !== stlSha256 || r.faces !== faces) throw new Error(`A revisão ${r.numero} é de outro STL.`);
    if (r.anterior !== ant || r.numero !== i + 1) throw new Error(`Histórico quebrado na revisão ${r.numero}.`);
    for (const c of r.correcoes) for (const f of c.faces) m[f] = c.rotulo;
    if (sha256(m) !== r.marcasSha256 || sha256(conteudo(r)) !== r.revisaoId) throw new Error(`A revisão ${r.numero} foi alterada depois de gravada.`);
    ant = r.revisaoId;
  });
  return m;
}
export function novaRevisao(hist: readonly Revisao[], stlSha256: string, faces: number, correcoes: Correcao[], autor: string, em = new Date()): Revisao {
  if (!/^[0-9a-f]{64}$/.test(stlSha256)) throw new Error("sha256 do STL inválido."); if (!autor.trim()) throw new Error("Falta quem fez a correção.");
  const m = marcasDoHistorico(hist, stlSha256, faces);
  for (const c of correcoes) { if (c.rotulo !== 0 && c.rotulo !== GENGIVA && !ehFdi(denteDoRotulo(c.rotulo))) throw new Error(`Rótulo inválido: ${c.rotulo}.`); for (const f of c.faces) { if (!Number.isInteger(f) || f < 0 || f >= faces) throw new Error(`Face ${f} não existe neste STL.`); m[f] = c.rotulo; } }
  const r = { stlSha256, anterior: hist.at(-1)?.revisaoId ?? null, numero: hist.length + 1, autor, em: em.toISOString(), faces, correcoes: correcoes.map((c) => ({ rotulo: c.rotulo, faces: [...c.faces] })), marcasSha256: sha256(m) };
  return { ...r, revisaoId: sha256(conteudo(r)) };
}
/** Identifica a segmentação usada pela receita: STL + revisão + resultado. */
export interface VinculoSegmentacao { stlSha256: string; revisaoId: string | null; segmentacaoSha256: string }
export function vincular(stlSha256: string, s: Segmentacao, hist: readonly Revisao[]): VinculoSegmentacao { return { stlSha256, revisaoId: hist.at(-1)?.revisaoId ?? null, segmentacaoSha256: sha256(s.rotulo) }; }
export function exigirVinculo(receita: Partial<VinculoSegmentacao> | null | undefined, atual: VinculoSegmentacao): void {
  if (!receita || receita.stlSha256 !== atual.stlSha256) throw new Error("Receita sem vínculo com este STL: a lente não é construída.");
  if (receita.revisaoId !== atual.revisaoId || receita.segmentacaoSha256 !== atual.segmentacaoSha256) throw new Error("A receita foi feita sobre outra revisão da separação: refazer a proposta antes da lente.");
}
