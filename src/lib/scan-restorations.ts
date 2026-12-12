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

/**
 * Builds a closed veneer shell over the facial surface of the original crown.
 * Inner vertices are unchanged STL coordinates; outer vertices move only along
 * the surface normal by the chosen thickness in millimetres.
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
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 1; i < source.length; i += 3) {
    minY = Math.min(minY, source[i] ?? 0);
    maxY = Math.max(maxY, source[i] ?? 0);
  }
  const facialLimit = minY + (maxY - minY) * 0.52;
  const selected: Array<[number, number, number]> = [];
  for (let i = 0; i < source.length; i += 9) {
    const meanY = ((source[i + 1] ?? 0) + (source[i + 4] ?? 0) + (source[i + 7] ?? 0)) / 3;
    if (meanY >= facialLimit) { selected.push([i / 3, i / 3 + 1, i / 3 + 2]); }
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
  const positions = new Float32Array(count * 6);
  positions.set(base, 0);
  for (let i = 0; i < count; i++) {
    const sum = normalSums[i] ?? [0, 1, 0];
    const normal = new Vector3(sum[0], sum[1], sum[2]);
    if (normal.lengthSq() < 1e-12) { normal.set(0, 1, 0); } else { normal.normalize(); }
    if (normal.y < 0) { normal.negate(); }
    positions[(i + count) * 3] = (base[i * 3] ?? 0) + normal.x * thicknessMm;
    positions[(i + count) * 3 + 1] = (base[i * 3 + 1] ?? 0) + normal.y * thicknessMm;
    positions[(i + count) * 3 + 2] = (base[i * 3 + 2] ?? 0) + normal.z * thicknessMm;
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
