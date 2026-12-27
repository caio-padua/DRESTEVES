// Um caso inteiro, inventado, com resposta conhecida: dente 26 preparado, falta o 15, lentes de 13 a 23.
import { arcadaDeBaixo, bocaComCotos } from "./coto-sintetico";
import { pinturaSimulada } from "./arcada-sintetica";
import { pngDeRgba } from "../../lib/png";
import { montarDezArquivos, type Entrega, type Perfil } from "../../lib/esteira/dez-arquivos";
import { conferirAuditoria, conferirProjeto, INSTRUCAO_AUDITORIA, INSTRUCAO_PROJETO, type SaidaAuditoria } from "../../lib/orquestracao/contratos";
import { caixaEmMemoria, executarIa, memoriaEmMemoria, type Dependencias, type Recibo, type Resultado, type Tarefa, type Transporte } from "../../lib/orquestracao/executar-ia";
import { conferirResposta, hashDoPedido, pedidoDeBatismo, type Nome, type RespostaBatismo } from "../../lib/odonto/segmentacao-tecidos/batismo";
import { batizar } from "../../lib/odonto/segmentacao-tecidos/batizar";
import { compararComReferencia } from "../../lib/odonto/segmentacao-tecidos/comparar";
import { novaEvidencia, saturacaoDaCor, somarVista } from "../../lib/odonto/segmentacao-tecidos/evidencia-pintura";
import { stlBinario } from "../../lib/odonto/segmentacao-tecidos/lente-por-dente";
import { EIXOS_SUPERIOR } from "../../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { retalhosPorVinco, vistaNumerada } from "../../lib/odonto/segmentacao-tecidos/retalhos";
import { sha256 } from "../../lib/odonto/segmentacao-tecidos/revisao";
import { denteDoRotulo } from "../../lib/odonto/segmentacao-tecidos/segmentar";
import { montarTopologia } from "../../lib/odonto/segmentacao-tecidos/topologia";
import { camerasClinicas, facesPorPixel, fotoCinza } from "../../lib/odonto/segmentacao-tecidos/vistas";
import type { Malha } from "../../lib/odonto/encaixe/geometria";

export const PERFIL_DE_EXEMPLO: Perfil = {
  folgaMm: 0.05, folgaBordaMm: 0.01, faixaBordaMm: 0.6, contatoMm: 0.02, espacoMordidaMm: 0.02,
  limites: { perfil: "exemplo de bancada, sem aval clínico", folgaMinMm: 0.03, folgaMaxMm: 0.12, interferenciaMaxMm: 0.005, apertadoMaxPct: 2, retencaoMaxMm2: 0.05, coneMinGraus: 2, bordaP95MaxMm: 0.1, aberturaP95MaxMm: 0.05, deslizeMaxMm: 0.5, espessuraMinParedeMm: 0.8, espessuraMinMordidaMm: 1, mordidaMaxMm: 0.03 },
};
const LENTES = [13, 12, 11, 21, 22, 23], PREPARADO = 26, IMPLANTE = 15;

const malha = (pos: Float32Array): Malha => { const t = montarTopologia(pos); return { pos: t.vert, idx: t.idx }; };
const stl = (pos: Float32Array, nome: string): Buffer => stlBinario(pos, Int32Array.from({ length: pos.length / 3 }, (_, i) => i), nome);
const simulado = (responder: (entrada: string) => unknown): Transporte => ({ simulado: true, chamar: async (p) => ({ conteudo: responder(p.entrada), idDaChamada: "simulada", custoUsd: 0 }) });
function sorteio(semente: number): () => number { let s = semente; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export interface CasoRodado { entrega: Entrega; recibos: Recibo[]; auditoria: SaidaAuditoria; diario: string[]; vistas: Array<{ id: string; png: Buffer }>; placar: { antesDaRevisao: number; acertoGengivaDente: number; iouMedio: number; dentes: number[]; retalhosParaPessoa: number; areaConferidaPct: number } }

export async function rodarCasoInventado(): Promise<CasoRodado> {
  const diario: string[] = [], recibos: Recibo[] = [], caixa = caixaEmMemoria(5), memoria = memoriaEmMemoria();
  const boca = bocaComCotos([PREPARADO], { faltam: [IMPLANTE] }), superiorStl = stl(boca.pos, "superior inventada"), inferiorStl = stl(arcadaDeBaixo(0), "inferior inventada");
  const t = montarTopologia(boca.pos), certo = (f: number): number => denteDoRotulo(boca.rotulos[f]!) || 1;

  // 1. Cálculo: divide a superfície em retalhos pelos vincos e numera cada um em sete vistas.
  const retalhos = retalhosPorVinco(t), cameras = camerasClinicas(t, EIXOS_SUPERIOR, 1152, 768), numeradas = cameras.map((c) => vistaNumerada(t, retalhos, c));
  const vistas = numeradas.map((v) => ({ id: v.id, png: pngDeRgba(v.rgba, v.largura, v.altura) })), pedido = pedidoDeBatismo(sha256(superiorStl), retalhos, "superior", numeradas), visiveis = [...new Set(numeradas.flatMap((v) => v.numeros))];
  diario.push(`Cálculo: ${t.n} triângulos viraram ${retalhos.total} retalhos numerados em ${vistas.length} vistas.`);

  // 2. Três IAs dão nome aos retalhos, sem ver a resposta uma da outra.
  const area = new Map<number, Map<number, number>>();
  for (let f = 0; f < t.n; f++) { const r = retalhos.deFace[f]!, m = area.get(r) ?? new Map<number, number>(); m.set(certo(f), (m.get(certo(f)) ?? 0) + t.area[f]!); area.set(r, m); }
  const nome = (r: number): Nome => { const o = [...area.get(r)!].sort((a, b) => b[1] - a[1])[0]!; return o[1] / retalhos.areaMm2[r]! > 0.85 ? o[0] : "misto"; };
  const votante = (semente: number): Transporte => simulado(() => { const d = sorteio(semente); return { votos: visiveis.map((r) => ({ retalho: r, nome: d() < 0.12 ? ([1, 11, 23, null] as Nome[])[Math.floor(d() * 4)]! : nome(r) })) }; });
  const deps: Dependencias = { caixa, memoria, transportes: { "ia-1": votante(5), "ia-2": votante(77), "ia-3": votante(901), pintora: simulado(() => ({ pintada: true })), projetista: simulado(responderProjeto), auditora: simulado(responderAuditoria) } };
  const chamar = async <S,>(x: Tarefa<S>): Promise<S> => { const r: Resultado<S> = await executarIa(x, deps); recibos.push(r.recibo); if (r.estado !== "concluida") throw new Error(`${x.papel}: ${r.estado}. ${r.motivo}`); return r.saida; };
  const comum = { modelo: "simulado", piorCustoUsd: 0.1, prazoMs: 60_000 }, imagens = vistas.map((v) => ({ id: v.id, mime: "image/png", bytes: new Uint8Array(v.png) }));
  const respostas = await Promise.all(["ia-1", "ia-2", "ia-3"].map((provedor) => chamar<RespostaBatismo>({ ...comum, papel: "batismo", provedor, instrucao: pedido.instrucao, entrada: { arcada: pedido.arcada, formato: pedido.esquema }, imagens, conferir: (x) => { const r: RespostaBatismo = { provedor, modelo: "simulado", pedidoSha256: hashDoPedido(pedido), votos: (x as RespostaBatismo).votos }; conferirResposta(pedido, r); return r; } })));

  // 3. A IA de imagem pinta cada vista; a cor volta para o triângulo pela mesma câmera.
  const pintura = novaEvidencia(t.n), saturacao = saturacaoDaCor("#f2ead8"), menores = camerasClinicas(t, EIXOS_SUPERIOR, 768, 512);
  for (const [i, c] of menores.entries()) {
    const ids = facesPorPixel(t, c), foto = pngDeRgba(fotoCinza(t, c, ids), c.largura, c.altura);
    await chamar({ ...comum, papel: "pintura", provedor: "pintora", instrucao: "Pinte gengiva e esmalte sem mudar forma, câmera nem contorno.", entrada: { vista: c.id }, imagens: [{ id: c.id, mime: "image/png", bytes: new Uint8Array(foto) }], conferir: (x) => x });
    somarVista(pintura, t, c, ids, pinturaSimulada(c, ids, boca.rotulos, { semente: i + 1, ondaPx: 3 }), saturacao);
  }

  // 4. Cálculo: junta os votos, confere lado e ordem e separa. O que ficou sem acordo vai para a pessoa.
  const antes = batizar(t, retalhos, pedido, respostas, EIXOS_SUPERIOR, { pintura }), notaAntes = compararComReferencia(t, "antes da revisão", antes.separacao.rotulo, boca.rotulos), duvidas = new Set(antes.batismo.paraConferir);
  diario.push(`Três IAs simuladas, com 12% de erro cada: dentes ${antes.separacao.dentes.join(", ")}. Gengiva e dente certos em ${(100 * notaAntes.acertoGengivaDente).toFixed(1)}% da área.`, ...antes.separacao.avisos);

  // Revisão humana SIMULADA: a pessoa confere os retalhos sem acordo e a margem do dente preparado. A marca dela fica travada.
  const humano = new Uint8Array(t.n);
  let conferida = 0;
  for (let f = 0; f < t.n; f++) if (duvidas.has(retalhos.deFace[f]!) || certo(f) === PREPARADO || antes.separacao.dente[f] === PREPARADO) { humano[f] = certo(f); conferida += t.area[f]!; }
  const { separacao } = batizar(t, retalhos, pedido, respostas, EIXOS_SUPERIOR, { pintura, humano }), nota = compararComReferencia(t, "depois da revisão", separacao.rotulo, boca.rotulos);
  const placar = { antesDaRevisao: notaAntes.acertoGengivaDente, acertoGengivaDente: nota.acertoGengivaDente, iouMedio: nota.iouMedio, dentes: separacao.dentes, retalhosParaPessoa: duvidas.size, areaConferidaPct: (100 * conferida) / t.area.reduce((x, y) => x + y, 0) };
  diario.push(`Revisão humana simulada em ${placar.areaConferidaPct.toFixed(0)}% da área: acerto sobe para ${(100 * nota.acertoGengivaDente).toFixed(1)}%.`);

  // 5. A IA de projeto propõe espessuras; o motor é quem faz a peça.
  const projeto = await chamar({ ...comum, papel: "projeto", provedor: "projetista", instrucao: INSTRUCAO_PROJETO, entrada: { dentes: LENTES }, imagens: [], conferir: conferirProjeto(LENTES) });
  const pilar = bocaComCotos([IMPLANTE]).cotos[0]!;
  const entrega = montarDezArquivos({ superiorStl, inferiorStl, separacao, revisaoId: "caso-inventado", eixos: EIXOS_SUPERIOR, perfil: PERFIL_DE_EXEMPLO, receitas: projeto.propostas, preparados: [PREPARADO], implantes: [{ fdi: IMPLANTE, tipo: "conico", centro: pilar.centro, pilar: malha(pilar.pos), margemDoPilar: pilar.margem, origemDoPilar: "pilar inventado", canalMm: 2.4 }] });
  for (const a of entrega.arquivos) if (a.id === "stl4") diario.push(`${a.nome}: ${a.situacao}. ${a.notas.join(" ")}`);
  for (const r of entrega.retidos) diario.push(`RETIDO ${r.nome}: ${r.motivo}`);

  // 6. A auditora recebe só medidas da peça pronta, nunca a justificativa de quem projetou.
  const medidas = entrega.arquivos.filter((a) => a.id === "stl4").map((a) => ({ fdi: Number(/\d+/.exec(a.nome.slice(5))![0]), situacao: a.situacao, arestasAbertas: a.arestasAbertas, notas: a.notas })), auditados = [...new Set(medidas.map((m) => m.fdi))];
  const auditoria = await chamar({ ...comum, papel: "auditoria", provedor: "auditora", instrucao: INSTRUCAO_AUDITORIA, entrada: { pecas: medidas }, imagens: [], conferir: conferirAuditoria(auditados) });
  const n = (tipo: string) => entrega.arquivos.filter((a) => a.id.startsWith(tipo)).length;
  diario.push(`Auditoria simulada: ${auditoria.parecer}, ${auditoria.achados.length} achados.`, `${n("stl")} arquivos STL nas 5 etapas e ${n("glb")} GLB. ${recibos.length} chamadas simuladas, custo zero.`);
  return { entrega, recibos, auditoria, diario, vistas, placar };
}

function responderProjeto(entrada: string): unknown {
  const { dentes } = JSON.parse(entrada) as { dentes: number[] };
  return { propostas: dentes.map((fdi) => ({ fdi, espessuraCervicalMm: 0.3, espessuraMeioMm: 0.5, espessuraIncisalMm: 0.6, justificativa: "Resposta simulada, com a receita do exemplo." })) };
}
function responderAuditoria(entrada: string): unknown {
  const { pecas } = JSON.parse(entrada) as { pecas: Array<{ fdi: number; situacao: string }> }, ruins = pecas.filter((p) => p.situacao !== "ENCAIXA" && p.situacao !== "PARA_AJUSTE");
  return { parecer: ruins.length ? "com_ressalva" : "sem_ressalva", achados: ruins.map((p) => ({ fdi: p.fdi, severidade: "atencao", descricao: "A peça não passou direto na prova.", evidencia: `situacao = ${p.situacao}` })) };
}
