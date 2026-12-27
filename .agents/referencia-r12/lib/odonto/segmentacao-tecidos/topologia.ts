// Malha soldada com vizinhança e curvatura. As faces ficam na ORDEM do STL original: o rótulo da face i vale para o triângulo i do arquivo.
export interface Topologia {
  n: number; vert: Float64Array; idx: Int32Array; centro: Float32Array; normal: Float32Array; area: Float32Array;
  /** Vizinha pela aresta k da face f (f*3+k), ou -1. */ viz: Int32Array;
  /** Comprimento da aresta e distância entre centros, em mm. */ aresta: Float32Array; passo: Float32Array;
  /** Concavidade por mm na aresta, medida em normais suavizadas: positivo = vale (sulco gengival, contato entre dentes). */ concavo: Float32Array;
  arestasRamificadas: number;
}
const CH = 1e5;

export function montarTopologia(pos: ArrayLike<number>, suavizacoes = 4): Topologia {
  if (pos.length === 0 || pos.length % 9 !== 0) throw new Error("Malha vazia ou incompleta: esperados 9 números por triângulo.");
  const n = pos.length / 9, idx = new Int32Array(n * 3), v: number[] = [], mapa = new Map<string, number>();
  for (let i = 0; i < n * 3; i++) {
    const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
    if (!Number.isFinite(x + y + z)) throw new Error("Malha com coordenada inválida.");
    const k = `${Math.round(x * CH)},${Math.round(y * CH)},${Math.round(z * CH)}`;
    let id = mapa.get(k); if (id === undefined) { id = v.length / 3; mapa.set(k, id); v.push(x, y, z); } idx[i] = id;
  }
  const vert = Float64Array.from(v), nv = v.length / 3, centro = new Float32Array(n * 3), normal = new Float32Array(n * 3), area = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    const a = idx[f * 3]! * 3, b = idx[f * 3 + 1]! * 3, c = idx[f * 3 + 2]! * 3;
    const ux = vert[b]! - vert[a]!, uy = vert[b + 1]! - vert[a + 1]!, uz = vert[b + 2]! - vert[a + 2]!, wx = vert[c]! - vert[a]!, wy = vert[c + 1]! - vert[a + 1]!, wz = vert[c + 2]! - vert[a + 2]!;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz);
    area[f] = l / 2; if (l > 0) { normal[f * 3] = nx / l; normal[f * 3 + 1] = ny / l; normal[f * 3 + 2] = nz / l; }
    for (let k = 0; k < 3; k++) centro[f * 3 + k] = (vert[a + k]! + vert[b + k]! + vert[c + k]!) / 3;
  }
  const viz = new Int32Array(n * 3).fill(-1), dono = new Map<number, number>(); let ramificadas = 0;
  for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) {
    const a = idx[f * 3 + k]!, b = idx[f * 3 + ((k + 1) % 3)]!; if (a === b) continue;
    const ch = Math.min(a, b) * nv + Math.max(a, b), o = dono.get(ch);
    if (o === undefined) dono.set(ch, f * 3 + k); else if (o >= 0) { viz[f * 3 + k] = Math.floor(o / 3); viz[o] = f; dono.set(ch, -1); } else ramificadas++;
  }
  // curvatura: o ruído do scanner some na média das normais vizinhas; o sulco, que é contínuo, permanece
  let s = Float32Array.from(normal);
  for (let r = 0; r < suavizacoes; r++) {
    const t = new Float32Array(n * 3);
    for (let f = 0; f < n; f++) {
      for (let d = 0; d < 3; d++) t[f * 3 + d] = s[f * 3 + d]! * area[f]!;
      for (let k = 0; k < 3; k++) { const g = viz[f * 3 + k]!; if (g >= 0) for (let d = 0; d < 3; d++) t[f * 3 + d]! += s[g * 3 + d]! * area[g]!; }
      const l = Math.hypot(t[f * 3]!, t[f * 3 + 1]!, t[f * 3 + 2]!) || 1; for (let d = 0; d < 3; d++) t[f * 3 + d]! /= l;
    }
    s = t;
  }
  const aresta = new Float32Array(n * 3), passo = new Float32Array(n * 3), concavo = new Float32Array(n * 3);
  for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) {
    const a = idx[f * 3 + k]! * 3, b = idx[f * 3 + ((k + 1) % 3)]! * 3, g = viz[f * 3 + k]!;
    aresta[f * 3 + k] = Math.hypot(vert[a]! - vert[b]!, vert[a + 1]! - vert[b + 1]!, vert[a + 2]! - vert[b + 2]!);
    if (g < 0) continue;
    let dd = 0, nd = 0; for (let d = 0; d < 3; d++) { const e = centro[g * 3 + d]! - centro[f * 3 + d]!; dd += e * e; nd += (s[g * 3 + d]! - s[f * 3 + d]!) * e; }
    passo[f * 3 + k] = Math.max(Math.sqrt(dd), 1e-4); concavo[f * 3 + k] = -nd / Math.max(dd, 1e-6);
  }
  return { n, vert, idx, centro, normal, area, viz, aresta, passo, concavo, arestasRamificadas: ramificadas };
}

/** Distância andando pela superfície (não em linha reta) a partir das faces de origem. Faces fora de `permitida` bloqueiam o caminho. */
export function distanciaPelaSuperficie(t: Topologia, origens: Iterable<number>, teto = Infinity, permitida?: (f: number) => boolean): Float32Array {
  const d = new Float32Array(t.n).fill(Infinity), hf: number[] = [], hd: number[] = [];
  const troca = (i: number, j: number) => { const f = hf[i]!, x = hd[i]!; hf[i] = hf[j]!; hd[i] = hd[j]!; hf[j] = f; hd[j] = x; };
  const por = (f: number, x: number) => { hf.push(f); hd.push(x); let i = hf.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hd[p]! <= hd[i]!) break; troca(i, p); i = p; } };
  for (const f of origens) if (d[f] !== 0) { d[f] = 0; por(f, 0); }
  while (hf.length) {
    const f = hf[0]!, x = hd[0]!, uf = hf.pop()!, ud = hd.pop()!;
    if (hf.length) { hf[0] = uf; hd[0] = ud; for (let i = 0; ;) { const e = 2 * i + 1, r = e + 1; let m = i; if (e < hf.length && hd[e]! < hd[m]!) m = e; if (r < hf.length && hd[r]! < hd[m]!) m = r; if (m === i) break; troca(i, m); i = m; } }
    if (x > d[f]!) continue;
    for (let k = 0; k < 3; k++) { const g = t.viz[f * 3 + k]!; if (g < 0 || (permitida && !permitida(g))) continue; const y = Math.fround(x + t.passo[f * 3 + k]!); if (y < d[g]! && y <= teto) { d[g] = y; por(g, y); } }
  }
  return d;
}

/** Pedaços ligados das faces escolhidas, do maior para o menor em área. */
export function pedacos(t: Topologia, dentro: (f: number) => boolean): Array<{ faces: number[]; areaMm2: number }> {
  const visto = new Uint8Array(t.n), r: Array<{ faces: number[]; areaMm2: number }> = [];
  for (let s = 0; s < t.n; s++) {
    if (visto[s] || !dentro(s)) continue; const faces = [s]; visto[s] = 1; let areaMm2 = 0;
    for (let i = 0; i < faces.length; i++) { const f = faces[i]!; areaMm2 += t.area[f]!; for (let k = 0; k < 3; k++) { const g = t.viz[f * 3 + k]!; if (g >= 0 && !visto[g] && dentro(g)) { visto[g] = 1; faces.push(g); } } }
    r.push({ faces, areaMm2 });
  }
  return r.sort((a, b) => b.areaMm2 - a.areaMm2);
}
