# Para o Gemini · código atual completo (texto puro, sem ZIP)

Gemini, você pediu os arquivos alterados na última atualização. Estão todos abaixo, completos, como estão agora no GitHub `caio-padua/DRESTEVES` (commit `1c41ff5`, 156 testes passando).

## O que está em cada arquivo
1. `src/lib/scan-restorations.ts` · lentes (Resina 0,6 / Porcelana 0,4 / Ultrafina 0,2 mm), seleção da face vestibular, bisel de 0,8 mm, gengiva sem dentes.
2. `src/lib/tooth-contact.ts` · contato entre o dente e os vizinhos.
3. `src/components/odontogram/RealToothViewer.tsx` · painel 2 (dente isolado), com o cache por dente (`preparedTooth`, `WeakMap<JawScan, Map<number, Prepared>>`).
4. `src/lib/scan-crown.ts` · medidas e limites da coroa escaneada.
5. `src/components/odontogram/AtlasCrownFill.tsx` · **arquivo novo do preenchimento**: coroa do dente-modelo do mesmo número FDI, escalada (x, y, z) a 96% e colocada por dentro da casca.
6. `src/lib/scan-surface-finish.ts` · fecha buracos da coroa e suaviza a raiz (usado pelo cache).
7. Os 4 testes desses arquivos, para você manter compatível.

## O que o Caio quer de você
- Ajuste ponto a ponto do dente-modelo à superfície real, sem degrau quadrado.
- Cervical identificada (superfície heterogênea/ranhurada onde o dente afina) e pintada acastanhada; coroa e lente perolizadas.
- Corte mesial/distal olhando o vizinho esquerdo e direito; dente final tem só um vizinho.
- Lente (0,6 / 0,4 / 0,2 mm) nascendo do dente preenchido e cobrindo a cervical.

## Regras que o código precisa obedecer (senão não entra)
- TypeScript estrito: sem `as`, sem `any`, sem `console`; tipo de retorno em toda função exportada; chaves em todo `if`; condições explícitas (`x !== null`, não `x`).
- Imports nomeados (não `import * as`).
- Não mudar a cor da gengiva aprovada, os botões nem o visual da tela.
- Não apagar nem renomear funções exportadas que os testes usam; se mudar algo, devolva o teste atualizado.
- Devolva **arquivos completos**, não trechos.


---

## `src/lib/scan-restorations.ts`

```ts
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { GINGIVA } from "@/lib/scan-marking";
import { extractScanCrown } from "@/lib/scan-crown";
import type { JawScan } from "@/components/odontogram/real-tooth";
import type { SolidMesh } from "@/lib/tooth-reconstruction";

export type VeneerProfileId = "resina" | "porcelana" | "ultrafina";
export type VeneerProfile = { id: VeneerProfileId; label: string; thicknessMm: number; detail: string };
export type TissueView = "arcada" | "gengiva" | "dentes";
export type CrownMeasurement = { tooth: number; jaw: "upper" | "lower"; widthMm: number; heightMm: number; depthMm: number; ratioPercent: number };

/** Design profiles in millimetres; the dentist and prosthetist confirm the indication. */
export const veneerProfiles: ReadonlyArray<VeneerProfile> = [
  { id: "resina", label: "Resina", thicknessMm: 0.6, detail: "Mais volume · reparável" },
  { id: "porcelana", label: "Porcelana", thicknessMm: 0.4, detail: "Espessura intermediária" },
  { id: "ultrafina", label: "Ultrafina", thicknessMm: 0.2, detail: "Mínima espessura estudada" },
];

export function veneerProfile(id: VeneerProfileId): VeneerProfile {
  return veneerProfiles.find((profile) => profile.id === id) ?? veneerProfiles[1] ?? { id: "porcelana", label: "Porcelana", thicknessMm: 0.4, detail: "Espessura intermediária" };
}

const round = (value: number): number => Math.round(value * 10) / 10;

/**
 * Geometric aesthetic proposal for an 80% width/length ratio; probing still sets the surgical limit.
 * @param measure - Crown dimensions measured from the STL.
 * @returns Proposed marginal cut in millimetres, capped at 2 mm.
 */
export function aestheticCutMm(measure: CrownMeasurement): number {
  if (measure.tooth % 10 > 3 || measure.ratioPercent <= 85 || measure.heightMm <= 0) { return 0; }
  const targetHeight = measure.widthMm / 0.8;
  return Math.min(2, Math.max(0, Math.ceil((targetHeight - measure.heightMm) * 10) / 10));
}

/**
 * Measures the selected crown directly from its original STL vertices.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @returns Crown dimensions in millimetres, or null when absent.
 */
export function measureScanCrown(scan: JawScan, tooth: number): CrownMeasurement | null {
  const body = scan.bodies.get(tooth);
  const site = scan.seg.sites.find((entry) => entry.tooth === tooth);
  if (body === undefined || site === undefined) { return null; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, body.solid.frame);
  if (crown === null) { return null; }
  const positions = crown.geometry.getAttribute("position").array;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] ?? 0;
    const y = positions[i + 1] ?? 0;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  crown.geometry.dispose();
  const measuredWidth = maxX - minX;
  const widthMm = measuredWidth > 0 ? measuredWidth : site.width;
  const heightMm = crown.height;
  return {
    tooth,
    jaw: scan.jaw,
    widthMm: round(widthMm),
    heightMm: round(heightMm),
    depthMm: round(maxY - minY),
    ratioPercent: heightMm > 0 ? Math.round((widthMm / heightMm) * 100) : 0,
  };
}

type OrientedFace = { a: number; b: number; c: number };

// Keeps one edge-connected facial patch; point-only scan fragments cannot form a printable shell.
function largestFaceComponent(faces: Array<OrientedFace>): Array<OrientedFace> {
  const edgeFaces = new Map<string, Array<number>>();
  const adjacent: Array<Set<number>> = faces.map(() => new Set<number>());
  faces.forEach((face, index) => {
    const pairs = [[face.a, face.b], [face.b, face.c], [face.c, face.a]];
    for (const [a = 0, b = 0] of pairs) {
      const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
      const list = edgeFaces.get(key) ?? [];
      for (const other of list) { adjacent[index]?.add(other); adjacent[other]?.add(index); }
      list.push(index);
      edgeFaces.set(key, list);
    }
  });
  const visited = new Set<number>();
  let largest: Array<number> = [];
  for (let start = 0; start < faces.length; start += 1) {
    if (visited.has(start)) { continue; }
    const component: Array<number> = [];
    const stack = [start];
    visited.add(start);
    while (stack.length > 0) {
      const current = stack.pop();
      if (current === undefined) { continue; }
      component.push(current);
      for (const next of adjacent[current] ?? []) {
        if (!visited.has(next)) { visited.add(next); stack.push(next); }
      }
    }
    if (component.length > largest.length) { largest = component; }
  }
  return largest.flatMap((index) => {
    const face = faces[index];
    return face === undefined ? [] : [face];
  });
}

/** Facial faces: outward normal pointing to the buccal side of the tooth frame. */
const FACIAL_NORMAL_MIN = 0.15;
const NORMAL_SMOOTH_PASSES = 3;
/** Bevel width and edge thickness in millimetres: the veneer seals the cervical without a step. */
export const VENEER_TAPER_MM = 0.8;
export const VENEER_EDGE_MM = 0.05;

/**
 * Veneer thickness at a given distance from its margin (cervical or proximal edge).
 * @param thicknessMm - Body thickness of the chosen profile.
 * @param marginDistanceMm - Surface distance to the nearest open edge.
 * @returns Local thickness, smoothly rising from the edge value to the body value.
 */
export function veneerThicknessAt(thicknessMm: number, marginDistanceMm: number): number {
  const edge = Math.min(VENEER_EDGE_MM, thicknessMm);
  const t = Math.min(1, Math.max(0, marginDistanceMm / VENEER_TAPER_MM));
  const eased = t * t * (3 - 2 * t);
  return edge + (thicknessMm - edge) * eased;
}

function boundaryDistances(base: ReadonlyArray<number>, neighbours: ReadonlyArray<Set<number>>, edgeCount: ReadonlyMap<string, number>): Array<number> {
  const count = base.length / 3;
  const distance = Array.from({ length: count }, () => Number.POSITIVE_INFINITY);
  const queue: Array<number> = [];
  for (const [key, uses] of edgeCount) {
    if (uses !== 1) { continue; }
    for (const part of key.split(":")) {
      const index = Number(part);
      if (distance[index] !== 0) { distance[index] = 0; queue.push(index); }
    }
  }
  const length = (a: number, b: number): number => Math.hypot((base[a * 3] ?? 0) - (base[b * 3] ?? 0), (base[a * 3 + 1] ?? 0) - (base[b * 3 + 1] ?? 0), (base[a * 3 + 2] ?? 0) - (base[b * 3 + 2] ?? 0));
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    if (current === undefined) { continue; }
    for (const next of neighbours[current] ?? []) {
      const candidate = (distance[current] ?? 0) + length(current, next);
      if (candidate < (distance[next] ?? Number.POSITIVE_INFINITY)) { distance[next] = candidate; queue.push(next); }
    }
  }
  return distance.map((value) => (Number.isFinite(value) ? value : VENEER_TAPER_MM));
}

/**
 * Builds a closed veneer shell over the facial surface of the original crown.
 * Selects every facial-facing triangle (incisal edge to cervical, no fixed depth
 * cut), smooths normals and bevels the thickness to 0.05 mm at the margins.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @param thicknessMm - Outer offset in millimetres.
 * @returns Closed veneer mesh in the tooth frame, or null when unavailable.
 */
export function createVeneerMesh(scan: JawScan, tooth: number, thicknessMm: number): SolidMesh | null {
  if (!Number.isFinite(thicknessMm) || thicknessMm <= 0 || thicknessMm > 2) { return null; }
  const body = scan.bodies.get(tooth);
  if (body === undefined) { return null; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, body.solid.frame);
  if (crown === null) { return null; }
  const source = crown.geometry.getAttribute("position").array;
  let cx = 0; let cy = 0; let cz = 0;
  for (let i = 0; i < source.length; i += 3) { cx += source[i] ?? 0; cy += source[i + 1] ?? 0; cz += source[i + 2] ?? 0; }
  const vertexTotal = Math.max(1, source.length / 3);
  cx /= vertexTotal; cy /= vertexTotal; cz /= vertexTotal;
  const selected: Array<[number, number, number]> = [];
  for (let i = 0; i < source.length; i += 9) {
    const ax = source[i] ?? 0; const ay = source[i + 1] ?? 0; const az = source[i + 2] ?? 0;
    const ux = (source[i + 3] ?? 0) - ax; const uy = (source[i + 4] ?? 0) - ay; const uz = (source[i + 5] ?? 0) - az;
    const vx = (source[i + 6] ?? 0) - ax; const vy = (source[i + 7] ?? 0) - ay; const vz = (source[i + 8] ?? 0) - az;
    const nx = uy * vz - uz * vy; const ny = uz * vx - ux * vz; const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    const mx = ax + (ux + vx) / 3 - cx; const my = ay + (uy + vy) / 3 - cy; const mz = az + (uz + vz) / 3 - cz;
    const outward = nx * mx + ny * my + nz * mz < 0 ? -1 : 1;
    if (length > 1e-12 && (outward * ny) / length > FACIAL_NORMAL_MIN) { selected.push([i / 3, i / 3 + 1, i / 3 + 2]); }
  }
  crown.geometry.dispose();
  if (selected.length === 0) { return null; }

  let base: Array<number> = [];
  let normalSums: Array<[number, number, number]> = [];
  const lookup = new Map<string, number>();
  const faceKeys = new Set<string>();
  let faces: Array<OrientedFace> = [];
  const indexOf = (sourceIndex: number): number => {
    const offset = sourceIndex * 3;
    const x = source[offset] ?? 0;
    const y = source[offset + 1] ?? 0;
    const z = source[offset + 2] ?? 0;
    const key = `${x.toFixed(5)}:${y.toFixed(5)}:${z.toFixed(5)}`;
    const existing = lookup.get(key);
    if (existing !== undefined) { return existing; }
    const index = base.length / 3;
    base.push(x, y, z);
    normalSums.push([0, 0, 0]);
    lookup.set(key, index);
    return index;
  };

  for (const [sa, sb, sc] of selected) {
    const a = indexOf(sa);
    const b = indexOf(sb);
    const c = indexOf(sc);
    const faceKey = [a, b, c].toSorted((left, right) => left - right).join(":");
    if (faceKeys.has(faceKey)) { continue; }
    faceKeys.add(faceKey);
    const av = new Vector3(base[a * 3] ?? 0, base[a * 3 + 1] ?? 0, base[a * 3 + 2] ?? 0);
    const bv = new Vector3(base[b * 3] ?? 0, base[b * 3 + 1] ?? 0, base[b * 3 + 2] ?? 0);
    const cv = new Vector3(base[c * 3] ?? 0, base[c * 3 + 1] ?? 0, base[c * 3 + 2] ?? 0);
    const normal = new Vector3().subVectors(bv, av).cross(new Vector3().subVectors(cv, av));
    if (normal.lengthSq() < 1e-12) { continue; }
    normal.normalize();
    const oriented = normal.y < 0 ? { a, b: c, c: b } : { a, b, c };
    if (normal.y < 0) { normal.negate(); }
    for (const index of [oriented.a, oriented.b, oriented.c]) {
      const sum = normalSums[index];
      if (sum === undefined) { continue; }
      sum[0] += normal.x;
      sum[1] += normal.y;
      sum[2] += normal.z;
    }
    faces.push(oriented);
  }
  if (faces.length === 0) { return null; }
  const surface = largestFaceComponent(faces);
  const compactBase: Array<number> = [];
  const compactNormals: Array<[number, number, number]> = [];
  const remap = new Map<number, number>();
  const compactIndex = (old: number): number => {
    const existing = remap.get(old);
    if (existing !== undefined) { return existing; }
    const next = compactBase.length / 3;
    compactBase.push(base[old * 3] ?? 0, base[old * 3 + 1] ?? 0, base[old * 3 + 2] ?? 0);
    compactNormals.push(normalSums[old] ?? [0, 1, 0]);
    remap.set(old, next);
    return next;
  };
  faces = surface.map((face) => ({ a: compactIndex(face.a), b: compactIndex(face.b), c: compactIndex(face.c) }));
  base = compactBase;
  normalSums = compactNormals;

  const count = base.length / 3;
  const neighbours: Array<Set<number>> = Array.from({ length: count }, () => new Set<number>());
  const edgeCount = new Map<string, number>();
  for (const face of faces) {
    for (const [a, b] of [[face.a, face.b], [face.b, face.c], [face.c, face.a]] as const) {
      neighbours[a]?.add(b); neighbours[b]?.add(a);
      const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
      edgeCount.set(key, (edgeCount.get(key) ?? 0) + 1);
    }
  }
  let smooth: Array<[number, number, number]> = normalSums.map((sum) => {
    const length = Math.hypot(sum[0], sum[1], sum[2]);
    return length < 1e-12 ? [0, 1, 0] : [sum[0] / length, sum[1] / length, sum[2] / length];
  });
  const smoothPass = (current: ReadonlyArray<[number, number, number]>): Array<[number, number, number]> => current.map((normal, i) => {
      const total: [number, number, number] = [normal[0], normal[1], normal[2]];
      for (const next of neighbours[i] ?? []) {
        const other = current[next];
        if (other !== undefined) { total[0] += other[0]; total[1] += other[1]; total[2] += other[2]; }
      }
      const length = Math.hypot(total[0], total[1], total[2]);
      return length < 1e-12 ? normal : [total[0] / length, total[1] / length, total[2] / length];
    });
  for (let pass = 0; pass < NORMAL_SMOOTH_PASSES; pass += 1) { smooth = smoothPass(smooth); }
  const margin = boundaryDistances(base, neighbours, edgeCount);
  const positions = new Float32Array(count * 6);
  positions.set(base, 0);
  for (let i = 0; i < count; i++) {
    const normal = smooth[i] ?? [0, 1, 0];
    const sign = normal[1] < 0 ? -1 : 1;
    const local = veneerThicknessAt(thicknessMm, margin[i] ?? 0);
    positions[(i + count) * 3] = (base[i * 3] ?? 0) + sign * normal[0] * local;
    positions[(i + count) * 3 + 1] = (base[i * 3 + 1] ?? 0) + sign * normal[1] * local;
    positions[(i + count) * 3 + 2] = (base[i * 3 + 2] ?? 0) + sign * normal[2] * local;
  }

  const indices: Array<number> = [];
  const edges = new Map<string, { a: number; b: number; uses: number }>();
  const edge = (a: number, b: number): void => {
    const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
    const existing = edges.get(key);
    if (existing === undefined) { edges.set(key, { a, b, uses: 1 }); } else { existing.uses += 1; }
  };
  for (const face of faces) {
    indices.push(face.c, face.b, face.a, face.a + count, face.b + count, face.c + count);
    edge(face.a, face.b);
    edge(face.b, face.c);
    edge(face.c, face.a);
  }
  for (const entry of edges.values()) {
    if (entry.uses !== 1) { continue; }
    indices.push(entry.a, entry.b, entry.b + count, entry.a, entry.b + count, entry.a + count);
  }
  return { positions, index: Uint32Array.from(indices) };
}

export function meshGeometry(mesh: SolidMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(mesh.positions, 3));
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Original gingiva triangles, without crowns or generated tissue.
 * @param scan - Segmented patient jaw.
 * @returns Original gingiva vertices in scan millimetres.
 */
export function extractGingivaPositions(scan: JawScan): Float32Array {
  const source = scan.geometry.getAttribute("position").array;
  const output: Array<number> = [];
  for (let face = 0; face < scan.seg.labels.length; face += 1) {
    if (scan.seg.labels[face] !== GINGIVA) { continue; }
    for (let offset = 0; offset < 9; offset += 1) { output.push(source[face * 9 + offset] ?? 0); }
  }
  return Float32Array.from(output);
}

/**
 * Binary STL in millimetres, accepted by CAD and print-preparation software.
 * @param positions - Vertex coordinates in millimetres.
 * @param index - Triangle vertex indices.
 * @returns Binary STL payload.
 */
export function binaryStl(positions: ArrayLike<number>, index: ArrayLike<number>): Uint8Array<ArrayBuffer> {
  const triangles = Math.floor(index.length / 3);
  const bytes = new Uint8Array(84 + triangles * 50);
  bytes.set(new TextEncoder().encode("PaxMed Odonto · planejamento em mm"), 0);
  new DataView(bytes.buffer).setUint32(80, triangles, true);
  const view = new DataView(bytes.buffer);
  for (let triangle = 0; triangle < triangles; triangle += 1) {
    const a = (index[triangle * 3] ?? 0) * 3;
    const b = (index[triangle * 3 + 1] ?? 0) * 3;
    const c = (index[triangle * 3 + 2] ?? 0) * 3;
    const av = new Vector3(positions[a] ?? 0, positions[a + 1] ?? 0, positions[a + 2] ?? 0);
    const bv = new Vector3(positions[b] ?? 0, positions[b + 1] ?? 0, positions[b + 2] ?? 0);
    const cv = new Vector3(positions[c] ?? 0, positions[c + 1] ?? 0, positions[c + 2] ?? 0);
    const normal = new Vector3().subVectors(bv, av).cross(new Vector3().subVectors(cv, av)).normalize();
    const offset = 84 + triangle * 50;
    const values = [normal.x, normal.y, normal.z, av.x, av.y, av.z, bv.x, bv.y, bv.z, cv.x, cv.y, cv.z];
    values.forEach((value, i) => { view.setFloat32(offset + i * 4, value, true); });
  }
  return bytes;
}

export function downloadStl(fileName: string, positions: ArrayLike<number>, index: ArrayLike<number>): void {
  if (index.length < 3) { return; }
  const blob = new Blob([binaryStl(positions, index)], { type: "model/stl" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadVeneer(scan: JawScan, tooth: number, profile: VeneerProfileId): void {
  const mesh = createVeneerMesh(scan, tooth, veneerProfile(profile).thicknessMm);
  if (mesh === null) { return; }
  downloadStl(`lente-${String(tooth)}-${profile}.stl`, mesh.positions, mesh.index);
}

export function downloadGingiva(scan: JawScan): void {
  const positions = extractGingivaPositions(scan);
  const index = Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  downloadStl(`gengiva-${scan.jaw === "upper" ? "superior" : "inferior"}.stl`, positions, index);
}

/**
 * Marginal gingiva hidden by the clinician's per-tooth cut, measured along the scan axis.
 * @param scan - Segmented patient jaw and original geometry.
 * @param cuts - Proposed cut per FDI tooth in millimetres.
 * @returns Original triangle indices hidden by the plan.
 */
export function gingivaCutFaces(scan: Pick<JawScan, "jaw" | "geometry" | "seg">, cuts: Readonly<Record<number, number>>): Set<number> {
  const removed = new Set<number>();
  const centroids = scan.geometry.getAttribute("position").array;
  for (let face = 0; face < scan.seg.labels.length; face += 1) {
    if (scan.seg.labels[face] !== GINGIVA) { continue; }
    const x = ((centroids[face * 9] ?? 0) + (centroids[face * 9 + 3] ?? 0) + (centroids[face * 9 + 6] ?? 0)) / 3;
    const y = ((centroids[face * 9 + 1] ?? 0) + (centroids[face * 9 + 4] ?? 0) + (centroids[face * 9 + 7] ?? 0)) / 3;
    const z = ((centroids[face * 9 + 2] ?? 0) + (centroids[face * 9 + 5] ?? 0) + (centroids[face * 9 + 8] ?? 0)) / 3;
    let nearest: { distance: number; tooth: number; siteZ: number } | null = null;
    for (const site of scan.seg.sites) {
      const distance = Math.hypot(x - site.position[0], y - site.position[1]);
      if (nearest === null || distance < nearest.distance) { nearest = { distance, tooth: site.tooth, siteZ: site.position[2] }; }
    }
    if (nearest === null) { continue; }
    const cut = cuts[nearest.tooth] ?? 0;
    const intoGingiva = scan.jaw === "upper" ? z - nearest.siteZ : nearest.siteZ - z;
    if (cut > 0 && intoGingiva >= -0.05 && intoGingiva <= cut) { removed.add(face); }
  }
  return removed;
}

```

---

## `src/lib/tooth-contact.ts`

```ts
export type ContactPoint = { x: number; z: number };

const BIN = 0.25;
const MIN_DEPTH = 0.6;
const MAX_DISTANCE = 3.2;

function percentile(values: Array<number>, fraction: number): number {
  if (values.length === 0) { return Number.NaN; }
  const ordered = values.toSorted((a, b) => a - b);
  return ordered[Math.min(ordered.length - 1, Math.floor(ordered.length * fraction))] ?? Number.NaN;
}

/**
 * Finds a deep incisal contact around the calculated centre of an anterior crown.
 * Posterior occlusal grooves are deliberately excluded.
 * @param points - Crown centroids in the tooth frame, with z towards the biting edge.
 * @param tooth - FDI tooth number.
 * @returns Local x of the contact, or null when the evidence is insufficient.
 */
export function anteriorContactCut(points: ReadonlyArray<ContactPoint>, tooth: number): number | null {
  const position = tooth % 10;
  if (position < 1 || position > 3 || points.length < 40) { return null; }
  const xs = points.map((point) => point.x);
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  if (max - min < 4) { return null; }
  const count = Math.ceil((max - min) / BIN) + 1;
  type ProfileBucket = { x: number; values: Array<number> };
  const buckets = Array.from({ length: count }, (): ProfileBucket => ({ x: 0, values: [] }));
  buckets.forEach((bucket, index) => { bucket.x = min + index * BIN; });
  for (const point of points) {
    const index = Math.max(0, Math.min(count - 1, Math.round((point.x - min) / BIN)));
    buckets[index]?.values.push(point.z);
  }
  const profile = buckets.map((bucket) => percentile(bucket.values, 0.9));
  for (let index = 0; index < profile.length; index += 1) {
    if (Number.isFinite(profile[index])) { continue; }
    const previous = profile[index - 1];
    const next = profile[index + 1];
    let replacement = Number.NaN;
    if (Number.isFinite(previous)) { replacement = previous ?? Number.NaN; }
    else if (Number.isFinite(next)) { replacement = next ?? Number.NaN; }
    profile[index] = replacement;
  }
  let best: { x: number; depth: number } | null = null;
  for (let index = 0; index < count; index += 1) {
    const bucket = buckets[index];
    const value = profile[index];
    if (bucket === undefined || value === undefined || !Number.isFinite(value)) { continue; }
    const x = bucket.x;
    if (Math.abs(x) > MAX_DISTANCE || x < min + 1 || x > max - 1) { continue; }
    const left = profile.slice(Math.max(0, index - 5), index).filter((candidate) => Number.isFinite(candidate));
    const right = profile.slice(index + 1, Math.min(count, index + 6)).filter((candidate) => Number.isFinite(candidate));
    if (left.length === 0 || right.length === 0) { continue; }
    const depth = Math.min(Math.max(...left), Math.max(...right)) - value;
    if (depth >= MIN_DEPTH && (best === null || depth > best.depth)) { best = { x, depth }; }
  }
  if (best === null) { return null; }
  const kept = points.filter((point) => keepAnteriorSide(point.x, best.x, tooth));
  if (kept.length < points.length * 0.42 || kept.length > points.length * 0.96) { return null; }
  const keptXs = kept.map((point) => point.x);
  if (Math.max(...keptXs) - Math.min(...keptXs) < 3) { return null; }
  return best.x;
}

/** The right quadrants keep the surface before the contact; the left quadrants keep the other side.
 * @param x Local mesiodistal coordinate.
 * @param cut Contact boundary coordinate.
 * @param tooth FDI tooth number.
 * @returns Whether the point belongs to the selected tooth side.
 */
export function keepAnteriorSide(x: number, cut: number, tooth: number): boolean {
  const quadrant = Math.floor(tooth / 10);
  return quadrant === 1 || quadrant === 4 ? x <= cut : x >= cut;
}

```

---

## `src/components/odontogram/RealToothViewer.tsx`

```tsx
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils } from "three";
import type { Group } from "three";
import { implantCrownOpacity, implantSide } from "@/lib/implant-placement";
import { AtlasRoot } from "./AtlasRoot";
import { AtlasCrownFill } from "./AtlasCrownFill";
import { Implant3D } from "./Implant3D";
import type { PlacedImplant } from "@/lib/implants";
import { extractScanCrown } from "@/lib/scan-crown";
import type { ScanCrown } from "@/lib/scan-crown";
import type { ToothFrame } from "@/lib/tooth-reconstruction";
import { finishScanSurface } from "@/lib/scan-surface-finish";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { nearestToothView, PEARL, TOOTH_VIEWS } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";
import { createVeneerMesh, meshGeometry, veneerProfile } from "@/lib/scan-restorations";
import type { VeneerProfileId } from "@/lib/scan-restorations";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; zoom: number; layers: boolean; crownOpen: boolean; reducedMotion: boolean; token?: string | null; implant?: PlacedImplant | undefined; veneer?: VeneerProfileId | undefined };
type Capture = { run: () => Array<string> };

const FIT = 4.6;

type Prepared = { crown: ScanCrown; finish: ReturnType<typeof finishScanSurface> };
/** Per-scan cache: a tooth is extracted and finished once, so later clicks show it at once. */
const preparedCache = new WeakMap<JawScan, Map<number, Prepared | null>>();

function preparedTooth(scan: JawScan, tooth: number, frame: ToothFrame): Prepared | null {
  let teeth = preparedCache.get(scan);
  if (teeth === undefined) { teeth = new Map(); preparedCache.set(scan, teeth); }
  const cached = teeth.get(tooth);
  if (cached !== undefined) { return cached; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, frame);
  const result = crown === null ? null : { crown, finish: finishScanSurface(crown.geometry) };
  teeth.set(tooth, result);
  return result;
}

function Spin({ scan, tooth, yaw, pitch, implant, canal, crownOpen, capture, veneer: veneerId }: Props & { canal: boolean; capture: { current: Capture | null } }): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera } = useThree();
  const body = scan.bodies.get(tooth);
  const prepared = useMemo(() => body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame), [body, scan, tooth]);
  const crown = prepared?.crown ?? null;
  const finish = prepared?.finish ?? null;
  const bounds = useMemo(() => {
    if (crown === null) { return null; }
    crown.geometry.computeBoundingBox();
    return crown.geometry.boundingBox;
  }, [crown]);
  const veneer = useMemo(() => {
    if (veneerId === undefined) { return null; }
    const mesh = createVeneerMesh(scan, tooth, veneerProfile(veneerId).thicknessMm);
    return mesh === null ? null : meshGeometry(mesh);
  }, [scan, tooth, veneerId]);
  useEffect(() => () => { veneer?.dispose(); }, [veneer]);
  useEffect(() => {
    capture.current = {
      run: () => {
        const g = group.current;
        if (g === null) { return []; }
        const saved = [g.rotation.x, g.rotation.y];
        const shots = TOOTH_VIEWS.map((v) => { g.rotation.set(MathUtils.degToRad(v.pitch), MathUtils.degToRad(v.yaw), 0); gl.render(scene, camera); return gl.domElement.toDataURL("image/png"); });
        g.rotation.set(saved[0] ?? 0, saved[1] ?? 0, 0);
        return shots;
      },
    };
    return () => { capture.current = null; };
  }, [gl, scene, camera, capture]);
  if (body === undefined || crown === null || finish === null) { return null; }
  const { rootLength, cervicalRadius } = body.solid;
  const shownRoot = rootLength * 1.6;
  const scale = FIT / (crown.height + shownRoot);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
    <group scale={scale} rotation={[0, Math.PI, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-crown.axis[0], -crown.axis[1], (shownRoot - crown.height) / 2]}>
          <mesh geometry={finish.geometry} renderOrder={2}>
            <meshPhysicalMaterial color={PEARL} roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.18} sheen={0.3} side={DoubleSide} transparent={canal || crownOpen} opacity={canal ? 0.42 : implantCrownOpacity(crownOpen)} depthWrite={!canal && !crownOpen} />
          </mesh>
          {bounds === null || crownOpen ? null : <Suspense fallback={null}><AtlasCrownFill tooth={tooth} bounds={bounds} canal={canal} /></Suspense>}
          {veneer === null ? null : <mesh geometry={veneer}><meshPhysicalMaterial color={PEARL} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh>}
          {implant === undefined
            ? <Suspense fallback={null}><AtlasRoot tooth={tooth} neckRadius={cervicalRadius} axis={crown.axis} canal={canal} /></Suspense>
            : <group position={[crown.axis[0], crown.axis[1], 0]} rotation={[Math.PI / 2, 0, 0]}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} /></group>}
        </group>
      </group>
    </group>
  </group>;
}

export default function RealToothViewer(props: Props): ReactNode {
  const capture = useRef<Capture | null>(null);
  const render = useServerFn(renderToothView);
  const [views, setViews] = useState<Map<string, Array<string | null>>>(new Map());
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const [canal, setCanal] = useState(false);
  const total = TOOTH_VIEWS.length;
  const key = `${String(props.tooth)}:${String(canal)}`;
  const set = views.get(key);
  const ready = set !== undefined && set.some((v) => v !== null);
  const current = set === undefined ? null : (set[nearestToothView(props.yaw, props.pitch)] ?? null);
  const token = props.token ?? null;
  const generate = async (): Promise<void> => {
    if (token === null || capture.current === null) { return; }
    const shots = capture.current.run();
    setError(null);
    setBusy(0);
    let done = 0;
    const results = await Promise.all(shots.map(async (image, i) => {
      try {
        const view = TOOTH_VIEWS[i];
        const r = await render({ data: { token, tooth: props.tooth, yaw: view?.yaw ?? 0, pitch: view?.pitch ?? 0, canal, image } });
        return r.image;
      } catch {
        return null;
      } finally {
        done += 1;
        setBusy(done);
      }
    }));
    setViews((prev) => new Map(prev).set(key, results));
    if (results.some((r) => r === null)) { setError(`${String(results.filter((r) => r === null).length)} de ${String(total)} vistas falharam. Renderize de novo.`); }
    setBusy(null);
    setShow3d(false);
  };
  return <div className="relative h-full w-full">
    <Canvas camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}><ZoomCamera zoom={props.zoom} /><StudioLights /><Spin {...props} canal={canal} capture={capture} /><Finish /></Canvas>
    {ready && !show3d && current !== null ? <img src={current} alt={`Dente ${props.tooth} renderizado`} className="pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ transform: `scale(${String(props.zoom)})` }} /> : null}
    {token === null ? null : <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
      <button type="button" className={canal ? "pax-well" : "pax-key"} aria-pressed={canal} disabled={busy !== null} onClick={() => { setCanal(!canal); }}>Canal</button>
      {busy === null ? <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" onClick={() => { void generate(); }}>{ready ? "Renderizar de novo" : `Renderizar ${String(total)} vistas`}</button> : <span className="pax-key" role="status">Renderizando {busy}/{total}…</span>}
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver renderizado" : "Ver 3D"}</button> : null}
    </div>}
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-2 text-center text-xs">{error}</p>}
  </div>;
}

```

---

## `src/lib/scan-crown.ts`

```ts
import { BufferAttribute, BufferGeometry } from "three";
import { toLocal } from "@/lib/tooth-reconstruction";
import type { ToothFrame } from "@/lib/tooth-reconstruction";

/** Exact crown surface copied from the original STL, expressed in the tooth's local frame. */
export type ScanCrown = {
  geometry: BufferGeometry;
  height: number;
  axis: [number, number];
};

function middle(values: Array<number>): number {
  const low = values[Math.floor(values.length * 0.05)] ?? 0;
  const high = values[Math.floor(values.length * 0.95)] ?? low;
  return (low + high) / 2;
}

/**
 * @param positions - Non-indexed STL positions, nine numbers per triangle.
 * @param faceTooth - FDI number assigned to each source triangle.
 * @param tooth - Requested FDI tooth.
 * @returns Original tooth triangles in arch coordinates, without transforms or generated vertices.
 */
export function extractArchCrownPositions(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number): Float32Array | null {
  const source: Array<number> = [];
  for (let face = 0; face < faceTooth.length; face += 1) {
    if (faceTooth[face] !== tooth) { continue; }
    for (let offset = 0; offset < 9; offset += 1) { source.push(positions[face * 9 + offset] ?? 0); }
  }
  return source.length < 9 ? null : Float32Array.from(source);
}

/**
 * Extracts only the triangles assigned to one FDI tooth. No envelope, smoothing, filling or
 * procedural vertices are applied: every output coordinate comes from the patient's STL.
 * @param positions - Non-indexed STL positions, nine numbers per triangle.
 * @param faceTooth - FDI number assigned to each source triangle.
 * @param tooth - Requested FDI tooth.
 * @param frame - Cervical frame used only to rotate and centre the original coordinates.
 * @returns The unchanged scan surface in local coordinates, or null when the tooth is absent.
 */
export function extractScanCrown(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number, frame: ToothFrame): ScanCrown | null {
  const source = extractArchCrownPositions(positions, faceTooth, tooth);
  if (source === null) { return null; }

  const local = toLocal(source, frame);
  const heights: Array<number> = [];
  for (let index = 2; index < local.length; index += 3) { heights.push(local[index] ?? 0); }
  heights.sort((a, b) => a - b);
  const base = heights[Math.floor(heights.length * 0.02)] ?? 0;
  let height = Number.NEGATIVE_INFINITY;
  const neckX: Array<number> = [];
  const neckY: Array<number> = [];
  for (let index = 2; index < local.length; index += 3) {
    const z = (local[index] ?? 0) - base;
    local[index] = z;
    height = Math.max(height, z);
  }
  for (let index = 0; index < local.length; index += 3) {
    if ((local[index + 2] ?? 0) > height * 0.18) { continue; }
    neckX.push(local[index] ?? 0);
    neckY.push(local[index + 1] ?? 0);
  }
  neckX.sort((a, b) => a - b);
  neckY.sort((a, b) => a - b);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(local, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, height, axis: [middle(neckX), middle(neckY)] };
}

```

---

## `src/components/odontogram/AtlasCrownFill.tsx`

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Color, MeshPhysicalMaterial, Vector3 } from "three";
import { PEARL } from "@/lib/tooth-render";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh } from "./anatomy-materials";

type Props = { tooth: number; bounds: Box3; canal: boolean };

/** Fill sits just inside the scanned surface so the patient's crown stays on the outside. */
const INSET = 0.96;

/**
 * Closed atlas crown of the same FDI tooth, scaled to the scanned crown's width, depth and height,
 * so areas the scanner did not reach show solid tooth instead of an open shell.
 * Tooth frame: z up, cervical at z = 0.
 * @param props - FDI number, scanned crown bounds in the tooth frame and canal view flag.
 * @param props.tooth - FDI tooth number.
 * @param props.bounds - Scanned crown bounds in the tooth frame.
 * @param props.canal - Whether the canal view is on.
 * @returns The fitted atlas crown volume.
 */
export function AtlasCrownFill({ tooth, bounds, canal }: Props): ReactNode {
  const gltf = useGLTF(toothModelUrl(tooth) ?? "");
  const fitted = useMemo(() => {
    const object = gltf.scene.clone(true);
    object.applyMatrix4(toothPose(tooth));
    object.updateMatrixWorld(true);
    const box = new Box3();
    const point = new Vector3();
    const material = new MeshPhysicalMaterial({ color: new Color(PEARL), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.18, transparent: canal, opacity: canal ? 0.3 : 1, depthWrite: !canal });
    object.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!name.startsWith("enamel")) { node.visible = false; return; }
      node.material = material;
      const pos = node.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i += 1) { box.expandByPoint(point.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld)); }
    });
    if (box.isEmpty()) { return null; }
    const atlas = box.getSize(new Vector3());
    const scan = bounds.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const scale: [number, number, number] = [
      (scan.x * INSET) / Math.max(atlas.x, 1e-6),
      (scan.z * INSET) / Math.max(atlas.y, 1e-6),
      (scan.y * INSET) / Math.max(atlas.z, 1e-6),
    ];
    const offset: [number, number, number] = [-centre.x, -box.min.y, -centre.z];
    return { object, material, scale, offset };
  }, [gltf, tooth, bounds, canal]);
  useEffect(() => () => { fitted?.material.dispose(); }, [fitted]);
  if (fitted === null) { return null; }
  const cx = (bounds.min.x + bounds.max.x) / 2;
  const cy = (bounds.min.y + bounds.max.y) / 2;
  // Atlas tem coroa em +Y; o referencial do dente tem coroa em +Z.
  return <group position={[cx, cy, Math.max(0, bounds.min.z) + scanLift(bounds)]} rotation={[Math.PI / 2, 0, 0]}>
    <group scale={fitted.scale}><group position={fitted.offset}><primitive object={fitted.object} /></group></group>
  </group>;
}

/**
 * @param bounds - Scanned crown bounds in the tooth frame.
 * @returns Lift that centres the inset fill vertically inside the scanned crown.
 */
function scanLift(bounds: Box3): number {
  return (bounds.max.z - bounds.min.z) * (1 - INSET) * 0.5;
}

```

---

## `src/lib/scan-surface-finish.ts`

```ts
import { BufferAttribute, BufferGeometry, Vector2, Vector3 } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Earcut } from "three/src/extras/Earcut.js";
import type { InterleavedBufferAttribute } from "three";

type PositionAttribute = BufferAttribute | InterleavedBufferAttribute;

export type ScanSurfaceFinish = {
  geometry: BufferGeometry;
  sourceTriangles: number;
  removedTriangles: number;
  patchedTriangles: number;
};

type Edge = { a: number; b: number; count: number };

function edgeKey(a: number, b: number): string {
  return a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
}

function faceKey(a: number, b: number, c: number): string {
  return [a, b, c].toSorted((x, y) => x - y).join(":");
}

function addBoundary(adjacency: Map<number, Array<number>>, a: number, b: number): void {
  const from = adjacency.get(a);
  if (from === undefined) { adjacency.set(a, [b]); } else { from.push(b); }
  const to = adjacency.get(b);
  if (to === undefined) { adjacency.set(b, [a]); } else { to.push(a); }
}

function removeBoundary(adjacency: Map<number, Array<number>>, a: number, b: number): void {
  for (const [from, to] of [[a, b], [b, a]] as const) {
    const remaining = (adjacency.get(from) ?? []).filter((value) => value !== to);
    if (remaining.length === 0) { adjacency.delete(from); } else { adjacency.set(from, remaining); }
  }
}

function loopNormal(loop: ReadonlyArray<number>, position: PositionAttribute): Vector3 {
  const normal = new Vector3();
  for (let index = 0; index < loop.length; index += 1) {
    const current = loop[index] ?? 0;
    const next = loop[(index + 1) % loop.length] ?? 0;
    const ax = position.getX(current);
    const ay = position.getY(current);
    const az = position.getZ(current);
    const bx = position.getX(next);
    const by = position.getY(next);
    const bz = position.getZ(next);
    normal.x += (ay - by) * (az + bz);
    normal.y += (az - bz) * (ax + bx);
    normal.z += (ax - bx) * (ay + by);
  }
  return normal;
}

function projectLoop(loop: ReadonlyArray<number>, position: PositionAttribute): Array<Vector2> {
  const normal = loopNormal(loop, position);
  const x = Math.abs(normal.x);
  const y = Math.abs(normal.y);
  const z = Math.abs(normal.z);
  return loop.map((index) => {
    if (z >= x && z >= y) { return new Vector2(position.getX(index), position.getY(index)); }
    if (y >= x) { return new Vector2(position.getX(index), position.getZ(index)); }
    return new Vector2(position.getY(index), position.getZ(index));
  });
}

function nearlyPlanar(loop: ReadonlyArray<number>, position: PositionAttribute): boolean {
  const normal = loopNormal(loop, position);
  if (normal.lengthSq() < 1e-12) { return false; }
  normal.normalize();
  const center = new Vector3();
  for (const index of loop) { center.add(new Vector3(position.getX(index), position.getY(index), position.getZ(index))); }
  center.divideScalar(loop.length);
  for (const index of loop) {
    const point = new Vector3(position.getX(index), position.getY(index), position.getZ(index));
    if (Math.abs(point.sub(center).dot(normal)) > 0.2) { return false; }
  }
  return true;
}

/** Removes only tiny disconnected scan specks when one substantial surface dominates.
 * @param geometry Welded crown geometry.
 * @returns Number of removed speck triangles.
 */
function removeTinyFragments(geometry: BufferGeometry): number {
  const index = geometry.getIndex();
  if (index === null) { return 0; }
  const triangles = index.count / 3;
  if (triangles < 100) { return 0; }
  const parents = Array.from({ length: geometry.getAttribute("position").count }, (_, vertex) => vertex);
  const root = (vertex: number): number => {
    let current = vertex;
    while ((parents[current] ?? current) !== current) { current = parents[current] ?? current; }
    return current;
  };
  const join = (a: number, b: number): void => {
    const ra = root(a);
    const rb = root(b);
    if (ra !== rb) { parents[rb] = ra; }
  };
  for (let offset = 0; offset < index.count; offset += 3) {
    const a = index.getX(offset);
    join(a, index.getX(offset + 1));
    join(a, index.getX(offset + 2));
  }
  const sizes = new Map<number, number>();
  for (let offset = 0; offset < index.count; offset += 3) {
    const component = root(index.getX(offset));
    sizes.set(component, (sizes.get(component) ?? 0) + 1);
  }
  let largest = 0;
  for (const size of sizes.values()) { largest = Math.max(largest, size); }
  if (largest < triangles * 0.6) { return 0; }
  const kept: Array<number> = [];
  let removed = 0;
  for (let offset = 0; offset < index.count; offset += 3) {
    const size = sizes.get(root(index.getX(offset))) ?? triangles;
    if (size <= 32 && size < triangles * 0.005) { removed += 1; continue; }
    kept.push(index.getX(offset), index.getX(offset + 1), index.getX(offset + 2));
  }
  if (removed > 0) { geometry.setIndex(kept); }
  return removed;
}

/**
 * Welds coincident STL vertices, removes tiny disconnected specks and closes nearly planar
 * boundary loops using only existing vertices. Folded boundaries stay open rather than receiving
 * stretched patches. Substantial original triangles and every retained coordinate remain intact.
 * @param source - Original extracted crown geometry.
 * @returns Smooth-shaded geometry and the number of original and repair triangles.
 */
export function finishScanSurface(source: BufferGeometry): ScanSurfaceFinish {
  // STL per-face normals differ at shared vertices; keeping them would prevent the weld.
  const surface = new BufferGeometry();
  surface.setAttribute("position", source.getAttribute("position").clone());
  if (source.index !== null) { surface.setIndex(source.index.clone()); }
  const geometry = mergeVertices(surface, 0.0001);
  let index = geometry.getIndex();
  const position = geometry.getAttribute("position");
  const sourceTriangles = (index?.count ?? position.count) / 3;
  if (index === null) {
    geometry.computeVertexNormals();
    return { geometry, sourceTriangles, removedTriangles: 0, patchedTriangles: 0 };
  }
  const removedTriangles = removeTinyFragments(geometry);
  index = geometry.getIndex();
  if (index === null) {
    geometry.computeVertexNormals();
    return { geometry, sourceTriangles, removedTriangles, patchedTriangles: 0 };
  }

  const edges = new Map<string, Edge>();
  const faces = new Set<string>();
  for (let offset = 0; offset < index.count; offset += 3) {
    const triangle = [index.getX(offset), index.getX(offset + 1), index.getX(offset + 2)] as const;
    faces.add(faceKey(triangle[0], triangle[1], triangle[2]));
    for (const [a, b] of [[triangle[0], triangle[1]], [triangle[1], triangle[2]], [triangle[2], triangle[0]]] as const) {
      const key = edgeKey(a, b);
      const edge = edges.get(key);
      if (edge === undefined) { edges.set(key, { a, b, count: 1 }); } else { edge.count += 1; }
    }
  }

  const adjacency = new Map<number, Array<number>>();
  for (const edge of edges.values()) { if (edge.count === 1) { addBoundary(adjacency, edge.a, edge.b); } }
  const repaired: Array<number> = [];
  let patchedTriangles = 0;
  const maximumSteps = position.count * 2;
  while (adjacency.size > 0) {
    const start = adjacency.keys().next().value;
    if (start === undefined) { break; }
    const loop: Array<number> = [];
    let previous = -1;
    let current = start;
    let closed = false;
    for (let step = 0; step < maximumSteps; step += 1) {
      loop.push(current);
      const candidates = adjacency.get(current) ?? [];
      let alternative: number | undefined;
      for (const candidate of candidates) {
        if (candidate !== previous) { alternative = candidate; break; }
      }
      const next = alternative ?? candidates[0];
      if (next === undefined) { adjacency.delete(current); break; }
      removeBoundary(adjacency, current, next);
      if (next === start) { closed = loop.length >= 3; break; }
      previous = current;
      current = next;
    }
    if (!closed || loop.length < 3) { continue; }
    if (loop.length === 3 && faces.has(faceKey(loop[0] ?? 0, loop[1] ?? 0, loop[2] ?? 0))) { continue; }
    if (!nearlyPlanar(loop, position)) { continue; }
    const contour = projectLoop(loop, position);
    const triangles = Earcut.triangulate(contour.flatMap((point) => [point.x, point.y]));
    for (let offset = 0; offset < triangles.length; offset += 3) {
      const first = triangles[offset];
      const second = triangles[offset + 1];
      const third = triangles[offset + 2];
      if (first === undefined || second === undefined || third === undefined) { continue; }
      const a = loop[first];
      const b = loop[second];
      const c = loop[third];
      if (a === undefined || b === undefined || c === undefined) { continue; }
      repaired.push(a, b, c);
      patchedTriangles += 1;
    }
  }
  if (repaired.length > 0) { geometry.setIndex([...index.array, ...repaired]); }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, sourceTriangles, removedTriangles, patchedTriangles };
}

/**
 * Converts a quantized atlas mesh to float positions and applies gentle Laplacian smoothing.
 * Only the atlas presentation is changed; anatomical roots and furcations keep their overall form.
 * @param source - Atlas geometry shared by the cached GLTF.
 * @returns A new independently owned, smooth-shaded geometry.
 */
export function smoothAtlasSurface(source: BufferGeometry): BufferGeometry {
  const sourcePosition = source.getAttribute("position");
  const positions = new Float32Array(sourcePosition.count * 3);
  for (let index = 0; index < sourcePosition.count; index += 1) {
    positions[index * 3] = sourcePosition.getX(index);
    positions[index * 3 + 1] = sourcePosition.getY(index);
    positions[index * 3 + 2] = sourcePosition.getZ(index);
  }
  const raw = new BufferGeometry();
  raw.setAttribute("position", new BufferAttribute(positions, 3));
  if (source.index !== null) { raw.setIndex(source.index.clone()); }
  const geometry = mergeVertices(raw, 0.0001);
  const index = geometry.getIndex();
  if (index === null) { geometry.computeVertexNormals(); return geometry; }
  const position = geometry.getAttribute("position");
  const neighbors = Array.from({ length: position.count }, () => new Set<number>());
  for (let offset = 0; offset < index.count; offset += 3) {
    const triangle = [index.getX(offset), index.getX(offset + 1), index.getX(offset + 2)] as const;
    for (const [a, b] of [[triangle[0], triangle[1]], [triangle[1], triangle[2]], [triangle[2], triangle[0]]] as const) {
      neighbors[a]?.add(b);
      neighbors[b]?.add(a);
    }
  }
  for (let iteration = 0; iteration < 6; iteration += 1) {
    const next = new Float32Array(position.array);
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const adjacent = [...(neighbors[vertex] ?? [])];
      if (adjacent.length === 0) { continue; }
      for (let axis = 0; axis < 3; axis += 1) {
        const offset = vertex * 3 + axis;
        const current = position.array[offset] ?? 0;
        let sum = 0;
        for (const other of adjacent) { sum += position.array[other * 3 + axis] ?? 0; }
        next[offset] = current * 0.65 + (sum / adjacent.length) * 0.35;
      }
    }
    position.array.set(next);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

```

---

## `src/test/scan-restorations.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { BufferAttribute, BufferGeometry, Matrix4 } from "three";
import { aestheticCutMm, binaryStl, createVeneerMesh, veneerThicknessAt, extractGingivaPositions, gingivaCutFaces, measureScanCrown, veneerProfile } from "@/lib/scan-restorations";
import type { ToothFrame, ToothSolid } from "@/lib/tooth-reconstruction";
import type { JawScan, ToothBody } from "@/components/odontogram/real-tooth";

function syntheticScan(): JawScan {
  // One open facial patch: four original crown vertices, in millimetres.
  const positions = Float32Array.from([
    -4, 2, 10, 4, 2, 10, 4, 2, 18,
    -4, 2, 10, 4, 2, 18, -4, 2, 18,
    -4, -2, 10, 4, -2, 10, 4, -2, 18,
    -4, -3, 10, 4, -3, 10, 4, -3, 11,
  ]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const localFrame: ToothFrame = { origin: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const solid: ToothSolid = {
    tooth: 11,
    frame: localFrame,
    full: { positions, index: Uint32Array.from([0, 1, 2]) },
    crown: { positions, index: Uint32Array.from([0, 1, 2]) },
    pulp: { positions, index: Uint32Array.from([0, 1, 2]) },
    rootModel: "fino" as const,
    rootScale: 1,
    rootLength: 13,
    crownHeight: 8,
    cervicalRadius: 3,
    axis: [0, 0],
  };
  const body: ToothBody = { solid, full: geometry, crown: geometry, pulp: geometry, matrix: new Matrix4() };
  return {
    jaw: "upper",
    geometry,
    seg: {
      labels: new Uint8Array([0, 0, 0, 1]),
      faceTooth: new Uint8Array([11, 11, 11, 0]),
      sites: [{ tooth: 11, position: [0, 0, 10], theta: 0, width: 8, volume: 1 }],
      missing: [],
      stages: [],
      audit: { score: 100, approved: true, issues: [] },
    },
    bodies: new Map([[11, body]]),
  };
}

describe("lentes e gengiva a partir do STL", () => {
  it("mede largura, altura e profundidade da coroa original em milímetros", () => {
    const measure = measureScanCrown(syntheticScan(), 11);
    expect(measure).toEqual({ tooth: 11, jaw: "upper", widthMm: 8, heightMm: 8, depthMm: 4, ratioPercent: 100 });
  });

  it("oferece resina 0,6, porcelana 0,4 e ultrafina 0,2 mm", () => {
    expect(veneerProfile("resina").thicknessMm).toBe(0.6);
    expect(veneerProfile("porcelana").thicknessMm).toBe(0.4);
    expect(veneerProfile("ultrafina").thicknessMm).toBe(0.2);
  });

  it("propõe o recorte geométrico para aproximar a coroa da proporção de 80%", () => {
    const measure = measureScanCrown(syntheticScan(), 11);
    expect(measure).not.toBeNull();
    if (measure === null) { return; }
    expect(aestheticCutMm(measure)).toBe(2);
    expect(aestheticCutMm({ ...measure, widthMm: 6.4 })).toBe(0);
  });

  it("afina a lente até 0,05 mm na margem e mantém a espessura no corpo", () => {
    expect(veneerThicknessAt(0.2, 0)).toBeCloseTo(0.05, 5);
    expect(veneerThicknessAt(0.6, 0)).toBeCloseTo(0.05, 5);
    expect(veneerThicknessAt(0.4, 0.8)).toBeCloseTo(0.4, 5);
    expect(veneerThicknessAt(0.6, 3)).toBeCloseTo(0.6, 5);
    const middle = veneerThicknessAt(0.4, 0.4);
    expect(middle).toBeGreaterThan(0.05);
    expect(middle).toBeLessThan(0.4);
  });

  it("cria uma casca fechada com face interna original e espessura externa exata", () => {
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const vertices = mesh.positions.length / 3;
    expect(vertices).toBe(8);
    expect(mesh.index.length / 3).toBe(12);
    const outerY = mesh.positions[4 * 3 + 1];
    expect(outerY).toBeCloseTo(2.05, 5);
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("remove triângulos duplicados do escaneamento sem abrir arestas na lente", () => {
    const scan = syntheticScan();
    const original = scan.geometry.getAttribute("position").array;
    const positions = new Float32Array(original.length + 9);
    positions.set(original, 0);
    positions.set(original.slice(0, 9), original.length);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    scan.geometry = geometry;
    scan.seg.labels = Uint8Array.from([...scan.seg.labels, 0]);
    scan.seg.faceTooth = Uint8Array.from([...scan.seg.faceTooth, 11]);
    const mesh = createVeneerMesh(scan, 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("descarta um fragmento que toca a lente apenas por um ponto", () => {
    const scan = syntheticScan();
    const original = scan.geometry.getAttribute("position").array;
    const positions = new Float32Array(original.length + 9);
    positions.set(original, 0);
    positions.set(Float32Array.from([10, 2, 10, 12, 2, 10, 12, 2, 12]), original.length);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    scan.geometry = geometry;
    scan.seg.labels = Uint8Array.from([...scan.seg.labels, 0]);
    scan.seg.faceTooth = Uint8Array.from([...scan.seg.faceTooth, 11]);
    const mesh = createVeneerMesh(scan, 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    expect(mesh.positions.length / 3).toBe(8);
  });

  it("extrai somente os triângulos classificados como gengiva", () => {
    const gum = extractGingivaPositions(syntheticScan());
    expect(gum).toHaveLength(9);
    expect(Array.from(gum)).toEqual([-4, -3, 10, 4, -3, 10, 4, -3, 11]);
  });

  it("remove somente a faixa gengival indicada para o dente", () => {
    const removed = gingivaCutFaces(syntheticScan(), { 11: 2 });
    expect(removed.has(3)).toBe(true);
    expect(removed.has(0)).toBe(false);
    expect(gingivaCutFaces(syntheticScan(), { 11: 0 }).size).toBe(0);
  });

  it("exporta STL binário com o número correto de triângulos", () => {
    const bytes = binaryStl(Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]), Uint32Array.from([0, 1, 2]));
    expect(bytes.byteLength).toBe(134);
    expect(new DataView(bytes.buffer).getUint32(80, true)).toBe(1);
  });
});

```

---

## `src/test/tooth-contact.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { anteriorContactCut, keepAnteriorSide } from "@/lib/tooth-contact";

function twoIncisors(): Array<{ x: number; z: number }> {
  const points: Array<{ x: number; z: number }> = [];
  for (let index = 0; index < 1600; index += 1) {
    const x = -5 + (index % 160) * 0.0625;
    const z = 1 + (Math.floor(index / 160) / 10) * 7;
    points.push({ x, z });
  }
  for (let index = 0; index < 200; index += 1) { points.push({ x: 2.5, z: 6.4 + index * 0.001 }); }
  return points;
}

describe("contato incisal dos anteriores", () => {
  it("encontra o contato profundo sem usar uma largura fixa", () => {
    const cut = anteriorContactCut(twoIncisors(), 11);
    expect(cut).not.toBeNull();
    expect(cut).toBeGreaterThan(2);
    expect(cut).toBeLessThan(3);
  });

  it("mantém o lado anatômico de cada quadrante", () => {
    expect(keepAnteriorSide(1, 2.5, 11)).toBe(true);
    expect(keepAnteriorSide(3, 2.5, 11)).toBe(false);
    expect(keepAnteriorSide(1, 2.5, 21)).toBe(false);
    expect(keepAnteriorSide(3, 2.5, 21)).toBe(true);
  });

  it("não confunde ranhura de molar com contato incisal", () => {
    expect(anteriorContactCut(twoIncisors(), 16)).toBeNull();
  });

  it("não corta quando o rebaixo é raso", () => {
    const shallow = twoIncisors().filter((point) => point.x !== 2.5);
    expect(anteriorContactCut(shallow, 11)).toBeNull();
  });
});

```

---

## `src/test/scan-crown.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { extractArchCrownPositions, extractScanCrown } from "@/lib/scan-crown";
import { toothFrame, toLocal } from "@/lib/tooth-reconstruction";

const frame = toothFrame([4, -2, 8], 0.7, true);

// Two asymmetric triangles: only the first belongs to the requested molar.
const positions = Float32Array.from([
  2, 3, 1,
  7, 4, 2,
  3, 9, 5,
  20, 20, 20,
  24, 20, 20,
  20, 24, 20,
]);

describe("coroa original do escaneamento", () => {
  it("copia os vértices reais do dente sem reconstruir ou arredondar a forma", () => {
    const crown = extractScanCrown(positions, new Uint8Array([16, 13]), 16, frame);
    expect(crown).not.toBeNull();
    if (crown === null) { return; }
    const actual = crown.geometry.getAttribute("position").array;
    const expected = toLocal(positions.slice(0, 9), frame);
    const base = Math.min(expected[2] ?? 0, expected[5] ?? 0, expected[8] ?? 0);
    expected[2] = (expected[2] ?? 0) - base;
    expected[5] = (expected[5] ?? 0) - base;
    expected[8] = (expected[8] ?? 0) - base;
    expect(Array.from(actual)).toEqual(Array.from(expected));
    expect(actual).toHaveLength(9);
    crown.geometry.dispose();
  });

  it("não mistura triângulos de outro dente", () => {
    const crown = extractScanCrown(positions, new Uint8Array([16, 13]), 13, frame);
    expect(crown).not.toBeNull();
    if (crown === null) { return; }
    const actual = crown.geometry.getAttribute("position").array;
    const expected = toLocal(positions.slice(9), frame);
    const base = Math.min(expected[2] ?? 0, expected[5] ?? 0, expected[8] ?? 0);
    expected[2] = (expected[2] ?? 0) - base;
    expected[5] = (expected[5] ?? 0) - base;
    expected[8] = (expected[8] ?? 0) - base;
    expect(Array.from(actual)).toEqual(Array.from(expected));
    crown.geometry.dispose();
  });

  it("não inventa uma coroa quando o dente não foi delimitado", () => {
    expect(extractScanCrown(positions, new Uint8Array([0, 0]), 16, frame)).toBeNull();
  });

  it("a coroa usada com o implante conserva as coordenadas originais na arcada", () => {
    const crown = extractArchCrownPositions(positions, new Uint8Array([16, 13]), 16);
    expect(crown).not.toBeNull();
    expect(Array.from(crown ?? [])).toEqual(Array.from(positions.slice(0, 9)));
  });
});

```

---

## `src/test/scan-surface-finish.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { BufferAttribute, BufferGeometry } from "three";
import { finishScanSurface, smoothAtlasSurface } from "@/lib/scan-surface-finish";

function planePoint(x: number, y: number): Array<number> { return [x, y, 0]; }

function geometryFromTriangles(values: Array<number>): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(Float32Array.from(values), 3));
  return geometry;
}

describe("acabamento da coroa escaneada", () => {
  it("fecha a base aberta sem acrescentar vértices nem apagar os triângulos originais", () => {
    const source = geometryFromTriangles([
      -1, -1, 0, 1, -1, 0, 0, 0, 2,
      1, -1, 0, 1, 1, 0, 0, 0, 2,
      1, 1, 0, -1, 1, 0, 0, 0, 2,
      -1, 1, 0, -1, -1, 0, 0, 0, 2,
    ]);
    const finished = finishScanSurface(source);
    expect(finished.sourceTriangles).toBe(4);
    expect(finished.patchedTriangles).toBe(2);
    expect(finished.geometry.getAttribute("position").count).toBe(5);
    expect((finished.geometry.getIndex()?.count ?? 0) / 3).toBe(6);
    source.dispose();
    finished.geometry.dispose();
  });

  it("fecha separadamente o furo interno e o contorno externo", () => {
    const positions: Array<number> = [];
    const triangle = (a: Array<number>, b: Array<number>, c: Array<number>): void => { positions.push(...a, ...b, ...c); };
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        if (x === 1 && y === 1) { continue; }
        triangle(planePoint(x, y), planePoint(x + 1, y), planePoint(x + 1, y + 1));
        triangle(planePoint(x, y), planePoint(x + 1, y + 1), planePoint(x, y + 1));
      }
    }
    const source = geometryFromTriangles(positions);
    const finished = finishScanSurface(source);
    expect(finished.sourceTriangles).toBe(16);
    expect(finished.patchedTriangles).toBe(12);
    expect(finished.geometry.getAttribute("position").count).toBe(16);
    source.dispose();
    finished.geometry.dispose();
  });

  it("solda vértices mesmo quando o STL já trouxe normais diferentes por triângulo", () => {
    const source = geometryFromTriangles([
      -1, -1, 0, 1, -1, 0, 0, 0, 2,
      1, -1, 0, 1, 1, 0, 0, 0, 2,
    ]);
    source.computeVertexNormals();
    const finished = finishScanSurface(source);
    expect(finished.sourceTriangles).toBe(2);
    expect(finished.geometry.getAttribute("position").count).toBe(4);
    expect(finished.geometry.getIndex()).not.toBeNull();
    source.dispose();
    finished.geometry.dispose();
  });

  it("não fecha um contorno dobrado com um remendo esticado", () => {
    const source = geometryFromTriangles([
      0, 0, 0, 1, 0, 0, 0, 1, 0,
      1, 0, 0, 1, 1, 2, 0, 1, 0,
    ]);
    source.computeVertexNormals();
    const finished = finishScanSurface(source);
    expect(finished.patchedTriangles).toBe(0);
    source.dispose();
    finished.geometry.dispose();
  });

  it("não apaga um escaneamento fragmentado sem uma superfície principal", () => {
    const values = Array.from({ length: 100 }, (_, index) => [index * 3, 0, 0, index * 3 + 1, 0, 0, index * 3, 1, 0]).flat();
    const source = geometryFromTriangles(values);
    source.computeVertexNormals();
    const finished = finishScanSurface(source);
    expect(finished.sourceTriangles).toBe(100);
    expect(finished.removedTriangles).toBe(0);
    source.dispose();
    finished.geometry.dispose();
  });

  it("remove somente um fragmento minúsculo desconectado de uma coroa maior", () => {
    const values: Array<number> = [];
    for (let y = 0; y < 10; y += 1) {
      for (let x = 0; x < 10; x += 1) {
        values.push(x, y, 0, x + 1, y, 0, x + 1, y + 1, 0, x, y, 0, x + 1, y + 1, 0, x, y + 1, 0);
      }
    }
    values.push(30, 30, 0, 31, 30, 0, 30, 31, 0);
    const source = geometryFromTriangles(values);
    source.computeVertexNormals();
    const finished = finishScanSurface(source);
    expect(finished.sourceTriangles).toBe(201);
    expect(finished.removedTriangles).toBe(1);
    source.dispose();
    finished.geometry.dispose();
  });

  it("não duplica um triângulo isolado já existente", () => {
    const source = geometryFromTriangles([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const finished = finishScanSurface(source);
    expect(finished.patchedTriangles).toBe(0);
    expect((finished.geometry.getIndex()?.count ?? 0) / 3).toBe(1);
    source.dispose();
    finished.geometry.dispose();
  });
});

describe("acabamento da raiz do atlas", () => {
  it("suaviza um pico sem remover vértices da anatomia", () => {
    const source = geometryFromTriangles([
      -1, 0, 0, 0, 0, 2, 0, 1, 0,
      0, 0, 2, 1, 0, 0, 0, 1, 0,
    ]);
    const smoothed = smoothAtlasSurface(source);
    const position = smoothed.getAttribute("position");
    let highest = 0;
    for (let index = 0; index < position.count; index += 1) { highest = Math.max(highest, position.getZ(index)); }
    expect(highest).toBeLessThan(2);
    expect(highest).toBeGreaterThan(0);
    expect(smoothed.getAttribute("normal")).toBeDefined();
    source.dispose();
    smoothed.dispose();
  });
});

```
