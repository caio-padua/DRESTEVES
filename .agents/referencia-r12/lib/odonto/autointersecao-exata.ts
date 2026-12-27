// Autointerseção de malha indexada, com sinais exatos (filtro em ponto flutuante e, na dúvida, conta inteira em BigInt).
// Regra: duas faces só podem se encontrar no vértice ou na aresta que compartilham. Qualquer outro contato, até um toque, é cruzamento.
// Puro e determinístico. Só mede: não conserta nem escolhe medida. Vértices iguais precisam ter o MESMO índice.
export type Camada = "externa" | "interna" | "borda";
export interface Cruzamento { faceA: number; faceB: number; camadas: [Camada, Camada] | null; segmentoMm: number; ponto: [number, number, number] }
export interface ResultadoCruzamentos { total: number; internoExterno: number; degeneradas: number; exemplos: Cruzamento[]; faces: Set<number> }
type P3 = readonly [number, number, number];

const dv = new DataView(new ArrayBuffer(8));
/** Número de ponto flutuante como inteiro × 2^e, sem arredondar. */
function partes(x: number): [bigint, number] {
  if (x === 0) return [0n, 0];
  dv.setFloat64(0, x); const b = dv.getBigUint64(0), ex = Number((b >> 52n) & 0x7ffn), fr = b & 0xfffffffffffffn;
  const m = ex === 0 ? fr : fr | 0x10000000000000n; return [b >> 63n ? -m : m, (ex === 0 ? 1 : ex) - 1075];
}
function inteiros(v: readonly number[]): bigint[] {
  const p = v.map(partes); let e = Infinity; for (const [m, x] of p) if (m !== 0n && x < e) e = x;
  return p.map(([m, x]) => (m === 0n ? 0n : m << BigInt(x - e)));
}
const sinal = (x: number | bigint): number => (x > 0 ? 1 : x < 0 ? -1 : 0);
/** Lado de d em relação ao plano a, b, c: -1, 0 ou 1, sempre exato. */
export function lado3(a: P3, b: P3, c: P3, d: P3): number {
  const adx = a[0] - d[0], ady = a[1] - d[1], adz = a[2] - d[2], bdx = b[0] - d[0], bdy = b[1] - d[1], bdz = b[2] - d[2], cdx = c[0] - d[0], cdy = c[1] - d[1], cdz = c[2] - d[2];
  const p1 = bdx * cdy, p2 = cdx * bdy, p3 = cdx * ady, p4 = adx * cdy, p5 = adx * bdy, p6 = bdx * ady;
  const det = adz * (p1 - p2) + bdz * (p3 - p4) + cdz * (p5 - p6);
  const perm = (Math.abs(p1) + Math.abs(p2)) * Math.abs(adz) + (Math.abs(p3) + Math.abs(p4)) * Math.abs(bdz) + (Math.abs(p5) + Math.abs(p6)) * Math.abs(cdz);
  if (Math.abs(det) > 8e-16 * perm) return sinal(det);
  const q = inteiros([...a, ...b, ...c, ...d]), s = (i: number, k: number): bigint => q[i * 3 + k]! - q[9 + k]!;
  return sinal(s(0, 2) * (s(1, 0) * s(2, 1) - s(2, 0) * s(1, 1)) + s(1, 2) * (s(2, 0) * s(0, 1) - s(0, 0) * s(2, 1)) + s(2, 2) * (s(0, 0) * s(1, 1) - s(1, 0) * s(0, 1)));
}
function lado2(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  const l = (ax - cx) * (by - cy), r = (ay - cy) * (bx - cx); if (Math.abs(l - r) > 4e-16 * (Math.abs(l) + Math.abs(r))) return sinal(l - r);
  const q = inteiros([ax, ay, bx, by, cx, cy]); return sinal((q[0]! - q[4]!) * (q[3]! - q[5]!) - (q[1]! - q[5]!) * (q[2]! - q[4]!));
}
/** Eixo a descartar para enxergar a face sem achatar; -1 se a face não tem área. */
function eixoDaFace(a: P3, b: P3, c: P3): number {
  let melhor = -1, m = -1;
  for (let k = 0; k < 3; k++) { const i = (k + 1) % 3, j = (k + 2) % 3; if (lado2(a[i]!, a[j]!, b[i]!, b[j]!, c[i]!, c[j]!) === 0) continue; const ar = Math.abs((b[i]! - a[i]!) * (c[j]! - a[j]!) - (b[j]! - a[j]!) * (c[i]! - a[i]!)); if (ar > m) { m = ar; melhor = k; } }
  return melhor;
}
function segmentosPlanos(p: P3, q: P3, a: P3, b: P3, i: number, j: number): boolean {
  const o = (x: P3, y: P3, z: P3) => lado2(x[i]!, x[j]!, y[i]!, y[j]!, z[i]!, z[j]!);
  const em = (x: P3, y: P3, z: P3) => Math.min(x[i]!, y[i]!) <= z[i]! && z[i]! <= Math.max(x[i]!, y[i]!) && Math.min(x[j]!, y[j]!) <= z[j]! && z[j]! <= Math.max(x[j]!, y[j]!);
  const s1 = o(p, q, a), s2 = o(p, q, b), s3 = o(a, b, p), s4 = o(a, b, q);
  return (s1 * s2 < 0 && s3 * s4 < 0) || (s1 === 0 && em(p, q, a)) || (s2 === 0 && em(p, q, b)) || (s3 === 0 && em(a, b, p)) || (s4 === 0 && em(a, b, q));
}
/** O segmento p-q toca o triângulo fechado? Devolve um ponto do contato (arredondado, só para o relatório) ou null. */
function segmentoFace(p: P3, q: P3, a: P3, b: P3, c: P3): P3 | null {
  const o1 = lado3(a, b, c, p), o2 = lado3(a, b, c, q); if (o1 * o2 > 0) return null;
  if (o1 === 0 && o2 === 0) {
    const k = eixoDaFace(a, b, c), i = (k + 1) % 3, j = (k + 2) % 3, o = (x: P3, y: P3, z: P3) => lado2(x[i]!, x[j]!, y[i]!, y[j]!, z[i]!, z[j]!);
    const s = [o(a, b, p), o(b, c, p), o(c, a, p)]; if (!(s.includes(1) && s.includes(-1))) return p;
    for (const [x, y] of [[a, b], [b, c], [c, a]] as const) if (segmentosPlanos(p, q, x, y, i, j)) return q;
    return null;
  }
  const s = [lado3(p, q, a, b), lado3(p, q, b, c), lado3(p, q, c, a)]; if (s.includes(1) && s.includes(-1)) return null;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
  const h = (x: P3) => n[0]! * (x[0] - a[0]) + n[1]! * (x[1] - a[1]) + n[2]! * (x[2] - a[2]), hp = h(p), hq = h(q), t = hp === hq ? 0.5 : Math.min(1, Math.max(0, hp / (hp - hq)));
  return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), p[2] + t * (q[2] - p[2])];
}

/** Árvore de caixas sobre as faces, usada aqui e na busca do ponto mais próximo (camada-externa.ts). */
export interface Arvore { ordem: Int32Array; nos: Array<{ c: Float64Array; ini: number; fim: number; e: number; d: number }>; caixas: Float64Array }
export function arvoreDeFaces(pos: ArrayLike<number>, idx: ArrayLike<number>): Arvore {
  const n = idx.length / 3, caixas = new Float64Array(n * 6), ordem = Int32Array.from({ length: n }, (_, i) => i), nos: Arvore["nos"] = [];
  for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) { const a = pos[idx[f * 3]! * 3 + k]!, b = pos[idx[f * 3 + 1]! * 3 + k]!, c = pos[idx[f * 3 + 2]! * 3 + k]!; caixas[f * 6 + k] = Math.min(a, b, c); caixas[f * 6 + 3 + k] = Math.max(a, b, c); }
  const criar = (ini: number, fim: number): number => {
    const c = Float64Array.of(Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity);
    for (let i = ini; i < fim; i++) for (let k = 0; k < 3; k++) { const o = ordem[i]! * 6; if (caixas[o + k]! < c[k]!) c[k] = caixas[o + k]!; if (caixas[o + 3 + k]! > c[3 + k]!) c[3 + k] = caixas[o + 3 + k]!; }
    const id = nos.push({ c, ini, fim, e: -1, d: -1 }) - 1; if (fim - ini <= 6) return id;
    const w = [c[3]! - c[0]!, c[4]! - c[1]!, c[5]! - c[2]!], k = w[0]! >= w[1]! && w[0]! >= w[2]! ? 0 : w[1]! >= w[2]! ? 1 : 2, meio = (ini + fim) >> 1;
    ordem.subarray(ini, fim).sort((a, b) => caixas[a * 6 + k]! + caixas[a * 6 + 3 + k]! - caixas[b * 6 + k]! - caixas[b * 6 + 3 + k]! || a - b);
    const e = criar(ini, meio), d = criar(meio, fim); nos[id]!.e = e; nos[id]!.d = d; return id;
  };
  if (n > 0) criar(0, n);
  return { ordem, nos, caixas };
}
export function cruzamentosDaMalha(pos: ArrayLike<number>, idx: ArrayLike<number>, camadaDaFace?: (face: number) => Camada, maxExemplos = 20): ResultadoCruzamentos {
  const n = idx.length / 3, r: ResultadoCruzamentos = { total: 0, internoExterno: 0, degeneradas: 0, exemplos: [], faces: new Set() };
  for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i]!)) throw new Error("Malha com coordenada não numérica.");
  const pt = (v: number): P3 => [pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!], arv = arvoreDeFaces(pos, idx), ruim = new Uint8Array(n);
  for (let f = 0; f < n; f++) if (eixoDaFace(pt(idx[f * 3]!), pt(idx[f * 3 + 1]!), pt(idx[f * 3 + 2]!)) < 0) { ruim[f] = 1; r.degeneradas++; r.faces.add(f); }
  const testar = (f: number, g: number): void => {
    const A = [idx[f * 3]!, idx[f * 3 + 1]!, idx[f * 3 + 2]!], B = [idx[g * 3]!, idx[g * 3 + 1]!, idx[g * 3 + 2]!], comuns = A.filter((v) => B.includes(v)), pts: P3[] = [];
    const face = (T: number[]) => [pt(T[0]!), pt(T[1]!), pt(T[2]!)] as const, tocar = (i: number, j: number, T: number[]) => { const c = segmentoFace(pt(i), pt(j), ...face(T)); if (c) pts.push(c); };
    if (comuns.length === 3) pts.push(pt(A[0]!)); // face repetida
    else if (comuns.length === 2) { // só há problema se uma face estiver dobrada em cima da outra
      const a = A.find((v) => !comuns.includes(v))!, b = B.find((v) => !comuns.includes(v))!, [p, q] = [pt(comuns[0]!), pt(comuns[1]!)];
      if (lado3(p, q, pt(a), pt(b)) === 0) { const k = eixoDaFace(p, q, pt(a)), i = (k + 1) % 3, j = (k + 2) % 3, s = (x: P3) => lado2(p[i]!, p[j]!, q[i]!, q[j]!, x[i]!, x[j]!); if (s(pt(a)) === s(pt(b))) pts.push(pt(a)); }
    } else if (comuns.length === 1) { const op = (T: number[]) => T.filter((v) => v !== comuns[0]) as [number, number]; tocar(...op(A), B); tocar(...op(B), A); if (pts.length === 1) pts.push(pt(comuns[0]!)); }
    else for (let k = 0; k < 3; k++) { tocar(A[k]!, A[(k + 1) % 3]!, B); tocar(B[k]!, B[(k + 1) % 3]!, A); }
    if (!pts.length) return;
    let seg = 0; for (const p of pts) for (const q of pts) seg = Math.max(seg, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    const camadas: [Camada, Camada] | null = camadaDaFace ? [camadaDaFace(f), camadaDaFace(g)] : null;
    r.total++; r.faces.add(f); r.faces.add(g); if (camadas && camadas.includes("interna") && camadas.includes("externa")) r.internoExterno++;
    if (r.exemplos.length < maxExemplos) r.exemplos.push({ faceA: f, faceB: g, camadas, segmentoMm: seg, ponto: [...pts[0]!] as [number, number, number] });
  };
  const C = arv.caixas, longe = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number) => a[i]! > b[j + 3]! || b[j]! > a[i + 3]! || a[i + 1]! > b[j + 4]! || b[j + 1]! > a[i + 4]! || a[i + 2]! > b[j + 5]! || b[j + 2]! > a[i + 5]!;
  for (let f = 0; f < n; f++) {
    if (ruim[f]) continue; const pilha = [0];
    while (pilha.length) { const no = arv.nos[pilha.pop()!]!; if (longe(C, f * 6, no.c, 0)) continue; if (no.e >= 0) { pilha.push(no.e, no.d); continue; } for (let i = no.ini; i < no.fim; i++) { const g = arv.ordem[i]!; if (g > f && !ruim[g] && !longe(C, f * 6, C, g * 6)) testar(f, g); } }
  }
  return r;
}
