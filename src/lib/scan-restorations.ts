import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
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
 * Removes thin overlapping fins from a reconstructed surface before closing a veneer.
 * A closed source can still be non-manifold when three or more triangles share one edge;
 * mirroring that defect would multiply it in the exported shell.
 * @param input - Candidate facial triangles.
 * @param base - Source vertex coordinates.
 * @returns Faces with at most two triangles per edge.
 */
function dropNonManifoldFins(input: Array<OrientedFace>, base: ReadonlyArray<number>): Array<OrientedFace> {
  const score = (face: OrientedFace): number => {
    const a = new Vector3(base[face.a * 3] ?? 0, base[face.a * 3 + 1] ?? 0, base[face.a * 3 + 2] ?? 0);
    const b = new Vector3(base[face.b * 3] ?? 0, base[face.b * 3 + 1] ?? 0, base[face.b * 3 + 2] ?? 0);
    const c = new Vector3(base[face.c * 3] ?? 0, base[face.c * 3 + 1] ?? 0, base[face.c * 3 + 2] ?? 0);
    return new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).length();
  };
  const scores = input.map((face) => score(face));
  let faces = input.map((face, index) => ({ face, index }));
  const rank = (left: number, right: number): number => {
    const leftEntry = faces[left];
    const rightEntry = faces[right];
    const difference = (scores[rightEntry?.index ?? 0] ?? 0) - (scores[leftEntry?.index ?? 0] ?? 0);
    return difference || (leftEntry?.index ?? 0) - (rightEntry?.index ?? 0);
  };
  for (let pass = 0; pass < input.length; pass += 1) {
    const edgeFaces = new Map<string, Array<number>>();
    faces.forEach((entry, localIndex) => {
      const { a, b, c } = entry.face;
      for (const [left, right] of [[a, b], [b, c], [c, a]] as const) {
        const key = left < right ? `${String(left)}:${String(right)}` : `${String(right)}:${String(left)}`;
        const list = edgeFaces.get(key) ?? [];
        list.push(localIndex);
        edgeFaces.set(key, list);
      }
    });
    const remove = new Set<number>();
    for (const list of edgeFaces.values()) {
      if (list.length <= 2) { continue; }
      const ranked = list.toSorted((left, right) => rank(left, right));
      for (const index of ranked.slice(2)) { remove.add(index); }
    }
    if (remove.size === 0) { return faces.map((entry) => entry.face); }
    faces = faces.filter((_, index) => !remove.has(index));
  }
  return faces.map((entry) => entry.face);
}

/**
 * Splits distinct triangle fans that meet at one vertex. Edge counts alone miss this bow-tie:
 * after thickening, its side walls would share edges four or six times in the exported STL.
 * @param input - Candidate facial triangles.
 * @param base - Mutable coordinates; additional fans receive their own coincident vertex.
 * @param normals - Mutable normals copied with each duplicated vertex.
 * @returns Faces with one continuous triangle fan per vertex.
 */
function splitNonManifoldVertices(input: Array<OrientedFace>, base: Array<number>, normals: Array<[number, number, number]>): Array<OrientedFace> {
  const faces = input.map((face) => ({ ...face }));
  const incident = new Map<number, Array<number>>();
  faces.forEach((face, index) => {
    for (const vertex of [face.a, face.b, face.c]) {
      const list = incident.get(vertex) ?? [];
      list.push(index);
      incident.set(vertex, list);
    }
  });
  for (const [vertex, list] of incident) {
    const parent = list.map((_, index) => index);
    const root = (index: number): number => {
      let current = index;
      while (parent[current] !== current) { current = parent[current] ?? current; }
      return current;
    };
    const join = (left: number, right: number): void => { parent[root(left)] = root(right); };
    const edgeOwner = new Map<number, number>();
    list.forEach((faceIndex, localIndex) => {
      const face = faces[faceIndex];
      if (face === undefined) { return; }
      const others = [face.a, face.b, face.c].filter((item) => item !== vertex);
      for (const other of others) {
        const previous = edgeOwner.get(other);
        if (previous === undefined) { edgeOwner.set(other, localIndex); } else { join(previous, localIndex); }
      }
    });
    const fans = new Map<number, Array<number>>();
    list.forEach((_, localIndex) => {
      const key = root(localIndex);
      const fan = fans.get(key) ?? [];
      fan.push(localIndex);
      fans.set(key, fan);
    });
    if (fans.size < 2) { continue; }
    const ordered = [...fans.values()].toSorted((left, right) => (left[0] ?? 0) - (right[0] ?? 0));
    for (const fan of ordered.slice(1)) {
      const duplicate = base.length / 3;
      base.push(base[vertex * 3] ?? 0, base[vertex * 3 + 1] ?? 0, base[vertex * 3 + 2] ?? 0);
      normals.push([...(normals[vertex] ?? [0, 1, 0])]);
      for (const localIndex of fan) {
        const faceIndex = list[localIndex];
        const face = faceIndex === undefined ? undefined : faces[faceIndex];
        if (face === undefined) { continue; }
        if (face.a === vertex) { face.a = duplicate; }
        if (face.b === vertex) { face.b = duplicate; }
        if (face.c === vertex) { face.c = duplicate; }
      }
    }
  }
  return faces;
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
 * @param geometry - Indexed or non-indexed triangles.
 * @returns A non-indexed copy with positions only (nine numbers per triangle).
 */
function nonIndexed(geometry: BufferGeometry): BufferGeometry {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const out = new BufferGeometry();
  if (index === null) {
    out.setAttribute("position", new BufferAttribute(Float32Array.from(position.array), 3));
    return out;
  }
  const flat = new Float32Array(index.count * 3);
  for (let i = 0; i < index.count; i += 1) {
    const v = index.getX(i);
    flat[i * 3] = position.getX(v);
    flat[i * 3 + 1] = position.getY(v);
    flat[i * 3 + 2] = position.getZ(v);
  }
  out.setAttribute("position", new BufferAttribute(flat, 3));
  return out;
}

/**
 * Builds a closed veneer shell over the facial surface of the original crown.
 * Selects every facial-facing triangle (incisal edge to cervical, no fixed depth
 * cut), smooths normals and bevels the thickness to 0.05 mm at the margins.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @param thicknessMm - Outer offset in millimetres.
 * @param filledCrown - Optional filled crown in the tooth frame; the veneer then grows from it.
 * @returns Closed veneer mesh in the tooth frame, or null when unavailable.
 */
export function createVeneerMesh(scan: JawScan, tooth: number, thicknessMm: number, filledCrown?: BufferGeometry | null): SolidMesh | null {
  const source = filledCrown ?? scan;
  let meshes = veneerCache.get(source);
  if (meshes === undefined) { meshes = new Map(); veneerCache.set(source, meshes); }
  const key = `${String(tooth)}:${String(thicknessMm)}`;
  const cached = meshes.get(key);
  if (cached !== undefined) { return cached; }
  const mesh = buildVeneerMesh(scan, tooth, thicknessMm, filledCrown);
  meshes.set(key, mesh);
  return mesh;
}

const veneerCache = new WeakMap<object, Map<string, SolidMesh | null>>();

function buildVeneerMesh(scan: JawScan, tooth: number, thicknessMm: number, filledCrown?: BufferGeometry | null): SolidMesh | null {
  if (!Number.isFinite(thicknessMm) || thicknessMm <= 0 || thicknessMm > 2) { return null; }
  const body = scan.bodies.get(tooth);
  if (body === undefined) { return null; }
  // A lente nasce do dente preenchido quando existe; senão, da superfície original do STL.
  const crown = filledCrown === undefined || filledCrown === null
    ? extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, body.solid.frame)
    : { geometry: nonIndexed(filledCrown) };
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
  faces = splitNonManifoldVertices(dropNonManifoldFins(faces, base), base, normalSums);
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

/**
 * Reverses extractScanCrown's cervical normalization before returning a veneer to the arch.
 * The individual STL stays in millimetres in the normalized tooth frame, exactly like the panel.
 * @param toothMatrix - Original tooth-local to scan transform.
 * @param baseZ - Height removed from the scanned crown.
 * @returns Placement matrix; neither mesh vertices nor source matrix are changed.
 */
export function veneerArchMatrix(toothMatrix: Matrix4, baseZ: number): Matrix4 {
  return toothMatrix.clone().multiply(new Matrix4().makeTranslation(0, 0, baseZ));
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

export function downloadVeneer(scan: JawScan, tooth: number, profile: VeneerProfileId, filledCrown?: BufferGeometry | null): void {
  const mesh = createVeneerMesh(scan, tooth, veneerProfile(profile).thicknessMm, filledCrown);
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
