// Do escaneamento aos 5 STL e 5 GLB, com a orquestração de IA inteira, numa boca INVENTADA.
// npx tsx --tsconfig .agents/referencia-r12/tsconfig.json .agents/referencia-r12/scripts/caso-completo.ts --saida ./caso-exemplo
// As IAs daqui são SIMULADAS: respondem a partir da resposta certa, com erro de propósito. Isto prova o programa, não prova que uma IA real acerta.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { rodarCasoInventado } from "../tests/apoio/caso-inventado";
import { manifesto } from "../lib/esteira/dez-arquivos";

const i = process.argv.indexOf("--saida"), saida = i < 0 ? "./caso-exemplo" : process.argv[i + 1]!;
const gravar = (nome: string, b: Uint8Array | string) => { const f = join(saida, nome); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, b); };
const r = await rodarCasoInventado();
for (const a of r.entrega.arquivos) gravar(a.nome, a.bytes);
for (const v of r.vistas) gravar(`vistas-numeradas/${v.id}.png`, v.png);
gravar("manifesto.json", JSON.stringify(manifesto(r.entrega, { origem: "boca inventada", ias: "simuladas", separacao: r.placar }), null, 2));
gravar("recibos.json", JSON.stringify({ aviso: "Chamadas simuladas. Custo real zero.", recibos: r.recibos, auditoria: r.auditoria, diario: r.diario }, null, 2));
for (const l of r.diario) console.log(l);
