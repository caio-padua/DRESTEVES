// Batismo por retalho, em dois passos. Não chama IA: grava o pedido, e depois lê as respostas que o sistema (que já tem as chaves) recebeu.
// 1) npx tsx --tsconfig .agents/referencia-r12/tsconfig.json .agents/referencia-r12/scripts/batismo.ts --stl arcada.stl --arcada superior --saida ./batismo          grava 7 imagens numeradas e pedido.json
// 2) npx tsx --tsconfig .agents/referencia-r12/tsconfig.json .agents/referencia-r12/scripts/batismo.ts --stl arcada.stl --arcada superior --saida ./batismo --respostas a.json,b.json,c.json [--humano marcas.u8]   grava rotulos.u8 e conferir.json
// Com --sintetico no lugar de --stl, usa a arcada inventada dos testes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pngDeRgba } from "../lib/png";
import { arcadaSintetica } from "../tests/apoio/arcada-sintetica";
import { batizar } from "../lib/odonto/segmentacao-tecidos/batizar";
import { montarTopologia } from "../lib/odonto/segmentacao-tecidos/topologia";
import { EIXOS_SUPERIOR } from "../lib/odonto/segmentacao-tecidos/regioes-do-estudo";
import { camerasClinicas } from "../lib/odonto/segmentacao-tecidos/vistas";
import { sha256 } from "../lib/odonto/segmentacao-tecidos/revisao";
import { retalhosPorVinco, vistaNumerada } from "../lib/odonto/segmentacao-tecidos/retalhos";
import { hashDoPedido, pedidoDeBatismo, type RespostaBatismo } from "../lib/odonto/segmentacao-tecidos/batismo";

const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? undefined : process.argv[i + 1]; }, saida = arg("saida") ?? "./batismo-saida"; mkdirSync(saida, { recursive: true }); if ((arg("arcada") ?? "superior") !== "superior") throw new Error("Só a arcada superior foi testada até agora.");
const inv = process.argv.includes("--sintetico") ? arcadaSintetica({ passo: 0.3 }) : null, caminho = arg("stl"); if (!inv && !caminho) throw new Error("Informar --stl ou --sintetico.");
const bytes = inv ? Buffer.from(inv.pos.buffer) : readFileSync(caminho!), pos = inv ? inv.pos : (() => { const n = bytes.readUInt32LE(80); if (bytes.length !== 84 + n * 50) throw new Error("Só STL binário."); const p = new Float32Array(n * 9); for (let f = 0; f < n; f++) for (let k = 0; k < 9; k++) p[f * 9 + k] = bytes.readFloatLE(96 + f * 50 + k * 4); return p; })();
const t = montarTopologia(pos), r = retalhosPorVinco(t), vistas = camerasClinicas(t, EIXOS_SUPERIOR).map((c) => vistaNumerada(t, r, c)), pedido = pedidoDeBatismo(sha256(bytes), r, "superior", vistas), respostas = arg("respostas");
for (const v of vistas) writeFileSync(join(saida, `retalhos-${v.id}.png`), pngDeRgba(v.rgba, v.largura, v.altura));
if (!respostas) { writeFileSync(join(saida, "pedido.json"), JSON.stringify({ pedidoSha256: hashDoPedido(pedido), pedido }, null, 2)); console.log(`${r.total} retalhos. Pedido e 7 imagens em ${saida}`); }
else { const lidas = respostas.split(",").map((f) => { if (!existsSync(f)) throw new Error(`Resposta não encontrada: ${f}`); return JSON.parse(readFileSync(f, "utf8")) as RespostaBatismo; }), hum = arg("humano"), x = batizar(t, r, pedido, lidas, EIXOS_SUPERIOR, { humano: hum ? new Uint8Array(readFileSync(hum)) : undefined }); writeFileSync(join(saida, "rotulos.u8"), x.separacao.rotulo); writeFileSync(join(saida, "conferir.json"), JSON.stringify({ dentes: x.separacao.dentes, avisos: [...x.batismo.avisos, ...x.separacao.avisos], retalhosParaConferir: x.batismo.paraConferir }, null, 2)); console.log(`Dentes ${x.separacao.dentes.join(", ")}. Para conferir: ${x.batismo.paraConferir.length} retalhos. Rótulos em ${saida}/rotulos.u8`); }
