/** Triângulos (9 números cada) de um STL binário ou de texto; null quando o arquivo não é um STL válido. */
export function triangulosDoStl(bytes: Buffer): Float64Array | null {
  const n = bytes.length >= 84 ? bytes.readUInt32LE(80) : 0;
  if (n > 0 && bytes.length === 84 + n * 50) {
    const out = new Float64Array(n * 9);
    for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) out[i * 9 + k] = bytes.readFloatLE(84 + i * 50 + 12 + k * 4);
    return out.every(Number.isFinite) ? out : null;
  }
  const v: number[] = [];
  for (const m of bytes.toString("latin1").matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi)) v.push(Number(m[1]), Number(m[2]), Number(m[3]));
  return v.length > 0 && v.length % 9 === 0 && v.every(Number.isFinite) ? Float64Array.from(v) : null;
}
