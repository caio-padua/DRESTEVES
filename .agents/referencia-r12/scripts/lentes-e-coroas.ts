// Lentes em lote com gancho e linha já traçada, tela do protético, e coroa para dente que falta. Só lê o que recebe; não chama IA, não toca em banco e não publica.
// 1) Exemplo inventado:   npx tsx --tsconfig .agents/referencia-r12/tsconfig.json .agents/referencia-r12/scripts/lentes-e-coroas.ts --sintetico --dentes 15,14,13,12,11,21,22,23,24,25 --gancho 0.8 --saida ./saida
// 2) Depois do protético: o mesmo comando com --ajustes ajustes-do-protetico.json (refaz só com os toques dele e mede de novo)
// 3) Coroa:               npx tsx --tsconfig .agents/referencia-r12/tsconfig.json .agents/referencia-r12/scripts/lentes-e-coroas.ts --sintetico --coroa 21 --saida ./saida
// Exame real só na bancada privada: --stl arcada.stl --rotulos rotulos.u8 --revisao <id> --perfil perfil.json --receita receita.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { arcadaSintetica } from "../tests/apoio/arcada-sintetica";
import { montarTopologia } from "../lib/odonto/segmentacao-tecidos/topologia";
import { EIXOS_SUPERIOR, segmentacaoDosRotulos } from "../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { sha256, type VinculoSegmentacao } from "../lib/odonto/segmentacao-tecidos/revisao";
import { choqueEntrePecas } from "../lib/odonto/segmentacao-tecidos/lente-por-dente";
import { assentar } from "../lib/odonto/encaixe/assentamento";
import type { LimitesEncaixe } from "../lib/odonto/encaixe/prova-de-encaixe";
import { lenteEncaixada, type LenteEncaixada } from "../lib/odonto/encaixe/lente-encaixada";
import { cenaDoDente, lerToques, telaDaLinha, type DenteDaLinha } from "../lib/odonto/encaixe/tela-da-linha";
import { proporCoroa } from "../lib/odonto/coroa-proposta/proposta";

interface Perfil { folgaMm: number; folgaBordaMm: number; faixaBordaMm: number; contatoMm: number; limites: LimitesEncaixe }
const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? undefined : process.argv[i + 1]; }, sintetico = process.argv.includes("--sintetico"), saida = arg("saida") ?? "./lentes-saida", coroa = arg("coroa") ? Number(arg("coroa")) : null; mkdirSync(saida, { recursive: true });
const obrigatorio = (n: string) => { const v = arg(n); if (!v) throw new Error(`No exame real, informar --${n}.`); return v; }, br = (x: number, n = 2) => x.toFixed(n).replace(".", ",");
const EXEMPLO: Perfil = { folgaMm: 0.05, folgaBordaMm: 0.01, faixaBordaMm: 0.6, contatoMm: 0.02, limites: { perfil: "exemplo de bancada, sem aval clínico", folgaMinMm: 0.03, folgaMaxMm: 0.12, interferenciaMaxMm: 0.005, apertadoMaxPct: 2, retencaoMaxMm2: 0.05, coneMinGraus: 4, bordaP95MaxMm: 0.1, aberturaP95MaxMm: 0.05, deslizeMaxMm: 0.5 } };
const perfil: Perfil = sintetico ? EXEMPLO : JSON.parse(readFileSync(obrigatorio("perfil"), "utf8"));
const lerStl = (b: Buffer) => { const n = b.readUInt32LE(80); if (b.length !== 84 + n * 50) throw new Error("Só STL binário."); const p = new Float32Array(n * 9); for (let f = 0; f < n; f++) for (let k = 0; k < 9; k++) p[f * 9 + k] = b.readFloatLE(84 + f * 50 + 12 + k * 4); return p; };
const inv = sintetico ? arcadaSintetica({ passo: 0.3, mamelosMm: 0.3, ausentes: coroa ? [coroa] : [] }) : null, bytes = inv ? Buffer.from(inv.pos.buffer) : readFileSync(obrigatorio("stl")), t = montarTopologia(inv ? inv.pos : lerStl(bytes)), rotulos = inv ? inv.verdade : new Uint8Array(readFileSync(obrigatorio("rotulos"))); if (rotulos.length !== t.n) throw new Error(`Os rótulos têm ${rotulos.length} faces e o STL ${t.n}.`);
const s = segmentacaoDosRotulos(rotulos), vinculo: VinculoSegmentacao = { stlSha256: sha256(bytes), revisaoId: inv ? "exemplo-inventado" : obrigatorio("revisao"), segmentacaoSha256: sha256(s.rotulo) }, g = EIXOS_SUPERIOR.gengiva;

if (coroa) {
  const c = proporCoroa(t, s, coroa, { eixos: EIXOS_SUPERIOR, contatoMm: perfil.contatoMm }); writeFileSync(join(saida, `coroa-${coroa}.stl`), c.stl); const { malha: _m, copiado: _c, stl: _s, ...ficha } = c; void _m; void _c; void _s; writeFileSync(join(saida, `coroa-${coroa}.json`), JSON.stringify({ origemDoArquivo: sintetico ? "malha inventada" : "exame", vinculo, ...ficha }, null, 2)); console.log(`Coroa ${coroa}: ${c.deQue}; ${br(c.copiadoPct, 0)}% copiado, o resto completado; ${c.situacao}`); for (const a of c.avisos) console.log(`  ${a}`);
} else {
  const receita = sintetico ? { espessuraCervicalMm: 0.3, espessuraMeioMm: 0.5, espessuraIncisalMm: 0.6 } : JSON.parse(readFileSync(obrigatorio("receita"), "utf8")), dentes = (arg("dentes") ?? "13,12,11,21,22,23").split(",").map(Number), gancho = Number(arg("gancho") ?? 0), toques = arg("ajustes") ? lerToques(JSON.parse(readFileSync(arg("ajustes")!, "utf8")), vinculo) : null;
  const t0 = performance.now(), tela: DenteDaLinha[] = [], feitas: LenteEncaixada[] = [], resumo: object[] = [];
  for (const fdi of dentes) {
    const doDente = toques?.dentes.find((d) => d.fdi === fdi), A = assentar(t, s, fdi, { eixos: EIXOS_SUPERIOR, ...perfil, gancho: gancho > 0 && fdi % 10 <= 3 ? { palatinoMm: gancho } : undefined, ajustes: doDente?.ajustes }), l = lenteEncaixada(A, { ...vinculo, ...receita, fdi }, vinculo, perfil.limites, g), p = l.prova, situacao = p?.situacao ?? "NAO_CONSTRUIDA"; feitas.push(l); if (l.peca.stl) writeFileSync(join(saida, `lente-${fdi}.stl`), l.peca.stl);
    const medidas = p ? [`Espaço do cimento: ${br(p.folga.p50Mm)} mm`, `Entrada: ${p.entrada.motivo}`, `Desliza até ${br(p.berco.deslizeMm)} mm`, ...(A.ganchoMm > 0 ? [`Gancho: até ${br(A.ganchoMm)} mm por trás`] : []), ...(A.linhaForaDoDente ? [`A linha encosta na gengiva ou no vizinho em ${A.linhaForaDoDente} ponto(s): conferir`] : [])] : [l.peca.motivo ?? "Não construída"];
    tela.push({ A, cena: cenaDoDente(t.vert, t.idx, t.centro, A), gengiva: g, situacao: ({ ENCAIXA: "A lente encaixa nesta linha.", AJUSTA: "Encaixa, com algo a ajustar.", NAO_ENCAIXA: "Não encaixa nesta linha.", SEM_PROVA: "Falta limite no perfil." } as Record<string, string>)[situacao] ?? "A lente não foi construída.", medidas }); resumo.push({ fdi, situacao, stlSha256: l.peca.stlSha256, toques: doDente?.ajustes.length ?? 0, linhaAprovada: doDente?.aprovado ?? false, ganchoPedidoMm: gancho > 0 && fdi % 10 <= 3 ? gancho : 0, ganchoFeitoMm: A.ganchoMm, linhaForaDoDente: A.linhaForaDoDente, prova: p && { ...p, mapa: undefined } }); console.log(`Dente ${fdi}: ${situacao}${doDente?.ajustes.length ? `, ${doDente.ajustes.length} toque(s) do protético` : ""}`);
  }
  const choques: string[] = []; for (let i = 0; i < feitas.length; i++) for (let j = i + 1; j < feitas.length; j++) if (feitas[i]!.peca.ok && feitas[j]!.peca.ok && Math.abs(i - j) === 1 && choqueEntrePecas(feitas[i]!.peca, feitas[j]!.peca) > 0) choques.push(`${feitas[i]!.fdi} e ${feitas[j]!.fdi}`);
  const segundos = (performance.now() - t0) / 1000; writeFileSync(join(saida, "lentes.json"), JSON.stringify({ origemDoArquivo: sintetico ? "malha inventada" : "exame", vinculo, perfil, receita, segundos, lentesQueSeTocam: choques, dentes: resumo }, null, 2)); writeFileSync(join(saida, "linha-do-protetico.html"), telaDaLinha("Linha das lentes", sintetico ? "Malha inventada para teste. Não é paciente." : "Uso de bancada. Não liberado para paciente.", vinculo, tela)); console.log(`${dentes.length} lentes em ${br(segundos, 0)} s. Lentes que se tocam: ${choques.join(", ") || "nenhuma"}. Pronto em ${saida}`);
}
