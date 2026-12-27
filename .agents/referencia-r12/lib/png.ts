import { deflateSync } from "node:zlib";

const TABELA = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Buffer): number => { let c = 0xffffffff; for (const x of b) c = TABELA[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function bloco(tipo: string, dados: Buffer): Buffer {
  const corpo = Buffer.concat([Buffer.from(tipo, "latin1"), dados]), saida = Buffer.alloc(corpo.length + 8);
  saida.writeUInt32BE(dados.length, 0); corpo.copy(saida, 4); saida.writeUInt32BE(crc(corpo), corpo.length + 4);
  return saida;
}

/** PNG de 8 bits com transparência, sem biblioteca de fora. */
export function pngDeRgba(rgba: Uint8Array, largura: number, altura: number): Buffer {
  if (rgba.length !== largura * altura * 4) throw new Error("A imagem não tem o tamanho informado.");
  const cab = Buffer.alloc(13); cab.writeUInt32BE(largura, 0); cab.writeUInt32BE(altura, 4); cab[8] = 8; cab[9] = 6;
  const linhas = Buffer.alloc(altura * (largura * 4 + 1));
  for (let y = 0; y < altura; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * largura * 4, largura * 4).copy(linhas, y * (largura * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco("IHDR", cab), bloco("IDAT", deflateSync(linhas)), bloco("IEND", Buffer.alloc(0))]);
}
