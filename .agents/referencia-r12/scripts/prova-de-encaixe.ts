// Faz as lentes com folga, os troqueis e a tela Prova de Encaixe. Só lê o que recebe; não chama IA, não toca em banco e não publica.
// Exemplo inventado:  npx tsx --tsconfig .agents/referencia-r12/tsconfig.json .agents/referencia-r12/scripts/prova-de-encaixe.ts --sintetico --dentes 11,21 --saida ./saida
// Exame real (só na bancada privada):  npx tsx --tsconfig .agents/referencia-r12/tsconfig.json .agents/referencia-r12/scripts/prova-de-encaixe.ts --stl arcada.stl --rotulos rotulos.u8 --revisao <id> --perfil perfil.json --receita receita.json --dentes 11,21 --saida ./saida
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { arcadaSintetica } from "../tests/apoio/arcada-sintetica";
import { montarTopologia } from "../lib/odonto/segmentacao-tecidos/topologia";
import { EIXOS_SUPERIOR, segmentacaoDosRotulos } from "../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { sha256, type VinculoSegmentacao } from "../lib/odonto/segmentacao-tecidos/revisao";
import { pecaDoDente } from "../lib/odonto/segmentacao-tecidos/lente-por-dente";
import { assentar } from "../lib/odonto/encaixe/assentamento";
import { provarEncaixe, type LimitesEncaixe } from "../lib/odonto/encaixe/prova-de-encaixe";
import { entradaNoTroquelMm, lenteEncaixada, troquelDeProva } from "../lib/odonto/encaixe/lente-encaixada";
import { telaDaProva, type DenteNaTela } from "../lib/odonto/encaixe/tela-da-prova";

interface Perfil { folgaMm: number; folgaBordaMm: number; faixaBordaMm: number; limites: LimitesEncaixe }
const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? undefined : process.argv[i + 1]; }, sintetico = process.argv.includes("--sintetico"), saida = arg("saida") ?? "./prova-de-encaixe-saida", dentes = (arg("dentes") ?? "11,21").split(",").map(Number); mkdirSync(saida, { recursive: true });
const obrigatorio = (n: string) => { const v = arg(n); if (!v) throw new Error(`No exame real, informar --${n}.`); return v; };
// Valores do exemplo inventado. No exame real vêm do protético, em perfil.json e receita.json.
const EXEMPLO: Perfil = { folgaMm: 0.05, folgaBordaMm: 0.01, faixaBordaMm: 0.6, limites: { perfil: "exemplo de bancada, sem aval clínico", folgaMinMm: 0.03, folgaMaxMm: 0.12, interferenciaMaxMm: 0.005, apertadoMaxPct: 2, retencaoMaxMm2: 0.05, coneMinGraus: 4, bordaP95MaxMm: 0.1, aberturaP95MaxMm: 0.05, deslizeMaxMm: 0.5 } };
const perfil: Perfil = sintetico ? EXEMPLO : JSON.parse(readFileSync(obrigatorio("perfil"), "utf8")), receita = sintetico ? { espessuraCervicalMm: 0.3, espessuraMeioMm: 0.5, espessuraIncisalMm: 0.6 } : JSON.parse(readFileSync(obrigatorio("receita"), "utf8"));
const lerStl = (b: Buffer) => { const n = b.readUInt32LE(80); if (b.length !== 84 + n * 50) throw new Error("Só STL binário."); const p = new Float32Array(n * 9); for (let f = 0; f < n; f++) for (let k = 0; k < 9; k++) p[f * 9 + k] = b.readFloatLE(84 + f * 50 + 12 + k * 4); return p; };
const inv = sintetico ? arcadaSintetica({ passo: 0.3 }) : null, bytes = inv ? Buffer.from(inv.pos.buffer) : readFileSync(obrigatorio("stl")), t = montarTopologia(inv ? inv.pos : lerStl(bytes)), rotulos = inv ? inv.verdade : new Uint8Array(readFileSync(obrigatorio("rotulos"))); if (rotulos.length !== t.n) throw new Error(`Os rótulos têm ${rotulos.length} faces e o STL ${t.n}.`);
const s = segmentacaoDosRotulos(rotulos), vinculo: VinculoSegmentacao = { stlSha256: sha256(bytes), revisaoId: inv ? "exemplo-inventado" : obrigatorio("revisao"), segmentacaoSha256: sha256(s.rotulo) }, tela: DenteNaTela[] = [], resumo: object[] = [], g = EIXOS_SUPERIOR.gengiva;
for (const fdi of dentes) {
  const A = assentar(t, s, fdi, { eixos: EIXOS_SUPERIOR, ...perfil }), r = { ...vinculo, ...receita, fdi }, nova = lenteEncaixada(A, r, vinculo, perfil.limites, g), n = A.interna.idx.length / 3, z = A.recorte.idx.length / 3, colada = pecaDoDente(A.recorte, r, vinculo), q = troquelDeProva(A, { gengiva: g });
  const antes = colada.fechada ? provarEncaixe({ peca: { ...colada.fechada, facesExternas: z, facesInternas: z }, dente: A.alvo, vizinhanca: A.vizinhanca, eixo: A.eixo, gengiva: g, contorno: A.contorno, faixaBordaMm: perfil.faixaBordaMm, limites: perfil.limites }) : null;
  if (nova.peca.stl) writeFileSync(join(saida, `lente-${fdi}.stl`), nova.peca.stl); writeFileSync(join(saida, `troquel-${fdi}.stl`), q.stl); const pecas = []; if (colada.fechada && antes) pecas.push({ nome: "Antes, colada no dente", malha: colada.fechada, facesExternas: z, facesInternas: z, prova: antes, espessuraP5Mm: null, espessuraP50Mm: null }); if (nova.peca.fechada && nova.prova) pecas.push({ nome: "Agora, com folga", malha: nova.peca.fechada, facesExternas: n, facesInternas: n, prova: nova.prova, espessuraP5Mm: nova.espessuraP5Mm, espessuraP50Mm: nova.espessuraP50Mm }); if (pecas.length) tela.push({ fdi, eixo: A.eixo, gengiva: g, dente: A.alvo, vizinhanca: A.vizinhanca, pecas });
  const semMapa = (p: typeof antes) => p && { ...p, mapa: undefined }, x = { fdi, construida: nova.peca.ok, motivo: nova.peca.motivo, stlSha256: nova.peca.stlSha256, troquelSha256: q.stlSha256, lenteNoTroquelMm: nova.peca.fechada ? entradaNoTroquelMm(nova, q) : null, inclinacaoDoEixoGraus: A.inclinacaoGraus, linhaAlisadaDesvioMm: A.desvioDoRecorteMm, espessuraP5Mm: nova.espessuraP5Mm, espessuraP50Mm: nova.espessuraP50Mm, agora: semMapa(nova.prova), antes: semMapa(antes) }; resumo.push(x); console.log(`Dente ${fdi}: antes ${antes?.situacao ?? "não construída"}, agora ${nova.prova?.situacao ?? nova.peca.motivo}`);
}
writeFileSync(join(saida, "prova.json"), JSON.stringify({ origem: sintetico ? "malha inventada" : "exame", vinculo, perfil, receita, dentes: resumo }, null, 2));
if (tela.length) writeFileSync(join(saida, "prova-de-encaixe.html"), telaDaProva("Prova de Encaixe", sintetico ? "Malha inventada para teste. Não é paciente." : "Uso de bancada. Não liberado para paciente.", tela)); console.log(`Pronto em ${saida}`);
