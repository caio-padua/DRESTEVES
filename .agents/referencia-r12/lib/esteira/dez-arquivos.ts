// Os 5 STL e os 5 GLB de um caso, na ordem de dependência do arch-pipeline.ts.
// Recebe a arcada já separada e as decisões já tomadas (receita, dente preparado, implante). Não chama IA, não inventa decisão e não libera fabricação.
import { implantFixtureGeometry } from "@/lib/implant-geometry";
import { implantTypes } from "@/lib/implants";
import { PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { reconstructTooth, toLocal, toothFrame } from "@/lib/tooth-reconstruction";
import { apoioDoPilar, apoioDoPreparo, coroaSobreApoio, soldar, volume, type LimitesCoroa } from "../odonto/coroa-proposta/por-dentro";
import { completarDente, proporCoroa } from "../odonto/coroa-proposta/proposta";
import { assentar, contornoDe } from "../odonto/encaixe/assentamento";
import { lenteEncaixada } from "../odonto/encaixe/lente-encaixada";
import { base, ponto, prepararAlvo, soma, subMalha, un, type Malha, type V3 } from "../odonto/encaixe/geometria";
import { triangulosDoStl } from "../odonto/espessura-stl";
import { direcoesFaciais, stlBinario } from "../odonto/segmentacao-tecidos/lente-por-dente";
import { margensGengivais } from "../odonto/segmentacao-tecidos/margem";
import { sha256, type VinculoSegmentacao } from "../odonto/segmentacao-tecidos/revisao";
import { GENGIVA, type Segmentacao } from "../odonto/segmentacao-tecidos/segmentar";
import { montarTopologia, type Topologia } from "../odonto/segmentacao-tecidos/topologia";
import type { Eixos } from "../odonto/segmentacao-tecidos/vistas";
import type { ReceitaDaLente } from "../orquestracao/contratos";
import { arestasAbertas, glbEmCamadas, lerGlb, tuboDaLinha, type Camada } from "./arquivos-3d";

export type IdArquivo = "stl1" | "glb1" | "stl2" | "glb2" | "glb3" | "stl3" | "stl4" | "stl5" | "glb4" | "glb5";
/** De onde vem a forma que está no arquivo. */
export type OrigemDaForma = "escaneado" | "escaneado_e_completado" | "projetado" | "estimado";
export interface Etapa { id: IdArquivo; titulo: string; depende: IdArquivo[]; uso: "medida" | "tela" | "bancada" }

export const ESTEIRA: readonly Etapa[] = [
  { id: "stl1", titulo: "Arcada original", depende: [], uso: "medida" },
  { id: "glb1", titulo: "Arcada para girar", depende: ["stl1"], uso: "tela" },
  { id: "stl2", titulo: "Dentes separados e fechados", depende: ["stl1"], uso: "medida" },
  { id: "glb2", titulo: "Arcada colorida", depende: ["glb1", "stl2"], uso: "tela" },
  { id: "glb3", titulo: "Dentes clicáveis", depende: ["stl2"], uso: "tela" },
  { id: "stl3", titulo: "Margem por dente", depende: ["stl2"], uso: "medida" },
  { id: "stl4", titulo: "Lente e coroa", depende: ["stl3"], uso: "bancada" },
  { id: "stl5", titulo: "Raiz e implante", depende: ["stl2"], uso: "tela" },
  { id: "glb4", titulo: "Projeto sobre a arcada", depende: ["stl4"], uso: "tela" },
  { id: "glb5", titulo: "Antes e depois", depende: ["glb4"], uso: "tela" },
];

export interface Perfil { folgaMm: number; folgaBordaMm: number; faixaBordaMm: number; contatoMm: number; espacoMordidaMm: number; limites: LimitesCoroa }
export interface PlanoDeImplante { fdi: number; tipo: string; /** Centro da margem do pilar, na posição da boca. */ centro: V3; pilar: Malha; margemDoPilar: V3[]; origemDoPilar: string; canalMm: number }
export interface Caso {
  superiorStl: Buffer;
  inferiorStl: Buffer;
  separacao: Segmentacao;
  revisaoId: string;
  eixos: Eixos;
  perfil: Perfil;
  receitas: ReceitaDaLente[];
  /** Dentes que o scanner já mostra preparados para coroa. */
  preparados: number[];
  implantes: PlanoDeImplante[];
}
export interface Arquivo { id: IdArquivo; nome: string; bytes: Buffer; sha256: string; triangulos: number; arestasAbertas: number | null; volumeMm3: number | null; origem: OrigemDaForma; situacao: string; notas: string[] }
export interface Retido { id: IdArquivo; nome: string; motivo: string }
export interface Entrega { arquivos: Arquivo[]; retidos: Retido[]; vinculo: VinculoSegmentacao; topologia: Topologia }

const PEROLA = [0.94, 0.91, 0.84] as const, ROSA = [0.8, 0.38, 0.42] as const, GESSO = [0.72, 0.72, 0.7] as const, LENTE = [0.97, 0.96, 0.93] as const, TITANIO = [0.6, 0.62, 0.66] as const;

function malhaDoStl(b: Buffer): Malha {
  const t = triangulosDoStl(b);
  if (!t) throw new Error("STL inválido.");
  const x = montarTopologia(t);
  return { pos: x.vert, idx: x.idx };
}

/** Parafuso do catálogo, com a plataforma abaixo da margem e o eixo apontando para o osso. */
function parafuso(p: PlanoDeImplante, paraGengiva: V3): Malha {
  const tipo = implantTypes.find((x) => x.id === p.tipo);
  if (!tipo) throw new Error(`Implante desconhecido: ${p.tipo}`);
  const g = implantFixtureGeometry(tipo.form, tipo.diameter, tipo.length, 0), v = g.getAttribute("position"), indice = g.getIndex();
  if (!indice) throw new Error("Implante sem faces.");
  const cima = un(soma([0, 0, 0], paraGengiva, -1)), q = base(cima, [0, 1, 0]), o = soma(p.centro, paraGengiva, PLATFORM_BELOW_CEJ_MM), pos: number[] = [];
  for (let i = 0; i < v.count; i++) pos.push(...soma(soma(soma(o, q.u, v.getX(i)), q.d, v.getY(i)), q.v, v.getZ(i)));
  return soldar({ pos: Float64Array.from(pos), idx: Int32Array.from(indice.array) });
}

/** Dente com raiz, pelo reconstrutor do DRESTEVES. A raiz é típica do dente, em escala; não foi medida. */
function denteComRaiz(aberto: Malha, fdi: number, frente: V3, superior: boolean): Malha | null {
  const n = aberto.pos.length / 3, zs = Array.from({ length: n }, (_, i) => aberto.pos[i * 3 + 2]!).sort((a, b) => (superior ? b - a : a - b)), centro: V3 = [0, 0, zs[Math.floor(n * 0.03)]!];
  for (let i = 0; i < n; i++) { centro[0] += aberto.pos[i * 3]! / n; centro[1] += aberto.pos[i * 3 + 1]! / n; }
  const quadro = toothFrame(centro, Math.atan2(frente[1], frente[0]), superior), solido = reconstructTooth(toLocal(aberto.pos, quadro), fdi, quadro);
  if (!solido) return null;
  const pos: number[] = [];
  for (let i = 0; i < solido.full.positions.length / 3; i++) { const p = ponto(solido.full.positions, i); pos.push(...soma(soma(soma(centro, quadro.x, p[0]), quadro.y, p[1]), quadro.z, p[2])); }
  return { pos: Float64Array.from(pos), idx: Int32Array.from(solido.full.index) };
}

export function montarDezArquivos(c: Caso): Entrega {
  const arquivos: Arquivo[] = [], retidos: Retido[] = [], prontos = new Set<IdArquivo>();
  const podeFazer = (id: IdArquivo): void => { for (const d of ESTEIRA.find((e) => e.id === id)!.depende) if (!prontos.has(d)) throw new Error(`${id} depende de ${d}, que não foi gerado.`); };
  const guardarStl = (id: IdArquivo, nome: string, m: Malha, origem: OrigemDaForma, situacao: string, notas: string[] = [], pronto?: Buffer): Malha => {
    podeFazer(id);
    const bytes = pronto ?? stlBinario(m.pos, m.idx, nome), relido = malhaDoStl(bytes);
    arquivos.push({ id, nome: `${id}/${nome}.stl`, bytes, sha256: sha256(bytes), triangulos: relido.idx.length / 3, arestasAbertas: arestasAbertas(relido), volumeMm3: volume(relido), origem, situacao, notas });
    prontos.add(id);
    return relido;
  };
  const guardarGlb = (id: IdArquivo, nome: string, camadas: Camada[], origem: OrigemDaForma, extras: object = {}, notas: string[] = []): void => {
    podeFazer(id);
    const bytes = glbEmCamadas(camadas, nome, extras), relido = lerGlb(bytes);
    if (relido.length !== camadas.length) throw new Error(`${nome}: o GLB relido perdeu camada.`);
    arquivos.push({ id, nome: `${id}/${nome}.glb`, bytes, sha256: sha256(bytes), triangulos: relido.reduce((s, x) => s + x.triangulos, 0), arestasAbertas: null, volumeMm3: null, origem, situacao: "GERADO", notas });
    prontos.add(id);
  };

  // STL 1 e GLB 1: o que saiu do scanner, sem mexer.
  const inferior = malhaDoStl(c.inferiorStl), bruto = triangulosDoStl(c.superiorStl);
  if (!bruto) throw new Error("STL superior inválido.");
  const t = montarTopologia(bruto), s = c.separacao;
  if (s.rotulo.length !== t.n) throw new Error(`A separação tem ${s.rotulo.length} faces e o STL tem ${t.n}.`);
  const inteira: Malha = { pos: t.vert, idx: t.idx }, vinculo: VinculoSegmentacao = { stlSha256: sha256(c.superiorStl), revisaoId: c.revisaoId, segmentacaoSha256: sha256(s.rotulo) };
  guardarStl("stl1", "superior", inteira, "escaneado", "ORIGINAL", ["Bytes iguais aos recebidos."], c.superiorStl);
  guardarStl("stl1", "inferior", inferior, "escaneado", "ORIGINAL", ["Bytes iguais aos recebidos."], c.inferiorStl);
  guardarGlb("glb1", "arcadas", [{ nome: "arcada-superior", cor: GESSO, aspereza: 0.9, malha: inteira }, { nome: "arcada-inferior", cor: GESSO, aspereza: 0.9, malha: inferior }], "escaneado");

  // STL 2: cada dente vira um sólido. O que o scanner não viu é completado e contado.
  const paraGengiva = un(c.eixos.gengiva), paraBorda = soma([0, 0, 0], paraGengiva, -1), frente = direcoesFaciais(t, s, c.eixos), faces = new Map<number, number[]>(), gengiva: number[] = [];
  s.rotulo.forEach((r, f) => { if (r === GENGIVA || r === 0) gengiva.push(f); else { const d = s.dente[f]!; (faces.get(d) ?? faces.set(d, []).get(d)!).push(f); } });
  const abertos = new Map<number, Malha>(), fechados = new Map<number, Malha>();
  for (const [fdi, lista] of [...faces].sort((a, b) => a[0] - b[0])) {
    const aberto = subMalha(t.vert, t.idx, lista), x = completarDente(aberto, frente.get(fdi)!, paraBorda), copiado = (100 * x.copiado.reduce((a, b) => a + b, 0)) / x.copiado.length;
    abertos.set(fdi, aberto);
    fechados.set(fdi, guardarStl("stl2", `dente-${fdi}`, soldar(x.malha), "escaneado_e_completado", c.preparados.includes(fdi) ? "DENTE_PREPARADO" : "FECHADO", [`${copiado.toFixed(0)}% dos pontos apoiados no escaneamento; o resto foi completado.`, "Serve para separar, girar e ver volume. A face interna da peça não nasce daqui."]));
  }
  const malhaGengiva = subMalha(t.vert, t.idx, gengiva);

  // GLB 2 e GLB 3: cor por tecido e um objeto com nome por dente.
  guardarGlb("glb2", "arcada-colorida", [{ nome: "gengiva", cor: ROSA, aspereza: 0.18, malha: malhaGengiva }, ...[...abertos].map(([fdi, malha]) => ({ nome: `dente-${fdi}`, cor: PEROLA, malha }))], "escaneado", {}, ["Cor padrão por tecido. Cor de foto exige fotos do paciente."]);
  guardarGlb("glb3", "dentes-clicaveis", [{ nome: "gengiva", cor: ROSA, aspereza: 0.18, malha: malhaGengiva }, ...[...fechados].map(([fdi, malha]) => ({ nome: `dente-${fdi}`, cor: PEROLA, malha }))], "escaneado_e_completado", { dentes: [...fechados.keys()] });

  // STL 3: a volta inteira do dente. Encosta na gengiva pela frente e por trás; entre vizinhos é a divisa do contato.
  const margens = new Map(margensGengivais(t, s).map((m) => [m.fdi, m]));
  for (const [fdi, aberto] of abertos) {
    const volta = contornoDe(aberto), m = margens.get(fdi);
    if (volta.length < 8 || !m) { retidos.push({ id: "stl3", nome: `margem-${fdi}`, motivo: "Não há linha contínua em volta do dente: conferir a separação." }); continue; }
    const duvida = m.duvidosaMm / m.comprimentoMm;
    guardarStl("stl3", `margem-${fdi}`, tuboDaLinha(volta), "escaneado", duvida > 0.25 ? "CONFERIR" : "MEDIDA", [`Maior trecho junto à gengiva: ${m.comprimentoMm.toFixed(1)} mm, ${(100 * duvida).toFixed(0)}% com pouca certeza.`, "Entre os dentes a linha é a divisa do contato, não a margem verdadeira."]);
  }

  // STL 4: a face interna nasce do escaneamento original, com espaço de cimento, e é provada no arquivo relido.
  const pecas: Array<{ nome: string; fdi: number; malha: Malha }> = [], alvoOposto = prepararAlvo(inferior);
  for (const r of c.receitas) {
    const a = assentar(t, s, r.fdi, { eixos: c.eixos, folgaMm: c.perfil.folgaMm, folgaBordaMm: c.perfil.folgaBordaMm, faixaBordaMm: c.perfil.faixaBordaMm });
    const l = lenteEncaixada(a, { ...vinculo, fdi: r.fdi, espessuraCervicalMm: r.espessuraCervicalMm, espessuraMeioMm: r.espessuraMeioMm, espessuraIncisalMm: r.espessuraIncisalMm }, vinculo, c.perfil.limites, c.eixos.gengiva);
    if (!l.peca.stl || !l.peca.fechada || !l.prova) { retidos.push({ id: "stl4", nome: `lente-${r.fdi}`, motivo: l.peca.motivo ?? "A lente não foi construída." }); continue; }
    guardarStl("stl4", `lente-${r.fdi}`, l.peca.fechada, "projetado", l.prova.situacao, [`Espaço do cimento no meio: ${l.prova.folga.p50Mm.toFixed(3)} mm.`], l.peca.stl);
    pecas.push({ nome: `lente-${r.fdi}`, fdi: r.fdi, malha: l.peca.fechada });
  }
  const medidas = { folgaMm: c.perfil.folgaMm, folgaBordaMm: c.perfil.folgaBordaMm, faixaBordaMm: c.perfil.faixaBordaMm, paraBorda, oposta: { alvo: alvoOposto, espacoMm: c.perfil.espacoMordidaMm } };
  const coroas = [
    ...c.preparados.map((fdi) => ({ fdi, tipo: "preparo" as const, plano: null })),
    ...c.implantes.map((plano) => ({ fdi: plano.fdi, tipo: "implante" as const, plano })),
  ];
  for (const { fdi, tipo, plano } of coroas) {
    const forma = proporCoroa(t, s, fdi, { eixos: c.eixos, contatoMm: c.perfil.contatoMm, preparado: tipo === "preparo" });
    const apoio = plano ? apoioDoPilar(plano.pilar, plano.margemDoPilar, plano.origemDoPilar) : apoioDoPreparo(t, s, fdi);
    const k = coroaSobreApoio(forma, apoio, c.perfil.limites, { ...medidas, eixo: plano ? paraBorda : undefined, ...(plano ? { canalMm: plano.canalMm } : {}) }, { t, s });
    // Dois avisos da proposta de forma já foram resolvidos aqui: agora existem a parte de dentro e a arcada oposta.
    const avisos = k.avisos.filter((x) => !x.startsWith("Mordida com os dentes de baixo não conferida") && !x.startsWith("A parte de dentro da coroa ainda não existe"));
    guardarStl("stl4", `coroa-${fdi}-sobre-${tipo}`, k.malha, "projetado", k.situacao, [`Forma: ${forma.deQue}.`, `Espaço do cimento no meio: ${k.prova.folga.p50Mm.toFixed(3)} mm.`, `Parede mais fina: ${k.espessura.paredeMinMm.toFixed(2)} mm.`, ...avisos], k.stl);
    pecas.push({ nome: `coroa-${fdi}`, fdi, malha: k.malha });
  }

  // STL 5: raiz estimada e implante do catálogo. Nenhum dos dois é medida do paciente.
  const parafusos: Camada[] = [];
  for (const [fdi, aberto] of abertos) {
    if (c.preparados.includes(fdi)) continue;
    const m = denteComRaiz(aberto, fdi, frente.get(fdi)!, paraGengiva[2] > 0);
    if (!m) { retidos.push({ id: "stl5", nome: `dente-${fdi}-com-raiz`, motivo: "Coroa pequena demais para estimar a raiz." }); continue; }
    guardarStl("stl5", `dente-${fdi}-com-raiz`, m, "estimado", "ILUSTRATIVO", ["Raiz típica em escala. Raiz real só com tomografia."]);
  }
  for (const p of c.implantes) {
    const m = parafuso(p, paraGengiva);
    guardarStl("stl5", `implante-${p.fdi}`, m, "projetado", "ILUSTRATIVO", ["Parafuso de catálogo genérico. Peça real vem do arquivo do fabricante; osso, só com tomografia."]);
    parafusos.push({ nome: `implante-${p.fdi}`, cor: TITANIO, aspereza: 0.3, malha: m }, { nome: `pilar-${p.fdi}`, cor: TITANIO, aspereza: 0.3, malha: p.pilar });
  }

  // GLB 4 e GLB 5: a conferência do dentista e a conversa com o paciente.
  const comPeca = new Set(pecas.map((p) => p.fdi)), boca: Camada[] = [{ nome: "gengiva", cor: ROSA, aspereza: 0.18, malha: malhaGengiva }, ...[...abertos].map(([fdi, malha]) => ({ nome: `dente-${fdi}`, cor: PEROLA, malha }))], projeto: Camada[] = pecas.map((p) => ({ nome: p.nome, cor: LENTE, aspereza: 0.12, malha: p.malha }));
  guardarGlb("glb4", "projeto-na-arcada", [...boca, ...projeto, ...parafusos], "projetado", { pecas: pecas.map((p) => p.nome), retirarPeloNome: true });
  guardarGlb("glb5", "antes-e-depois", [...boca.map((x) => ({ ...x, nome: `antes/${x.nome}` })), ...boca.filter((x) => !(comPeca.has(Number(x.nome.slice(6))) && c.preparados.includes(Number(x.nome.slice(6))))).map((x) => ({ ...x, nome: `depois/${x.nome}` })), ...projeto.map((x) => ({ ...x, nome: `depois/${x.nome}` }))], "projetado", { grupos: ["antes/", "depois/"] }, ["Mostra só o que foi planejado. Rosto e sorriso exigem foto do paciente."]);
  return { arquivos, retidos, vinculo, topologia: t };
}

/** Ficha do caso: vai junto dos arquivos e diz de onde veio cada um. */
export function manifesto(e: Entrega, extras: object = {}): object {
  return {
    versao: "dez-arquivos/1",
    vinculo: e.vinculo,
    etapas: ESTEIRA.map((x) => ({ ...x, arquivos: e.arquivos.filter((a) => a.id === x.id).map(({ bytes, ...ficha }) => ({ ...ficha, tamanho: bytes.length })), retidos: e.retidos.filter((r) => r.id === x.id) })),
    liberado: false,
    ...extras,
  };
}
