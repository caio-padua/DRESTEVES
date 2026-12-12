import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshPhysicalMaterial, Vector3 } from "three";
import type { Object3D } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { PEARL } from "@/lib/tooth-render";
import { cervicalWeight, distanceIndex, robustExtent, moldToScan, rimDistances, seamToRoot, surfaceRoughness } from "@/lib/tooth-fill";
import { smoothAtlasSurface } from "@/lib/scan-surface-finish";
import type { MoldWindow } from "@/lib/tooth-fill";
import { createVeneerMesh, meshGeometry } from "@/lib/scan-restorations";
import type { JawScan } from "./real-tooth";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh } from "./anatomy-materials";

/** Cervical tone: exposed root shows slightly brown, enamel and veneer stay pearl. */
export const CERVICAL_TONE = "#c9a273";

type Built = { crown: BufferGeometry; root: BufferGeometry | null; canal: BufferGeometry | null };

type Props = {
  scan: JawScan;
  tooth: number;
  /** Finished scan crown surface in the tooth frame. */
  scanGeometry: BufferGeometry;
  crownHeight: number;
  window: MoldWindow;
  canal: boolean;
  showRoot: boolean;
  veneerMm?: number | undefined;
};

/** One molded tooth per finished scan surface: later clicks reuse it at once. */
const builtCache = new WeakMap<BufferGeometry, Built | null>();

type Soup = { positions: Array<number>; index: Array<number> };

function append(node: Object3D, soup: Soup, keep: (a: Vector3, b: Vector3, c: Vector3) => boolean): void {
  if (!isMesh(node)) { return; }
  const pos = node.geometry.getAttribute("position");
  const idx = node.geometry.getIndex();
  const tri = idx === null ? pos.count / 3 : idx.count / 3;
  const corners = [new Vector3(), new Vector3(), new Vector3()];
  for (let t = 0; t < tri; t += 1) {
    corners.forEach((corner, k) => {
      const vertex = idx === null ? t * 3 + k : idx.getX(t * 3 + k);
      corner.fromBufferAttribute(pos, vertex).applyMatrix4(node.matrixWorld);
    });
    const [a, b, c] = corners;
    if (a === undefined || b === undefined || c === undefined || !keep(a, b, c)) { continue; }
    for (const corner of corners) {
      soup.index.push(soup.positions.length / 3);
      soup.positions.push(corner.x, corner.y, corner.z);
    }
  }
}

function nameOf(node: Object3D): string {
  return node.name === "" ? node.parent?.name ?? "" : node.name;
}

function adjacency(geometry: BufferGeometry): Array<Set<number>> {
  const count = geometry.getAttribute("position").count;
  const out = Array.from({ length: count }, () => new Set<number>());
  const index = geometry.getIndex();
  if (index === null) { return out; }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    out[a]?.add(b); out[a]?.add(c); out[b]?.add(a); out[b]?.add(c); out[c]?.add(a); out[c]?.add(b);
  }
  return out;
}

function welded(soup: Soup, map: (p: Vector3) => void): BufferGeometry | null {
  if (soup.positions.length < 9) { return null; }
  const raw = new BufferGeometry();
  const p = new Vector3();
  const out = new Float32Array(soup.positions.length);
  for (let i = 0; i < soup.positions.length; i += 3) {
    p.set(soup.positions[i] ?? 0, soup.positions[i + 1] ?? 0, soup.positions[i + 2] ?? 0);
    map(p);
    out[i] = p.x; out[i + 1] = p.y; out[i + 2] = p.z;
  }
  raw.setAttribute("position", new BufferAttribute(out, 3));
  raw.setIndex(soup.index);
  const geometry = mergeVertices(raw, 1e-4);
  raw.dispose();
  geometry.computeVertexNormals();
  return geometry;
}

function paint(geometry: BufferGeometry, crownHeight: number, roughness: Float32Array | null, heights: Float32Array | null): void {
  const pos = geometry.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const enamel = new Color(PEARL);
  const cervical = new Color(CERVICAL_TONE);
  const mixed = new Color();
  for (let i = 0; i < pos.count; i += 1) {
    const w = cervicalWeight(heights?.[i] ?? pos.getZ(i), crownHeight, roughness?.[i] ?? 0);
    mixed.copy(enamel).lerp(cervical, w * 0.85);
    colors[i * 3] = mixed.r; colors[i * 3 + 1] = mixed.g; colors[i * 3 + 2] = mixed.b;
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
}

/**
 * Builds the whole tooth from the same-FDI atlas: crown outer enamel molded onto the patient's
 * scanned crown, root and canals continuing from the same cemento-enamel junction (no seam).
 * Tooth frame: x mesiodistal, y buccal, z towards the biting surface, margin at z = 0.
 * @param scene - Atlas tooth scene.
 * @param tooth - FDI number.
 * @param scanGeometry - Finished scan crown surface.
 * @param crownHeight - Scanned crown height in mm.
 * @param window - Mesiodistal window of scan points that may shape the crown.
 * @returns Crown, root and canal geometries, or null when the atlas has no enamel.
 */
export function buildAtlasTooth(scene: Object3D, tooth: number, scanGeometry: BufferGeometry, crownHeight: number, window: MoldWindow): Built | null {
  const object = scene.clone(true);
  object.applyMatrix4(toothPose(tooth));
  object.updateMatrixWorld(true);
  let hasRadicular = false;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  const v = new Vector3();
  object.traverse((node) => {
    if (!isMesh(node)) { return; }
    const name = nameOf(node);
    if (name.startsWith("dentin-radicular")) { hasRadicular = true; }
    if (!name.startsWith("enamel")) { return; }
    const pos = node.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z);
    }
  });
  if (!Number.isFinite(minY) || maxY - minY < 1e-6) { return null; }
  const cej = minY;
  const atlasHeight = maxY - minY;
  const acx = (minX + maxX) / 2;
  const acz = (minZ + maxZ) / 2;
  // Ponto interno da coroa: separa a superfície externa do esmalte da interna (lado da dentina).
  const inner = new Vector3(acx, cej + atlasHeight * 0.3, acz);

  const scanPos = scanGeometry.getAttribute("position").array;
  const [x0, x1] = robustExtent(scanPos, 0);
  // Vestíbulo-lingual pelo terço médio da coroa: restos de gengiva no colo não deslocam o dente.
  const middle: Array<number> = [];
  for (let i = 0; i < scanPos.length; i += 3) {
    const z = scanPos[i + 2] ?? 0;
    if (z > crownHeight * 0.25 && z < crownHeight * 0.75) { middle.push(scanPos[i] ?? 0, scanPos[i + 1] ?? 0, z); }
  }
  const [y0, y1] = robustExtent(middle.length >= 30 ? middle : Array.from(scanPos), 1, 0.04, 0.96);
  const sx = (Math.min(x1, window.maxX) - Math.max(x0, window.minX)) / Math.max(maxX - minX, 1e-6);
  const sy = (y1 - y0) / Math.max(maxZ - minZ, 1e-6);
  const sz = crownHeight / atlasHeight;
  const cx = (Math.min(x1, window.maxX) + Math.max(x0, window.minX)) / 2;
  const cy = (y0 + y1) / 2;
  // Atlas: coroa em +Y, vestibular em +Z, x = coroa × vestibular; referencial do dente: x = vestibular × coroa.
  const toFrame = (p: Vector3): void => { p.set(cx - (p.x - acx) * sx, cy + (p.z - acz) * sy, (p.y - cej) * sz); };

  const crownSoup: Soup = { positions: [], index: [] };
  const rootSoup: Soup = { positions: [], index: [] };
  const canalSoup: Soup = { positions: [], index: [] };
  const edgeA = new Vector3();
  const edgeB = new Vector3();
  // A raiz sobe por dentro da coroa: nos anteriores a junção é curva e mais alta nas faces proximais.
  const rootTop = cej + atlasHeight * 0.45;
  // Face interna do esmalte assenta sobre a dentina coronária; a externa fica afastada dela.
  const dentin: Array<number> = [];
  object.traverse((node) => {
    if (!isMesh(node) || !nameOf(node).startsWith("dentin-coronal")) { return; }
    const pos = node.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 1) { v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld); dentin.push(v.x, v.y, v.z); }
  });
  const nearDentin = distanceIndex(dentin, atlasHeight * 0.1);
  const outerThreshold = atlasHeight * 0.05;
  object.traverse((node) => {
    const name = nameOf(node);
    if (name.startsWith("enamel")) {
      append(node, crownSoup, (a, b, c) => {
        const normal = edgeA.subVectors(b, a).cross(edgeB.subVectors(c, a));
        const mid = new Vector3().add(a).add(b).add(c).divideScalar(3);
        if (dentin.length > 0 && nearDentin([mid.x, mid.y, mid.z]) > outerThreshold) { return true; }
        return normal.dot(mid.sub(inner)) > 0;
      });
    } else if (hasRadicular ? name.startsWith("dentin-radicular") : name.startsWith("cementum")) {
      append(node, rootSoup, (a, b, c) => Math.min(a.y, b.y, c.y) < rootTop);
    } else if (name.startsWith("pulp") || name.startsWith("canal")) {
      append(node, canalSoup, () => true);
    }
  });

  const crown = welded(crownSoup, toFrame);
  if (crown === null) { return null; }
  const normals = crown.getAttribute("normal").array;
  const neighbours = adjacency(crown);
  const positions = Float32Array.from(crown.getAttribute("position").array);
  const count = positions.length / 3;
  moldToScan(positions, normals, neighbours, new Uint8Array(count).fill(1), scanPos, {
    full: 0.35,
    reach: 1.6,
    neckFade: 0.6,
    baseZ: 0,
    centre: [cx, cy, crownHeight * 0.35],
    window,
  });
  let rootTopZ = Number.NEGATIVE_INFINITY;
  for (let i = 1; i < rootSoup.positions.length; i += 3) { rootTopZ = Math.max(rootTopZ, ((rootSoup.positions[i] ?? 0) - cej) * sz); }
  // A raiz entra um pouco na coroa: o colo nunca mostra um vão entre as duas.
  const lift = Number.isFinite(rootTopZ) ? Math.max(0, 0.45 - rootTopZ) : 0;
  const weldedRoot = welded(rootSoup, (p) => { toFrame(p); p.z += lift; });
  const root = weldedRoot === null ? null : smoothAtlasSurface(weldedRoot);
  weldedRoot?.dispose();
  let rimHeights: Float32Array | null = null;
  if (root !== null) {
    // Colo fechado: a borda da coroa encosta na superfície da própria raiz, sem degrau nem faixa aberta.
    const rootPos = root.getAttribute("position").array;
    const index = crown.getIndex();
    const rim = rimDistances(positions, index === null ? [] : index.array, crownHeight * 0.55);
    let rimTop = 0;
    rim.forEach((distance, vertex) => { if (distance === 0) { rimTop = Math.max(rimTop, positions[vertex * 3 + 2] ?? 0); } });
    const neck: Array<number> = [];
    for (let i = 0; i < rootPos.length; i += 3) {
      const z = rootPos[i + 2] ?? 0;
      if (z > -0.5 && z < rimTop + 0.5) { neck.push(rootPos[i] ?? 0, rootPos[i + 1] ?? 0, z); }
    }
    seamToRoot(positions, normals, neck, [cx, cy, 0], 0.9, rim);
    // A faixa cervical acompanha a junção curva, não um plano reto.
    rimHeights = rim.map((distance) => (Number.isFinite(distance) ? distance : crownHeight));
    paint(root, crownHeight, null, null);
  }
  crown.setAttribute("position", new BufferAttribute(positions, 3));
  crown.computeVertexNormals();
  paint(crown, crownHeight, surfaceRoughness(crown.getAttribute("normal").array, neighbours), rimHeights);
  crown.computeBoundingSphere();
  const canal = welded(canalSoup, toFrame);
  return { crown, root, canal };
}

/**
 * Builds the molded tooth once per finished scan surface; later calls (panel or STL export) reuse it.
 * @param scene - Atlas tooth scene.
 * @param tooth - FDI number.
 * @param scanGeometry - Finished scan crown surface.
 * @param crownHeight - Scanned crown height in mm.
 * @param window - Mesiodistal window of scan points that may shape the crown.
 * @returns Crown, root and canal geometries, or null.
 */
export function cachedAtlasTooth(scene: Object3D, tooth: number, scanGeometry: BufferGeometry, crownHeight: number, window: MoldWindow): Built | null {
  const cached = builtCache.get(scanGeometry);
  if (cached !== undefined) { return cached; }
  const result = buildAtlasTooth(scene, tooth, scanGeometry, crownHeight, window);
  builtCache.set(scanGeometry, result);
  return result;
}

/**
 * Whole tooth of the same FDI number completed from anatomy: the crown follows the patient's scan
 * where it was captured, the rest (proximal walls, cervical, root, canals) continues the same atlas
 * tooth without a seam. Cervical shows a slightly brown tone; enamel and veneer stay pearl.
 * @param props - Scan, tooth, finished scan surface, crown height, mold window and view flags.
 * @param props.scan - Segmented patient jaw.
 * @param props.tooth - FDI tooth number.
 * @param props.scanGeometry - Finished scan crown surface in the tooth frame.
 * @param props.crownHeight - Scanned crown height in mm.
 * @param props.window - Scan points allowed to shape the crown.
 * @param props.canal - Whether the canal view is on.
 * @param props.showRoot - False when an implant replaces the root.
 * @param props.veneerMm - Veneer thickness to show, if any.
 * @returns The molded tooth meshes.
 */
export function AtlasCrownFill({ scan, tooth, scanGeometry, crownHeight, window, canal, showRoot, veneerMm }: Props): ReactNode {
  const gltf = useGLTF(toothModelUrl(tooth) ?? "");
  const built = useMemo(() => cachedAtlasTooth(gltf.scene, tooth, scanGeometry, crownHeight, window), [gltf, tooth, scanGeometry, crownHeight, window]);
  const materials = useMemo(() => {
    const see = { transparent: canal, opacity: canal ? 0.34 : 1, depthWrite: !canal };
    return {
      crown: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.14, sheen: 0.3, ...see }),
      root: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, ...see }),
      canal: new MeshPhysicalMaterial({ color: new Color("#c23b48"), roughness: 0.35, emissive: new Color("#5a0d14"), emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }),
      veneer: new MeshPhysicalMaterial({ color: PEARL, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, side: DoubleSide }),
    };
  }, [canal]);
  const veneer = useMemo(() => {
    if (veneerMm === undefined || built === null) { return null; }
    const mesh = createVeneerMesh(scan, tooth, veneerMm, built.crown);
    return mesh === null ? null : meshGeometry(mesh);
  }, [scan, tooth, veneerMm, built]);
  useEffect(() => () => { veneer?.dispose(); }, [veneer]);
  useEffect(() => () => { for (const material of Object.values(materials)) { material.dispose(); } }, [materials]);
  if (built === null) { return null; }
  return <group>
    <mesh geometry={built.crown} material={materials.crown} renderOrder={2} />
    {showRoot && built.root !== null ? <mesh geometry={built.root} material={materials.root} renderOrder={1} /> : null}
    {showRoot && canal && built.canal !== null ? <mesh geometry={built.canal} material={materials.canal} renderOrder={3} /> : null}
    {veneer === null ? null : <mesh geometry={veneer} material={materials.veneer} renderOrder={4} />}
  </group>;
}
