import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, Color, DoubleSide, Float32BufferAttribute, MathUtils, SRGBColorSpace, Vector3 } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { GINGIVA, UNMARKED, faceCentroids, labelColor, paintFaces } from "@/lib/scan-marking";
import type { MarkJaw, MarkStore } from "@/lib/scan-marking";
import { rootPlacements, simulateLabels } from "@/lib/scan-simulation";
import type { SimJaw, Simulation } from "@/lib/scan-simulation";
import type { BufferGeometry, Group, Mesh } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { scanPair, validBinaryStl } from "@/lib/exam-catalog";
import { StudioLights, Finish } from "./scene-parts";

export type Marking = { store: MarkStore; label: number; radius: number; version: number; onPaint: () => void };
type Props = { marking?: Marking; token: string; yaw: number; pitch: number; open: boolean; freeOrbit: boolean; resetKey: number; reducedMotion: boolean; jaw: string; surface: string; simulation?: Simulation | undefined; onReady: (ready: boolean) => void };
type ScanGeometry = { upper: BufferGeometry | null; lower: BufferGeometry | null; center: Vector3; scale: number };

function ScanMesh({ geometry, jaw, surface, marking, simulation }: { geometry: BufferGeometry | null; jaw: MarkJaw; surface: string; marking: Marking | undefined; simulation: Simulation | undefined }): ReactNode {
  const ref = useRef<Mesh>(null);
  const colorRef = useRef<Float32BufferAttribute | null>(null);
  const centroids = useMemo(() => geometry === null ? null : faceCentroids(geometry.getAttribute("position").array), [geometry]);
  const tint = (labels: Uint8Array, colors: Float32BufferAttribute, faces: Iterable<number>): void => {
    const base = new Color(surface);
    const c = new Color();
    for (const f of faces) {
      const rgb = labelColor(labels[f] ?? 0);
      if (rgb === null) { c.copy(base); } else { c.setRGB(rgb[0], rgb[1], rgb[2], SRGBColorSpace); }
      for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
    }
    colors.needsUpdate = true;
  };
  const labelsFor = (): Uint8Array | null => {
    if (geometry === null || marking === undefined) { return null; }
    const faces = geometry.getAttribute("position").count / 3;
    const existing = marking.store[jaw];
    if (existing?.length === faces) { return existing; }
    const fresh = new Uint8Array(faces);
    marking.store[jaw] = fresh;
    return fresh;
  };
  useEffect(() => {
    if (geometry === null || centroids === null) { return; }
    const faces = centroids.length / 3;
    const colors = new Float32BufferAttribute(new Float32Array(faces * 9), 3);
    geometry.setAttribute("color", colors);
    colorRef.current = colors;
    const c = new Color();
    if (marking !== undefined) {
      const labels = labelsFor();
      if (labels !== null) { tint(labels, colors, labels.keys()); }
      return;
    }
    if (simulation !== undefined && simulation.enabled) {
      const labels = simulateLabels(centroids, geometry.getAttribute("normal").array, jaw, simulation.gumLine);
      const gum = new Color(simulation.gumColor);
      const tooth = new Color(simulation.toothColor);
      for (let f = 0; f < faces; f++) {
        c.copy((labels[f] ?? UNMARKED) === GINGIVA ? gum : tooth);
        for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
      }
      colors.needsUpdate = true;
      return;
    }
    const base = new Color(surface);
    for (let f = 0; f < faces; f++) {
      c.copy(base);
      for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
    }
    colors.needsUpdate = true;
  }, [geometry, surface, marking?.version, simulation?.enabled, simulation?.gumLine, simulation?.gumColor, simulation?.toothColor, centroids, jaw]);
  if (geometry === null) { return null; }
  const paint = (event: ThreeEvent<PointerEvent>): void => {
    const labels = labelsFor();
    if (marking === undefined || labels === null || centroids === null || ref.current === null || event.buttons !== 1) { return; }
    event.stopPropagation();
    const local = ref.current.worldToLocal(event.point.clone());
    const changed = paintFaces(centroids, labels, [local.x, local.y, local.z], marking.radius, marking.label);
    const colors = colorRef.current;
    if (changed.length > 0 && colors !== null) { tint(labels, colors, changed); marking.onPaint(); }
  };
  const painting = marking !== undefined;
  const colored = painting || (simulation !== undefined && simulation.enabled);
  const xray = simulation !== undefined && simulation.enabled && simulation.roots;
  return <mesh ref={ref} geometry={geometry} {...(painting ? { onPointerDown: paint, onPointerMove: paint } : {})}><meshPhysicalMaterial key={`${colored ? "colored" : "plain"}-${xray ? "xray" : "solid"}`} vertexColors={colored} color={colored ? "#ffffff" : surface} transparent={xray} opacity={xray ? 0.42 : 1} roughness={0.46} metalness={0} clearcoat={0.12} clearcoatRoughness={0.32} side={DoubleSide} /></mesh>;
}

function Roots({ geometry, jaw, gumLine }: { geometry: BufferGeometry | null; jaw: SimJaw; gumLine: number }): ReactNode {
  const places = useMemo(() => geometry === null ? [] : rootPlacements(faceCentroids(geometry.getAttribute("position").array), geometry.getAttribute("normal").array, jaw, gumLine), [geometry, jaw, gumLine]);
  if (places.length === 0) { return null; }
  const dir = jaw === "upper" ? 1 : -1;
  return <group>{places.map((p, i) => <group key={`${String(p.tooth)}-${String(i)}`} position={p.position} rotation={[0, 0, p.theta]}><group rotation={[0, dir * 0.16 + p.tilt, 0]}><mesh position={[0, 0, (dir * p.length) / 2]} rotation={[(dir * Math.PI) / 2, 0, 0]} renderOrder={3}><coneGeometry args={[p.radius, p.length, 20, 1]} /><meshStandardMaterial color="#f0c86a" roughness={0.4} transparent opacity={0.9} depthTest={false} depthWrite={false} /></mesh></group></group>)}</group>;
}

function Meshes({ geometries, props }: { geometries: ScanGeometry; props: Props }): ReactNode {
  const turn = useRef<Group>(null);
  const top = useRef<Group>(null);
  const bottom = useRef<Group>(null);
  useEffect(() => { props.onReady(true); return () => { props.onReady(false); }; }, [props.onReady]);
  useFrame((state, delta) => {
    if (turn.current !== null) {
      turn.current.rotation.y = props.reducedMotion ? MathUtils.degToRad(props.yaw) : MathUtils.damp(turn.current.rotation.y, MathUtils.degToRad(props.yaw), 8, delta);
      turn.current.rotation.x = props.reducedMotion ? MathUtils.degToRad(props.pitch) : MathUtils.damp(turn.current.rotation.x, MathUtils.degToRad(props.pitch), 8, delta);
    }
    if (turn.current !== null) { state.gl.domElement.dataset["scanYaw"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.y))); state.gl.domElement.dataset["scanPitch"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.x))); }
    if (top.current !== null) { top.current.position.y = MathUtils.damp(top.current.position.y, props.open ? 2.2 : 0, 6, delta); }
    if (bottom.current !== null) { bottom.current.position.y = MathUtils.damp(bottom.current.position.y, props.open ? -2.2 : 0, 6, delta); }
  });

  const offset: [number, number, number] = [-geometries.center.x, -geometries.center.y, -geometries.center.z];
  const sim = props.simulation;
  return <group ref={turn}>
    <group ref={top} visible={props.jaw !== "lower"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><ScanMesh geometry={geometries.upper} jaw="upper" surface={props.surface} marking={props.marking} simulation={sim} />{sim !== undefined && sim.enabled && sim.roots ? <Roots geometry={geometries.upper} jaw="upper" gumLine={sim.gumLine} /> : null}</group></group></group>
    <group ref={bottom} visible={props.jaw !== "upper"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><ScanMesh geometry={geometries.lower} jaw="lower" surface={props.surface} marking={props.marking} simulation={sim} />{sim !== undefined && sim.enabled && sim.roots ? <Roots geometry={geometries.lower} jaw="lower" gumLine={sim.gumLine} /> : null}</group></group></group>
  </group>;
}

function ResponsiveCamera(): ReactNode {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    camera.position.set(0, 2, Math.max(27, 9 / (Math.tan(Math.PI / 10) * aspect)));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

function ScanCanvas({ props, buffers }: { props: Props; buffers: { upper: ArrayBuffer | null; lower: ArrayBuffer | null } }): ReactNode {
  const geometries = useMemo(() => {
    const parse = (b: ArrayBuffer | null): BufferGeometry | null => {
      if (b === null) { return null; }
      if (!validBinaryStl(b) && !new TextDecoder().decode(b.slice(0, 80)).trim().startsWith("solid")) { throw new Error("O arquivo STL está incompleto."); }
      const g = new STLLoader().parse(b);
      g.computeVertexNormals();
      g.computeBoundingBox();
      return g;
    };
    const upper = parse(buffers.upper);
    const lower = parse(buffers.lower);
    const box = new Box3();
    for (const g of [upper, lower]) { if (g?.boundingBox !== null && g?.boundingBox !== undefined) { box.union(g.boundingBox); } }
    const size = box.getSize(new Vector3());
    return { upper, lower, center: box.getCenter(new Vector3()), scale: 13 / Math.max(size.x, size.y, size.z, 1) };
  }, [buffers]);
  useEffect(() => () => { geometries.upper?.dispose(); geometries.lower?.dispose(); }, [geometries]);
  return <Canvas camera={{ position: [0, 2, 27], fov: 36 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} onContextMenu={(e) => { e.preventDefault(); }}><ResponsiveCamera /><StudioLights /><Meshes geometries={geometries} props={props} /><OrbitControls key={props.resetKey} enablePan={false} enableRotate={props.freeOrbit && props.marking === undefined} enableDamping dampingFactor={0.06} zoomSpeed={0.6} minDistance={12} maxDistance={90} /><Finish /></Canvas>;
}

function LoadedScan(props: Props): ReactNode {
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const { data } = useSuspenseQuery({ queryKey: ["exams", props.token], queryFn: () => list({ data: { token: props.token } }) });
  const pair = scanPair(data.exams);
  const load = async (id: string | undefined): Promise<ArrayBuffer | null> => {
      if (id === undefined) { return null; }
      const signed = await fileUrl({ data: { token: props.token, examId: id, download: false } });
      const response = await fetch(signed.url);
      if (!response.ok) { throw new Error("Não foi possível carregar a arcada. Reabra o exame."); }
      return response.arrayBuffer();
    };
  const { data: buffers } = useSuspenseQuery({ queryKey: ["scan-buffers", props.token, pair.upper?.id, pair.lower?.id], queryFn: async () => {
    return { upper: await load(pair.upper?.id), lower: await load(pair.lower?.id) };
  }, staleTime: Infinity, gcTime: 0 });
  if (buffers.upper === null && buffers.lower === null) { return <span className="pax-hint">Envie as arcadas superior e inferior na central de exames.</span>; }
  return <ScanCanvas props={props} buffers={buffers} />;
}

export default function ScannedArch(props: Props): ReactNode {
  return <Suspense fallback={<span role="status" className="pax-hint">Carregando seu escaneamento 3D…</span>}><LoadedScan {...props} /></Suspense>;
}
