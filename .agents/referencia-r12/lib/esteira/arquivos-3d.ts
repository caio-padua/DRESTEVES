// STL binário e GLB em camadas, sempre a partir de malha indexada. STL leva medida; GLB leva apresentação.
import { base, esc, menos, ponto, soma, un, type Malha, type V3 } from "../odonto/encaixe/geometria";

export interface Camada { nome: string; cor: readonly [number, number, number]; opacidade?: number; aspereza?: number; malha: Malha }

const alinhar = (n: number) => (n + 3) & ~3;

/** Um objeto com nome por camada: a tela liga, desliga, gira ou retira cada dente pelo nome. */
export function glbEmCamadas(camadas: readonly Camada[], cena: string, extras: object = {}): Buffer {
  const partes: Buffer[] = [], views: object[] = [], acessos: object[] = [], malhas: object[] = [], nos: object[] = [], materiais: object[] = [];
  let desloca = 0;
  const guardar = (b: Buffer, alvo: number) => { views.push({ buffer: 0, byteOffset: desloca, byteLength: b.length, target: alvo }); partes.push(b); desloca += b.length; };
  camadas.forEach((c, i) => {
    if (c.malha.idx.length === 0) throw new Error(`Camada vazia: ${c.nome}`);
    const pos = Float32Array.from(c.malha.pos), idx = Uint32Array.from(c.malha.idx), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    pos.forEach((x, k) => { if (!Number.isFinite(x)) throw new Error(`Coordenada inválida em ${c.nome}`); min[k % 3] = Math.min(min[k % 3]!, x); max[k % 3] = Math.max(max[k % 3]!, x); });
    guardar(Buffer.from(pos.buffer), 34962); guardar(Buffer.from(idx.buffer), 34963);
    acessos.push({ bufferView: i * 2, componentType: 5126, count: pos.length / 3, type: "VEC3", min, max }, { bufferView: i * 2 + 1, componentType: 5125, count: idx.length, type: "SCALAR" });
    const opacidade = c.opacidade ?? 1;
    materiais.push({ name: c.nome, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...c.cor, opacidade], metallicFactor: 0, roughnessFactor: c.aspereza ?? 0.35 }, ...(opacidade < 1 ? { alphaMode: "BLEND" } : {}) });
    malhas.push({ name: c.nome, primitives: [{ attributes: { POSITION: i * 2 }, indices: i * 2 + 1, material: i }] });
    nos.push({ name: c.nome, mesh: i });
  });
  const bin = Buffer.concat(partes);
  const json = Buffer.from(JSON.stringify({ asset: { version: "2.0", generator: "PAX Odonto referencia R12" }, scene: 0, scenes: [{ name: cena, nodes: nos.map((_, i) => i), extras }], nodes: nos, meshes: malhas, materials: materiais, accessors: acessos, bufferViews: views, buffers: [{ byteLength: bin.length }] }));
  const saida = Buffer.alloc(28 + alinhar(json.length) + alinhar(bin.length), 0);
  saida.write("glTF", 0, "latin1"); saida.writeUInt32LE(2, 4); saida.writeUInt32LE(saida.length, 8);
  saida.writeUInt32LE(alinhar(json.length), 12); saida.write("JSON", 16, "latin1"); saida.fill(0x20, 20, 20 + alinhar(json.length)); json.copy(saida, 20);
  const b = 20 + alinhar(json.length); saida.writeUInt32LE(alinhar(bin.length), b); saida.write("BIN\0", b + 4, "latin1"); bin.copy(saida, b + 8);
  return saida;
}

/** Relê o GLB gravado e devolve nome e triângulos de cada objeto. */
export function lerGlb(b: Buffer): Array<{ nome: string; triangulos: number }> {
  if (b.toString("latin1", 0, 4) !== "glTF" || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length) throw new Error("GLB inválido.");
  const n = b.readUInt32LE(12), j = JSON.parse(b.toString("utf8", 20, 20 + n)) as { nodes: Array<{ name: string; mesh: number }>; meshes: Array<{ primitives: Array<{ indices: number }> }>; accessors: Array<{ count: number }> };
  return j.nodes.map((no) => ({ nome: no.name, triangulos: j.accessors[j.meshes[no.mesh]!.primitives[0]!.indices]!.count / 3 }));
}

/** Tubo fino em volta de uma linha fechada. Fica fechado, para abrir em qualquer programa de STL. */
export function tuboDaLinha(linha: readonly V3[], raioMm = 0.1, lados = 6): Malha {
  const n = linha.length, pos: number[] = [], idx: number[] = [];
  if (n < 3) throw new Error("Linha curta demais.");
  for (let i = 0; i < n; i++) {
    const d = un(menos(linha[(i + 1) % n]!, linha[(i - 1 + n) % n]!)), q = base(d, Math.abs(esc(d, [0, 0, 1])) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
    for (let k = 0; k < lados; k++) { const a = (2 * Math.PI * k) / lados; pos.push(...soma(soma(linha[i]!, q.u, raioMm * Math.cos(a)), q.v, raioMm * Math.sin(a))); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < lados; k++) {
    const a = i * lados + k, b = i * lados + ((k + 1) % lados), c = ((i + 1) % n) * lados + k, d = ((i + 1) % n) * lados + ((k + 1) % lados);
    idx.push(a, b, d, a, d, c);
  }
  return { pos: Float64Array.from(pos), idx: Int32Array.from(idx) };
}

/** Arestas que não têm exatamente uma face de cada lado. Zero = sólido fechado. */
export function arestasAbertas(m: Malha): number {
  const v = new Map<string, number>(); let n = 0;
  const id = new Map<string, number>(), de = (i: number): number => { const k = ponto(m.pos, i).map((x) => Math.round(x * 1e4)).join(); let j = id.get(k); if (j === undefined) { j = id.size; id.set(k, j); } return j; };
  for (let f = 0; f < m.idx.length; f += 3) {
    const t = [de(m.idx[f]!), de(m.idx[f + 1]!), de(m.idx[f + 2]!)];
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    for (let k = 0; k < 3; k++) { const a = t[k]!, b = t[(k + 1) % 3]!, c = `${Math.min(a, b)} ${Math.max(a, b)}`, x = v.get(c) ?? 0; v.set(c, x + (a < b ? 1 : -1) + 1000); }
  }
  for (const x of v.values()) if (x !== 2000) n++;
  return n;
}
