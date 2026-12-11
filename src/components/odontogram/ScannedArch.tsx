import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, DoubleSide, MathUtils, Vector3 } from "three";
import type { BufferGeometry, Group } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { scanPair, validBinaryStl } from "@/lib/exam-catalog";
import { StudioLights, Finish } from "./scene-parts";

type Props = { token: string; yaw: number; pitch: number; open: boolean; freeOrbit: boolean; resetKey: number; reducedMotion: boolean; jaw: string; surface: string; onReady: (ready: boolean) => void };
type ScanGeometry = { upper: BufferGeometry | null; lower: BufferGeometry | null; center: Vector3; scale: number };

const mesh = (geometry: BufferGeometry | null, color: string): ReactNode => geometry === null ? null : <mesh geometry={geometry}><meshPhysicalMaterial color={color} roughness={0.46} metalness={0} clearcoat={0.12} clearcoatRoughness={0.32} side={DoubleSide} /></mesh>;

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
  return <group ref={turn}>
    <group ref={top} visible={props.jaw !== "lower"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}>{mesh(geometries.upper, props.surface)}</group></group></group>
    <group ref={bottom} visible={props.jaw !== "upper"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}>{mesh(geometries.lower, props.surface)}</group></group></group>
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
  return <Canvas camera={{ position: [0, 2, 27], fov: 36 }} dpr={[1, 2]} gl={{ alpha: true, antialias: false }} onContextMenu={(e) => { e.preventDefault(); }}><ResponsiveCamera /><StudioLights /><Meshes geometries={geometries} props={props} /><OrbitControls key={props.resetKey} enablePan={false} enableRotate={props.freeOrbit} enableDamping dampingFactor={0.06} zoomSpeed={0.6} minDistance={12} maxDistance={90} /><Finish /></Canvas>;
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
