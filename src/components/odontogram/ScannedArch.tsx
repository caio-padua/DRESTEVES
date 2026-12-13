import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, Quaternion, Scene, SRGBColorSpace, Vector3 } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { GINGIVA, UNMARKED, faceCentroids, labelColor, paintFaces } from "@/lib/scan-marking";
import type { MarkJaw, MarkStore } from "@/lib/scan-marking";
import { toothSegmentation } from "@/lib/scan-simulation";
import type { SimJaw, Simulation, ToothSegmentation } from "@/lib/scan-simulation";
import type { PlacedImplant } from "@/lib/implants";
import { implantCrownOpacity, implantSide, implantXray, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { extractArchCrownPositions } from "@/lib/scan-crown";
import { Implant3D } from "./Implant3D";
import { SolidTooth, toBodies, useDisposeBodies } from "./real-tooth";
import type { JawScan, ToothBody } from "./real-tooth";
import { reconstructArch } from "@/lib/tooth-reconstruction";
import type { Group } from "three";
import { gingivaCutFaces, veneerArchMatrix, veneerProfile } from "@/lib/scan-restorations";
import type { TissueView, VeneerProfileId } from "@/lib/scan-restorations";
import { hierarchyVisible } from "@/lib/scan-capture";
import type { ScanMaskCaptureRef } from "@/lib/scan-capture";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { scanPair, validBinaryStl } from "@/lib/exam-catalog";
import { StudioLights, Finish } from "./scene-parts";
import { archCameraDistance } from "@/lib/viewer-navigation";
import { preparedTooth, useScanImplantExit, useScanImplantSeat, useScanVeneer } from "./filled-tooth";

export type Marking = { store: MarkStore; label: number; radius: number; version: number; onPaint: () => void };
type Props = { marking?: Marking; token: string; yaw: number; pitch: number; open: boolean; resetKey: number; reducedMotion: boolean; jaw: string; surface: string; simulation?: Simulation | undefined; onReady: (ready: boolean) => void; hidden?: ReadonlyArray<number>; implants?: Readonly<Record<number, PlacedImplant>>; crownOpen?: boolean; onPickTooth?: (tooth: number) => void; onHoverTooth?: (tooth: number | null) => void; hovered?: number | null; onScan?: (scan: JawScan) => void; tissueView?: TissueView; gumCuts?: Readonly<Record<number, number>>; veneers?: Readonly<Record<number, VeneerProfileId>>; captureRef?: ScanMaskCaptureRef };
type ScanGeometry = { upper: BufferGeometry | null; lower: BufferGeometry | null; center: Vector3; scale: number };

function ScanMesh({ geometry, jaw, surface, marking, simulation, seg, hidden, xray, onPick, tissueView, gumCuts, captureRef }: { geometry: BufferGeometry | null; jaw: MarkJaw; surface: string; marking: Marking | undefined; simulation: Simulation | undefined; seg: ToothSegmentation | null; hidden: ReadonlyArray<number>; xray: boolean; onPick: ((tooth: number) => void) | undefined; tissueView: TissueView; gumCuts: Readonly<Record<number, number>>; captureRef: ScanMaskCaptureRef | undefined }): ReactNode {
  const kept = useRef<Uint32Array | null>(null);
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
    if (tissueView === "gengiva") {
      c.set(simulation?.gumColor ?? "#d9828f");
      for (let f = 0; f < faces; f++) {
        for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
      }
      colors.needsUpdate = true;
      return;
    }
    if (simulation !== undefined && simulation.enabled) {
      const labels = seg?.labels ?? new Uint8Array(faces);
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
  }, [geometry, surface, marking?.version, simulation?.enabled, simulation?.gumLine, simulation?.gumColor, simulation?.toothColor, centroids, jaw, seg, tissueView]);
  const hiddenKey = hidden.join(",");
  const cutFaces = useMemo(() => geometry === null || seg === null ? new Set<number>() : gingivaCutFaces({ geometry, jaw, seg }, gumCuts), [geometry, jaw, seg, gumCuts]);
  useEffect(() => {
    if (geometry === null || marking !== undefined) { return; }
    if (seg === null) { geometry.setIndex(null); kept.current = null; return; }
    const faces: Array<number> = [];
    for (let f = 0; f < seg.faceTooth.length; f++) {
      const tooth = seg.faceTooth[f] ?? 0;
      if (tissueView === "gengiva" && seg.labels[f] !== GINGIVA) { continue; }
      if (tissueView === "dentes" && tooth === 0) { continue; }
      if (!hidden.includes(tooth) && !cutFaces.has(f)) { faces.push(f); }
    }
    const index = new Uint32Array(faces.length * 3);
    faces.forEach((f, i) => { index[i * 3] = f * 3; index[i * 3 + 1] = f * 3 + 1; index[i * 3 + 2] = f * 3 + 2; });
    geometry.setIndex(new BufferAttribute(index, 1));
    kept.current = Uint32Array.from(faces);
  }, [geometry, seg, hiddenKey, marking, tissueView, cutFaces]);
  useEffect(() => {
    const mesh = ref.current;
    const source = mesh === null || seg === null ? null : { geometry: mesh.geometry, matrixWorld: mesh.matrixWorld, updateWorldMatrix: mesh.updateWorldMatrix.bind(mesh), isVisible: () => hierarchyVisible(ref.current), faceTooth: seg.faceTooth };
    if (source !== null && captureRef !== undefined) { captureRef.sources.set(jaw, source); }
    return () => { if (source !== null && captureRef !== undefined && captureRef.sources.get(jaw) === source) { captureRef.sources.delete(jaw); } };
  }, [geometry, seg, jaw, captureRef]);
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
  const colored = painting || tissueView === "gengiva" || (simulation !== undefined && simulation.enabled);
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    const hit = event.faceIndex;
    if (onPick === undefined || seg === null || event.delta > 6 || hit === undefined || hit === null) { return; }
    const face = kept.current === null ? hit : kept.current[hit];
    const tooth = face === undefined ? 0 : seg.faceTooth[face] ?? 0;
    if (tooth > 0) { event.stopPropagation(); onPick(tooth); }
  };
  return <mesh ref={ref} name={`scan-${jaw}`} geometry={geometry} {...(painting ? { onPointerDown: paint, onPointerMove: paint } : { onClick: pick })}><meshPhysicalMaterial key={`${colored ? "colored" : "plain"}-${xray ? "xray" : "solid"}`} vertexColors={colored} color={colored ? "#ffffff" : surface} transparent={xray} opacity={xray ? 0.38 : 1} depthWrite={!xray} roughness={0.46} metalness={0} clearcoat={0.12} clearcoatRoughness={0.32} side={DoubleSide} /></mesh>;
}

const UP = new Vector3(0, 1, 0);

// Opaque original crown over the transparent jaw, preserving every scanned triangle.
function OriginalImplantCrown({ geometry, seg, tooth, color, open, onPick }: { geometry: BufferGeometry; seg: ToothSegmentation; tooth: number; color: string; open: boolean; onPick: ((tooth: number) => void) | undefined }): ReactNode {
  const crown = useMemo(() => {
    const positions = extractArchCrownPositions(geometry.getAttribute("position").array, seg.faceTooth, tooth);
    if (positions === null) { return null; }
    const result = new BufferGeometry();
    result.setAttribute("position", new BufferAttribute(positions, 3));
    result.computeVertexNormals();
    return result;
  }, [geometry, seg, tooth]);
  useEffect(() => () => { crown?.dispose(); }, [crown]);
  if (crown === null) { return null; }
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    if (onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <mesh name={`implant-crown-${String(tooth)}`} geometry={crown} onClick={pick}><meshPhysicalMaterial color={color} roughness={0.2} clearcoat={0.8} clearcoatRoughness={0.14} side={DoubleSide} transparent={open} opacity={implantCrownOpacity(open)} depthWrite={!open} /></mesh>;
}

// An open STL has no complete enamel CEJ: use the reconstructed tooth's reviewed cervical frame.
function ScanSeatedImplant({ scan, body, implant, crownOpen }: { scan: JawScan; body: ToothBody; implant: PlacedImplant; crownOpen: boolean }): ReactNode {
  const { tooth, frame } = body.solid;
  const seat = useScanImplantSeat(scan, tooth, implant.adjustment);
  const exit = useScanImplantExit(scan, tooth, crownOpen && implant.crown ? seat : null);
  const prepared = preparedTooth(scan, tooth, frame);
  if (seat === null || prepared === null) { return null; }
  const turn = new Quaternion().setFromUnitVectors(UP, new Vector3(...seat.axis));
  const emergence = implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null;
  return <group matrixAutoUpdate={false} matrix={veneerArchMatrix(body.matrix, prepared.crown.baseZ)}>
    {crownOpen && implant.crown && exit !== null ? <mesh name="scan-implant-access-exit" position={exit}><sphereGeometry args={[0.22, 16, 12]} /><meshBasicMaterial color="#20b6b0" /></mesh> : null}
    <group name={`scan-implant-seat-${String(tooth)}`} position={seat.platform} quaternion={turn}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} emergence={emergence} {...(crownOpen && implant.crown ? { guideHeightMm: prepared.crown.height + PLATFORM_BELOW_CEJ_MM } : {})} /></group>
  </group>;
}

function VeneerShell({ scan, tooth, profile, color, onPick }: { scan: JawScan; tooth: number; profile: VeneerProfileId; color: string; onPick: ((tooth: number) => void) | undefined }): ReactNode {
  const geometry = useScanVeneer(scan, tooth, veneerProfile(profile).thicknessMm);
  const body = scan.bodies.get(tooth);
  const prepared = body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame);
  if (geometry === null || body === undefined || prepared === null) { return null; }
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    if (onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <group matrixAutoUpdate={false} matrix={veneerArchMatrix(body.matrix, prepared.crown.baseZ)}><mesh name={`lente-${String(tooth)}`} geometry={geometry} onClick={pick}><meshPhysicalMaterial color={color} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh></group>;
}

function JawContent({ geometry, jaw, props }: { geometry: BufferGeometry | null; jaw: SimJaw; props: Props }): ReactNode {
  const sim = props.simulation;
  const gumLine = sim?.gumLine ?? 0.45;
  const seg = useMemo(() => {
    if (geometry === null || props.marking !== undefined) { return null; }
    return toothSegmentation(faceCentroids(geometry.getAttribute("position").array), geometry.getAttribute("normal").array, jaw, gumLine);
  }, [geometry, jaw, gumLine, props.marking]);
  const bodies = useMemo(() => {
    if (geometry === null || seg === null) { return new Map<number, ToothBody>(); }
    return toBodies(reconstructArch(geometry.getAttribute("position").array, seg.faceTooth, seg.sites, jaw === "upper"));
  }, [geometry, seg, jaw]);
  useDisposeBodies(bodies);
  const scan = useMemo(() => geometry === null || seg === null ? null : { jaw, geometry, seg, bodies }, [geometry, seg, jaw, bodies]);
  const { onScan } = props;
  useEffect(() => { if (scan !== null && onScan !== undefined) { onScan(scan); } }, [scan, onScan]);
  const implants = props.implants ?? {};
  const out = props.hidden ?? [];
  const implantIds = Object.keys(implants).map(Number);
  const rebuilt = sim !== undefined && sim.enabled && seg !== null;
  const hiddenFaces = rebuilt ? seg.sites.map((s) => s.tooth) : [...new Set([...out, ...implantIds])];
  const tissueView = props.tissueView ?? "arcada";
  return <>
    <ScanMesh geometry={geometry} jaw={jaw} surface={props.surface} marking={props.marking} simulation={sim} seg={seg} hidden={hiddenFaces} xray={implantXray(implants, jaw, rebuilt && sim.roots)} onPick={props.onPickTooth} tissueView={tissueView} gumCuts={props.gumCuts ?? {}} captureRef={props.captureRef} />
    {rebuilt && tissueView !== "gengiva" ? [...bodies.values()].flatMap((b) => out.includes(b.solid.tooth) || implants[b.solid.tooth] !== undefined ? [] : [<SolidTooth key={b.solid.tooth} body={b} color={sim.toothColor} root={sim.roots} pulp={sim.pulp} highlight={props.hovered === b.solid.tooth} {...(props.onPickTooth === undefined ? {} : { onPick: props.onPickTooth })} {...(props.onHoverTooth === undefined ? {} : { onHover: props.onHoverTooth })} />]) : null}
    {scan === null || tissueView === "gengiva" ? null : Object.entries(props.veneers ?? {}).map(([id, profile]) => {
      const tooth = Number(id);
      if (out.includes(tooth) || implants[tooth] !== undefined) { return null; }
      return <VeneerShell key={id} scan={scan} tooth={tooth} profile={profile} color={sim?.toothColor ?? props.surface} onPick={props.onPickTooth} />;
    })}
    {seg === null || geometry === null || scan === null || tissueView === "gengiva" ? null : seg.sites.map((site) => {
      const implant = implants[site.tooth];
      const body = bodies.get(site.tooth);
      if (implant === undefined || body === undefined) { return null; }
      return <group key={site.tooth}>
        {implant.crown ? <OriginalImplantCrown geometry={geometry} seg={seg} tooth={site.tooth} color={sim?.toothColor ?? props.surface} open={props.crownOpen ?? false} onPick={props.onPickTooth} /> : null}
        <ScanSeatedImplant scan={scan} body={body} implant={implant} crownOpen={props.crownOpen ?? false} />
      </group>;
    })}
  </>;
}

function Meshes({ geometries, props }: { geometries: ScanGeometry; props: Props }): ReactNode {
  const turn = useRef<Group>(null);
  const top = useRef<Group>(null);
  const bottom = useRef<Group>(null);
  useEffect(() => { props.onReady(true); return () => { props.onReady(false); }; }, [props.onReady]);
  useFrame((state, delta) => {
    if (turn.current !== null) {
      turn.current.rotation.y = MathUtils.degToRad(props.yaw);
      turn.current.rotation.x = MathUtils.degToRad(props.pitch);
    }
    if (turn.current !== null) { state.gl.domElement.dataset["scanYaw"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.y))); state.gl.domElement.dataset["scanPitch"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.x))); }
    if (top.current !== null) { top.current.position.y = MathUtils.damp(top.current.position.y, props.open ? 2.2 : 0, 6, delta); }
    if (bottom.current !== null) { bottom.current.position.y = MathUtils.damp(bottom.current.position.y, props.open ? -2.2 : 0, 6, delta); }
    const upperTarget = props.open ? 2.2 : 0;
    const lowerTarget = props.open ? -2.2 : 0;
    if ((top.current !== null && Math.abs(top.current.position.y - upperTarget) > 0.001) || (bottom.current !== null && Math.abs(bottom.current.position.y - lowerTarget) > 0.001)) { state.invalidate(); }
  });

  const offset: [number, number, number] = [-geometries.center.x, -geometries.center.y, -geometries.center.z];
  return <group ref={turn}>
    <group ref={top} visible={props.jaw !== "lower"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><JawContent geometry={geometries.upper} jaw="upper" props={props} /></group></group></group>
    <group ref={bottom} visible={props.jaw !== "upper"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><JawContent geometry={geometries.lower} jaw="lower" props={props} /></group></group></group>
  </group>;
}

function ResponsiveCamera({ resetKey }: { resetKey: number }): ReactNode {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    camera.position.set(0, 2, archCameraDistance(size.width, size.height, 27, 36));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, resetKey, invalidate]);
  useFrame(({ gl }) => { gl.domElement.dataset["cameraZ"] = String(camera.position.z); });
  return null;
}

// Second image sent to the painter: one flat colour per delimited FDI tooth, grey gingiva.
function MaskCapture({ captureRef }: { captureRef: ScanMaskCaptureRef | undefined }): ReactNode {
  const { gl, scene, camera, invalidate } = useThree();
  useEffect(() => {
    const capture = (): string | null => {
      if (captureRef === undefined) { return null; }
      const temporaryScene = new Scene();
      temporaryScene.background = new Color("#000000");
      const disposables: Array<{ geometry: BufferGeometry; material: MeshBasicMaterial }> = [];
      for (const jaw of ["upper", "lower"]) {
        const source = captureRef.sources.get(jaw);
        if (source === undefined || !source.isVisible()) { continue; }
        source.updateWorldMatrix(true, false);
        const geometry = source.geometry.clone();
        const colors = new Float32Array(geometry.getAttribute("position").count * 3);
        const color = new Color();
        for (let vertex = 0; vertex < geometry.getAttribute("position").count; vertex += 1) {
          const tooth = source.faceTooth[Math.floor(vertex / 3)] ?? 0;
          if (tooth === 0) { color.set("#666666"); } else { color.setHSL(((tooth * 47) % 360) / 360, 0.8, 0.58); }
          colors[vertex * 3] = color.r;
          colors[vertex * 3 + 1] = color.g;
          colors[vertex * 3 + 2] = color.b;
        }
        geometry.setAttribute("color", new BufferAttribute(colors, 3));
        const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
        const mesh = new Mesh(geometry, material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(source.matrixWorld);
        mesh.frustumCulled = false;
        temporaryScene.add(mesh);
        disposables.push({ geometry, material });
      }
      if (disposables.length === 0) { return null; }
      gl.render(temporaryScene, camera);
      const image = gl.domElement.toDataURL("image/png");
      gl.render(scene, camera);
      invalidate();
      for (const item of disposables) { item.geometry.dispose(); item.material.dispose(); }
      return image;
    };
    if (captureRef !== undefined) { captureRef.current = capture; }
    return () => { if (captureRef !== undefined && captureRef.current === capture) { captureRef.current = null; } };
  }, [gl, scene, camera, captureRef, invalidate]);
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
  return <Canvas frameloop="demand" camera={{ position: [0, 2, 27], fov: 36 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} onContextMenu={(e) => { e.preventDefault(); }}><ResponsiveCamera resetKey={props.resetKey} /><StudioLights /><Meshes geometries={geometries} props={props} /><MaskCapture captureRef={props.captureRef} /><OrbitControls key={props.resetKey} enablePan={false} enableRotate={false} enableDamping={false} zoomSpeed={0.6} minDistance={12} maxDistance={90} /><Finish /></Canvas>;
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
