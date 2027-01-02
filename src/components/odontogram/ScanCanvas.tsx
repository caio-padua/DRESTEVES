import { WearMark } from "./WearMark";
import { ProposedPiece } from "./ProposedPiece";
import { CaptureMark } from "./CaptureMark";
import { useCapture } from "@/lib/oral-scan-store";
import { setCrownAnchor, crownSite } from "./anatomical-proposal";
import { RawComparison } from "./RawComparison";
import { SeatPulse } from "./ScanFeedback";
import type { SeatFeedback } from "./ScanFeedback";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, BufferAttribute, BufferGeometry, Camera, Color, DoubleSide, WebGLRenderTarget, Float32BufferAttribute, MathUtils, Matrix4, Mesh, MeshBasicMaterial, Scene, TOUCH, SRGBColorSpace, Vector3 } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { GINGIVA, faceCentroids, labelColor, paintFaces } from "@/lib/scan-marking";
import type { MarkJaw, MarkStore } from "@/lib/scan-marking";
import { useArchCompilation } from "./use-arch-compilation";
import { editableFaces, reviewedFaces, scanReview, setReviewedFaces } from "@/lib/tissue-review";
import { addVotes, shadeSaturation, votesToMarks } from "@/lib/tissue-projection";
import { isFdi } from "@/lib/arch-split";
import { cleanSpeckle, projectPaint, settleCervical } from "@/lib/painted-tissue";
import type { ViewCamera } from "@/lib/tissue-projection";
import { fitBox, PAINT_SIZE } from "@/lib/paint-frame";
import { ScanLayer } from "./ScanLayer";
import { warmAnatomicalCrown, PlannedFixture, referenceSeat } from "./DesignCrown";
import type { ArchCompilation } from "@/lib/arch-compiler";
import type { SimJaw, Simulation } from "@/lib/scan-simulation";
import type { PlacedImplant } from "@/lib/implants";
import { implantXray } from "@/lib/implant-placement";
import { toBodies, useDisposeBodies } from "./real-tooth";
import type { JawScan, ToothBody } from "./real-tooth";
import { toothFrame } from "@/lib/tooth-reconstruction";
import type { Group } from "three";
import { gingivaCutFaces, veneerArchMatrix, veneerProfile } from "@/lib/scan-restorations";
import type { TissueView, VeneerProfileId } from "@/lib/scan-restorations";
import { captureSurfaces } from "@/lib/scan-capture";
import type { PaintedView, ProjectionResult, ScanFrames, ScanMaskCaptureRef, ScanMaskSource } from "@/lib/scan-capture";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { validBinaryStl } from "@/lib/exam-catalog";
import { StudioLights, Finish } from "./scene-parts";
import { archCameraDistance } from "@/lib/viewer-navigation";
import { readDraft } from "./piece-state";
import type { DraftBook } from "./piece-state";
import type { VeneerReform } from "@/lib/veneer-reform";
import { useDesignedLens, useLensGeometry } from "./reformed-lens";
import { warmScan, useScanImplantSeat } from "./filled-tooth";
import type { ReadyPaint } from "../paint/painted-mouth";

export type Marking = { store: MarkStore; label: number; radius: number; version: number; onPaint: () => void };
export type Props = { pieceTones?: Partial<Record<SimJaw, ReadonlyMap<number, Uint8Array>>> | undefined; paint?: ReadyPaint | null | undefined; pieces?: Partial<Record<SimJaw, ReadonlyMap<number, Float32Array>>> | undefined; pieceColor?: string | undefined; frame?: number | undefined; screen?: string; onLogged?: (state: "gravado" | "igual" | "falhou") => void; drafts?: DraftBook; split?: number | undefined; feedback?: SeatFeedback | undefined; landmarks?: boolean; onHoverLandmark?: (name: string | null) => void; selected?: number | null; natural?: boolean; showPulp?: boolean; gumXray?: boolean; implantMode?: boolean; anchorTooth?: number | null; onAnchor?: (id: number) => void; marking?: Marking; token: string; yaw: number; pitch: number; open: boolean; resetKey: number; reducedMotion: boolean; jaw: string; surface: string; simulation?: Simulation | undefined; onReady: (ready: boolean) => void; hidden?: ReadonlyArray<number>; implants?: Readonly<Record<number, PlacedImplant>>; crownOpen?: boolean; onPickTooth?: (tooth: number) => void; onHoverTooth?: (tooth: number | null) => void; hovered?: number | null; onScan?: (scan: JawScan) => void; onReleaseScan?: (scan: JawScan) => void; tissueView?: TissueView; gumCuts?: Readonly<Record<number, number>>; veneers?: Readonly<Record<number, VeneerProfileId>>; captureRef?: ScanMaskCaptureRef; tissueVersion?: number };
const reviewKeys = new WeakMap<BufferGeometry, string>();
type ScanGeometry = { upper: BufferGeometry | null; lower: BufferGeometry | null; center: Vector3; scale: number };

function MarkingMesh({ geometry, jaw, marking, surface }: { geometry: BufferGeometry; jaw: MarkJaw; marking: Marking; surface: string }): ReactNode {
  const ref = useRef<Mesh>(null);
  const centers = useMemo((): Float32Array => faceCentroids(geometry.getAttribute("position").array), [geometry]);
  const display = useMemo((): BufferGeometry => geometry.clone(), [geometry]);
  useEffect((): () => void => (): void => { display.dispose(); }, [display]);
  const labels = useMemo((): Uint8Array => {
    const fresh = editableFaces(reviewKeys.get(geometry), centers.length / 3);
    marking.store[jaw] = fresh; return fresh;
  }, [marking.store, jaw, centers, geometry]);
  const color = useMemo((): Float32BufferAttribute => new Float32BufferAttribute(new Float32Array(centers.length * 3), 3), [centers]);
  const tint = (faces: Iterable<number>): void => {
    const c = new Color();
    for (const face of faces) {
      const rgb = labelColor(labels[face] ?? 0);
      if (rgb === null) { c.set(surface); } else { c.setRGB(rgb[0], rgb[1], rgb[2], SRGBColorSpace); }
      for (let i = 0; i < 3; i += 1) { color.setXYZ(face * 3 + i, c.r, c.g, c.b); }
    }
    color.needsUpdate = true;
  };
  useEffect((): void => { display.setAttribute("color", color); tint(labels.keys()); }, [display, labels, surface, color, marking.version]);
  const paint = (event: ThreeEvent<PointerEvent>): void => {
    if (ref.current === null || event.buttons !== 1) { return; }
    event.stopPropagation();
    const p = ref.current.worldToLocal(event.point.clone());
    const changed = paintFaces(centers, labels, [p.x, p.y, p.z], marking.radius, marking.label);
    if (changed.length > 0) { tint(changed); marking.onPaint(); }
  };
  return <mesh ref={ref} geometry={display} onPointerDown={paint} onPointerMove={paint}><meshPhysicalMaterial vertexColors side={DoubleSide} /></mesh>;
}

function ScanSeatedImplant({ scan, body, implant, open, onPick }: { scan: JawScan; body: ToothBody; implant: PlacedImplant; open: boolean; onPick: Props["onPickTooth"] }): ReactNode {
  const tooth = body.solid.tooth;
  const seat = useScanImplantSeat(scan, tooth, implant.adjustment);
  const baseZ = scan.seats?.get(tooth)?.baseZ;
  return seat === null || baseZ === undefined ? null : <group matrixAutoUpdate={false} matrix={veneerArchMatrix(body.matrix, baseZ)}>
    <PlannedFixture scan={scan} tooth={tooth} seat={seat} implant={implant} open={open} onPick={onPick} />
  </group>;
}

function VeneerShell({ scan, tooth, profile, color, onPick, design }: { design: VeneerReform; scan: JawScan; tooth: number; profile: VeneerProfileId; color: string; onPick: ((tooth: number) => void) | undefined }): ReactNode {
  const lens = useDesignedLens(scan, tooth, veneerProfile(profile).thicknessMm, design);
  const geometry = useLensGeometry(lens);
  if (geometry === null || !lens) { return null; }
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    if (onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <group matrixAutoUpdate={false} matrix={lens.toArch}><mesh name={`lente-${String(tooth)}`} geometry={geometry} onClick={pick}><meshPhysicalMaterial color={color} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh></group>;
}

const EMPTY_CUTS: Readonly<Record<number, number>> = {};

export function CompiledJaw({ geometry, data, jaw, props, tissue }: { geometry: BufferGeometry; data: ArchCompilation; jaw: SimJaw; props: Props; tissue?: ReadonlyMap<number, Uint8Array> | undefined }): ReactNode {
  const bodies = useMemo((): Map<number, ToothBody> => toBodies(data.solids), [data]);
  const capture = useCapture();
  useDisposeBodies(bodies);
  const scan = useMemo((): JawScan => ({ reviewed: data.reviewed === true, jaw, geometry, inspections: data.inspections, seg: data.seg, bodies, seats: data.seats, planningSites: data.sites, surfaces: new Map(data.parts.map((part): [number, Float32Array] => [part.label, part.positions])) }), [geometry, data, bodies, jaw]);
  useEffect((): () => void => {
    props.onScan?.(scan);
    const stop = warmScan(scan);
    return (): void => { stop(); props.onReleaseScan?.(scan); };
  }, [scan, props.onScan, props.onReleaseScan]);
  const intent = props.implantMode === true ? props.hovered ?? props.selected : props.selected;
  useEffect((): (()=>void) => {
    if (intent === undefined || intent === null || (intent < 30) !== (jaw === "upper")) {return ():void=>{};}
    const timer = setTimeout(():void=>{warmAnatomicalCrown(scan,intent);}, 100);
    return ():void=>{clearTimeout(timer);};
  },[intent,scan,jaw]);
  const [, refreshAnchor] = useState(0);
  const cuts = props.gumCuts ?? EMPTY_CUTS;
  const removed = useMemo((): Set<number> => Object.values(cuts).some((v): boolean => v > 0) ? gingivaCutFaces(scan, cuts) : new Set<number>(), [scan, cuts]);
  const sim = props.simulation;
  const implants = props.implants ?? {};
  const natural = props.natural ?? true;
  const gumTransparent = props.gumXray === true || implantXray(implants, jaw, sim?.roots ?? false);
  const view = props.tissueView ?? "arcada";
  const out = props.hidden ?? [];
  const anchor = props.anchorTooth;
  const canAnchor = anchor !== null && anchor !== undefined && data.sites.some((s): boolean => s.tooth === anchor && !bodies.has(anchor));
  const setAnchor = (point: [number, number, number]): void => {
    if (!canAnchor || anchor === null || anchor === undefined) { return; }
    if (geometry.boundingBox === null) { geometry.computeBoundingBox(); }
    const center = geometry.boundingBox?.getCenter(new Vector3());
    const theta = Math.atan2(point[1] - (center?.y ?? 0), point[0] - (center?.x ?? 0));
    setCrownAnchor(scan, { tooth: anchor, origin: point, theta, source: "gap" });
    refreshAnchor((rev):number=>rev+1);
    props.onAnchor?.(anchor);
  };
  return <>
    {data.parts.map((part): ReactNode => {
      const id = part.label;
      const isTooth = id > GINGIVA;
      const body = bodies.get(id);
      const pulp = isTooth && body !== undefined && (sim?.pulp === true || (props.selected === id && props.showPulp === true));
      const piece = props.pieces?.[jaw]?.get(id);
      const shown = isTooth ? view !== "gengiva" && !out.includes(id) && implants[id] === undefined : view !== "dentes" && (view !== "gengiva" || id === GINGIVA);
      // A planned piece stands in the place of its tooth: the same surface, brought to the line.
      const visible = shown && piece === undefined;
      const tint = natural ? (id === GINGIVA ? sim?.gumColor ?? "#d9828f" : isTooth ? sim?.toothColor ?? "#f8f6f0" : props.surface) : props.surface;
      const inspection = data.inspections.get(id);
      return <SeatPulse key={id} feedback={props.feedback?.tooth === id ? props.feedback : undefined} direction={jaw === "upper" ? -1 : 1}>
        {visible && props.landmarks === true && ((props.selected === null || props.selected === undefined) || props.selected === id) ? inspection?.markers.map((m, i): ReactNode =>
          <mesh key={i} name={id + " · " + m.name} position={m.point} onPointerOver={(e): void => { e.stopPropagation(); props.onHoverLandmark?.(id + " · " + m.name); }} onPointerOut={(): void => props.onHoverLandmark?.(null)} onClick={(e): void => { e.stopPropagation(); props.onHoverLandmark?.(id + " · " + m.name); }}><sphereGeometry args={[0.32, 10, 8]} /><meshBasicMaterial color="#674615" /></mesh>) : null}
        {visible && props.landmarks === true && inspection?.wear !== undefined ? <WearMark tooth={id} wear={inspection.wear} onHover={props.onHoverLandmark} /> : null}
        {visible && isTooth && props.landmarks === true && capture !== null ? <CaptureMark tooth={id} packet={capture} positions={part.positions} onHover={props.onHoverLandmark} /> : null}
        {shown && piece !== undefined ? <ProposedPiece tooth={id} jaw={jaw} positions={piece} gum={!isTooth} tissue={tissue?.get(id)} tone={props.pieceTones?.[jaw]?.get(id)} gumColor={sim?.gumColor ?? "#d9828f"} color={props.pieceColor ?? sim?.toothColor ?? "#f2ead8"} onPick={props.onPickTooth} /> : null}
        <ScanLayer tissue={natural ? tissue?.get(id) : undefined} gumColor={sim?.gumColor ?? "#d9828f"} toothColor={sim?.toothColor ?? "#f8f6f0"} reviewed={reviewedFaces(reviewKeys.get(geometry))} part={part} jaw={jaw} color={tint} natural={natural} visible={visible} translucent={id === GINGIVA ? gumTransparent : pulp}
          selected={props.selected === id} cuts={removed} capture={props.captureRef} onPick={props.onPickTooth} onHover={props.onHoverTooth} onAnchor={canAnchor ? setAnchor : undefined} />
        {visible && body !== undefined && (pulp || sim?.roots === true) ? <group matrixAutoUpdate={false} matrix={body.matrix}>
          {pulp ? <mesh name="polpa-de-referencia" geometry={body.pulp}><meshStandardMaterial color="#b84256" /></mesh> : null}
          {sim?.roots === true ? <mesh geometry={body.full}><meshPhysicalMaterial color="#d1b694" transparent opacity={0.22} depthWrite={false} /></mesh> : null}
        </group> : null}
      </SeatPulse>;
    })}
    {view === "gengiva" ? null : Object.entries(props.veneers ?? {}).map(([id, profile]): ReactNode | null => {
      const tooth = Number(id);
      return !bodies.has(tooth) || out.includes(tooth) || implants[tooth] !== undefined ? null : <VeneerShell design={readDraft(props.drafts,scan,tooth,profile).design} key={tooth} scan={scan} tooth={tooth} profile={profile} color={sim?.toothColor ?? "#f8f6f0"} onPick={props.onPickTooth} />;
    })}
    {view === "gengiva" ? null : data.sites.map((s): ReactNode | null => {
      const site = crownSite(scan,s.tooth) ?? s;
      const implant = implants[s.tooth]; const body = bodies.get(s.tooth);
      if (body !== undefined) { return implant === undefined ? null : <SeatPulse key={s.tooth} feedback={props.feedback?.tooth === s.tooth ? props.feedback : undefined} direction={jaw === "upper" ? -1 : 1}><ScanSeatedImplant scan={scan} body={body} implant={implant} open={props.crownOpen ?? false} onPick={props.onPickTooth} /></SeatPulse>; }
      if (site.origin === null || (implant === undefined && props.implantMode !== true)) { return null; }
      const frame = toothFrame(site.origin, site.theta, jaw === "upper");
      const matrix = new Matrix4().makeBasis(new Vector3(...frame.x), new Vector3(...frame.y), new Vector3(...frame.z)).setPosition(...site.origin);
      return <group key={s.tooth} matrixAutoUpdate={false} matrix={matrix}><SeatPulse feedback={props.feedback?.tooth === s.tooth ? props.feedback : undefined} direction={1}>
        {implant === undefined ? <mesh name={`sitio-${String(s.tooth)}`} onClick={(e): void => { if (e.delta <= 6) { e.stopPropagation(); props.onPickTooth?.(s.tooth); } }}><sphereGeometry args={[1.25, 16, 12]} /><meshStandardMaterial color="#bc9356" /></mesh> :
          <PlannedFixture scan={scan} tooth={s.tooth} seat={referenceSeat(s.tooth, implant)} implant={implant} open={props.crownOpen ?? false} onPick={props.onPickTooth} />}
      </SeatPulse></group>;
    })}
  </>;
}

export function JawContent({ geometry, jaw, props, tissue, onCompiled }: { geometry: BufferGeometry | null; jaw: SimJaw; props: Props; tissue?: ReadonlyMap<number, Uint8Array> | undefined; onCompiled?: (jaw: SimJaw, data: ArchCompilation) => void }): ReactNode {
  const compiled = useArchCompilation(props.marking === undefined ? geometry : null, jaw, props.simulation?.gumLine ?? 0.45, geometry === null ? undefined : reviewedFaces(reviewKeys.get(geometry)));
  useEffect((): void => { if (compiled !== null) { onCompiled?.(jaw, compiled); } }, [compiled, jaw, onCompiled]);
  if (geometry === null) { return null; }
  if (props.marking !== undefined) { return <MarkingMesh geometry={geometry} marking={props.marking} jaw={jaw} surface={props.surface} />; }
  if (compiled === null) { return null; }
  return <CompiledJaw geometry={geometry} jaw={jaw} data={compiled} props={props} tissue={tissue} />;
}

function Meshes({ geometries, props }: { geometries: ScanGeometry; props: Props }): ReactNode {
  const upperFrame = useRef<Group>(null); const lowerFrame = useRef<Group>(null);
  const turn = useRef<Group>(null);
  const top = useRef<Group>(null);
  const bottom = useRef<Group>(null);
  const [compiled, setCompiled] = useState<Partial<Record<SimJaw, ArchCompilation>>>({});
  const onCompiled = useCallback((jaw: SimJaw, data: ArchCompilation): void => { setCompiled((all) => (all[jaw] === data ? all : { ...all, [jaw]: data })); }, []);
  const [, setMarked] = useState(0);
  const paint = props.paint ?? null;
  // The saved AI painting is taken to the triangles exactly as the Odontograma does after painting: its gum, tooth and cervical marks
  // go to the engine as reviewed tissue, and the engine separates and fills again with them. Both arches are seen together, as the cameras saw them.
  useEffect((): (() => void) => {
    if (paint === null) { return (): void => {}; }
    const jaws = (["upper", "lower"] as const).flatMap((name): Array<{ name: SimJaw; geometry: BufferGeometry; data: ArchCompilation | undefined; key: string | undefined }> => {
      const geometry = geometries[name];
      return geometry === null ? [] : [{ name, geometry, data: compiled[name], key: reviewKeys.get(geometry) }];
    });
    if (jaws.length === 0 || jaws.some((jaw): boolean => jaw.data === undefined || jaw.key === undefined) || jaws.every((jaw): boolean => reviewedFaces(jaw.key) !== undefined)) { return (): void => {}; }
    const timer = setTimeout((): void => {
      const inputs: Partial<Record<SimJaw, { positions: Float32Array; auto: Uint8Array }>> = {};
      for (const jaw of jaws) {
        const positions = Float32Array.from(jaw.geometry.getAttribute("position").array);
        const auto = new Uint8Array(positions.length / 9);
        for (const part of jaw.data?.parts ?? []) { if (isFdi(part.label)) { part.faces.forEach((face): void => { auto[face] = part.label; }); } }
        inputs[jaw.name] = { positions, auto };
      }
      const projected = projectPaint(inputs, paint.views, paint.set.toothColor);
      for (const jaw of jaws) {
        const marks = projected[jaw.name]?.marks;
        const positions = inputs[jaw.name]?.positions;
        if (marks === undefined || positions === undefined || jaw.key === undefined || reviewedFaces(jaw.key) !== undefined) { continue; }
        cleanSpeckle(positions, marks);
        settleCervical(positions, marks, 0.8);
        setReviewedFaces(jaw.key, marks);
      }
      setMarked((count): number => count + 1);
    }, 30);
    return (): void => { clearTimeout(timer); };
  }, [paint, compiled, geometries]);
  useEffect((): () => void => { props.onReady(true); return (): void => { props.onReady(false); }; }, [props.onReady]);
  useFrame((state, delta): void => {
    if (turn.current !== null) { state.gl.domElement.dataset["scanYaw"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.y))); state.gl.domElement.dataset["scanPitch"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.x))); }
    if (top.current !== null) { top.current.position.y = MathUtils.damp(top.current.position.y, props.open ? 2.2 : 0, 6, delta); }
    if (bottom.current !== null) { bottom.current.position.y = MathUtils.damp(bottom.current.position.y, props.open ? -2.2 : 0, 6, delta); }
    const upperTarget = props.open ? 2.2 : 0;
    const lowerTarget = props.open ? -2.2 : 0;
    if ((top.current !== null && Math.abs(top.current.position.y - upperTarget) > 0.001) || (bottom.current !== null && Math.abs(bottom.current.position.y - lowerTarget) > 0.001)) { state.invalidate(); }
  });

  const offset: [number, number, number] = [-geometries.center.x, -geometries.center.y, -geometries.center.z];
  return <group ref={turn} rotation={[MathUtils.degToRad(props.pitch), MathUtils.degToRad(props.yaw), 0]}>
    <group ref={top} visible={props.jaw !== "lower"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group ref={upperFrame} position={offset}><JawContent geometry={geometries.upper} jaw="upper" props={props} onCompiled={onCompiled} /></group></group></group>
    <group ref={bottom} visible={props.jaw !== "upper"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group ref={lowerFrame} position={offset}><JawContent geometry={geometries.lower} jaw="lower" props={props} onCompiled={onCompiled} /></group></group></group>
    {props.split === undefined ? null : <RawComparison split={props.split} upper={{ geometry: geometries.upper, frame: upperFrame, visible: props.jaw !== "lower" }} lower={{ geometry: geometries.lower, frame: lowerFrame, visible: props.jaw !== "upper" }} />}
  </group>;
}

function ResponsiveCamera({ resetKey, minimum }: { resetKey: number; minimum: number }): ReactNode {
  const { camera, size, invalidate } = useThree();
  useEffect((): void => {
    camera.position.set(0, 2, archCameraDistance(size.width, size.height, minimum, 36));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, resetKey, invalidate, minimum]);
  useFrame(({ gl }): void => { gl.domElement.dataset["cameraZ"] = String(camera.position.z); });
  return null;
}

// Second image sent to the painter: one flat colour per delimited FDI tooth, grey gingiva.
const LOWER_BIT = 1 << 23;

function viewCamera(sources: Iterable<ScanMaskSource>, camera: Camera, width: number, height: number): ViewCamera {
  camera.updateMatrixWorld();
  const meta: ViewCamera = { width, height };
  for (const source of sources) {
    if (!source.isVisible() || meta[source.jaw] !== undefined) { continue; }
    source.updateWorldMatrix(true, false);
    meta[source.jaw] = Array.from(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(source.matrixWorld).toArray());
  }
  return meta;
}

function idGeometry(source: ScanMaskSource, offset: number): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(source.positions, 3));
  const colors = new Float32Array(source.positions.length);
  for (let local = 0; local < source.faces.length; local++) {
    const id = offset + (source.faces[local] ?? 0) + 1;
    for (let k = 0; k < 3; k++) {
      colors[local * 9 + k * 3] = ((id >> 16) & 255) / 255;
      colors[local * 9 + k * 3 + 1] = ((id >> 8) & 255) / 255;
      colors[local * 9 + k * 3 + 2] = (id & 255) / 255;
    }
  }
  g.setAttribute("color", new BufferAttribute(colors, 3));
  return g;
}

function paintedPixels(image: HTMLImageElement): Uint8ClampedArray | null {
  const canvas = document.createElement("canvas");
  canvas.width = PAINT_SIZE.width;
  canvas.height = PAINT_SIZE.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx === null) { return null; }
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}

type DecodedJaw = { ids: Uint32Array; painted: Uint8ClampedArray };
// Reads one jaw's face ids (bottom-up render target) next to the painted pixels they cover (top-down image).
function decodeJaw(raw: Uint8Array, pixels: Uint8ClampedArray, box: { x: number; y: number; width: number; height: number }, lowerJaw: boolean): DecodedJaw {
  const ids = new Uint32Array(box.width * box.height);
  const painted = new Uint8ClampedArray(box.width * box.height * 4);
  for (let p = 0; p < ids.length; p++) {
    const id = ((raw[p * 4] ?? 0) << 16) | ((raw[p * 4 + 1] ?? 0) << 8) | (raw[p * 4 + 2] ?? 0);
    if (id === 0 || ((id & LOWER_BIT) !== 0) !== lowerJaw) { continue; }
    const x = p % box.width;
    const row = box.height - 1 - Math.floor(p / box.width);
    const q = row * box.width + x;
    ids[q] = id & (LOWER_BIT - 1);
    const src = ((box.y + row) * PAINT_SIZE.width + box.x + x) * 4;
    painted[q * 4] = pixels[src] ?? 0; painted[q * 4 + 1] = pixels[src + 1] ?? 0; painted[q * 4 + 2] = pixels[src + 2] ?? 0;
  }
  return { ids, painted };
}

function MaskCapture({ captureRef, geometries }: { captureRef: ScanMaskCaptureRef | undefined; geometries: ScanGeometry }): ReactNode {
  const { gl, scene, camera, invalidate } = useThree();
  useEffect((): () => void => {
    if (captureRef === undefined) { return (): void => {}; }
    // Back-projection: each painted pixel votes for the STL triangle the same camera saw there.
    const project = (views: ReadonlyArray<PaintedView>, toothColor: string): ProjectionResult | null => {
      const jaws = { upper: geometries.upper, lower: geometries.lower };
      const counts = { upper: (jaws.upper?.getAttribute("position").count ?? 0) / 3, lower: (jaws.lower?.getAttribute("position").count ?? 0) / 3 };
      const votes = { upper: new Uint16Array(counts.upper * 3), lower: new Uint16Array(counts.lower * 3) };
      const sources = [...captureRef.sources.values()];
      if (sources.length === 0) { return null; }
      const enamelSat = shadeSaturation(toothColor);
      const clear = new Color(); gl.getClearColor(clear); const alpha = gl.getClearAlpha();
      for (const view of views) {
        const pixels = paintedPixels(view.image);
        if (pixels === null) { continue; }
        const box = fitBox(view.camera.width, view.camera.height);
        const target = new WebGLRenderTarget(box.width, box.height);
        const idScene = new Scene();
        const owned: Array<{ geometry: BufferGeometry; material: MeshBasicMaterial }> = [];
        for (const source of sources) {
          const mvp = view.camera[source.jaw];
          if (mvp === undefined) { continue; }
          const geometry = idGeometry(source, source.jaw === "lower" ? LOWER_BIT : 0);
          const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false });
          const mesh = new Mesh(geometry, material);
          mesh.matrixAutoUpdate = false; mesh.matrix.fromArray(mvp); mesh.matrixWorld.fromArray(mvp); mesh.frustumCulled = false;
          idScene.add(mesh); owned.push({ geometry, material });
        }
        const flat = new Camera();
        const raw = new Uint8Array(box.width * box.height * 4);
        try {
          gl.setRenderTarget(target); gl.setClearColor(new Color("#000000"), 1); gl.clear(); gl.render(idScene, flat);
          gl.readRenderTargetPixels(target, 0, 0, box.width, box.height, raw);
        } finally {
          gl.setRenderTarget(null); gl.setClearColor(clear, alpha);
          target.dispose(); for (const item of owned) { item.geometry.dispose(); item.material.dispose(); }
        }
        for (const jaw of ["upper", "lower"] as const) {
          const { ids, painted } = decodeJaw(raw, pixels, box, jaw === "lower");
          addVotes(votes[jaw], ids, painted, enamelSat);
        }
      }
      const total: ProjectionResult = { faces: 0, gum: 0, tooth: 0, cervical: 0 };
      for (const jaw of ["upper", "lower"] as const) {
        const geometry = jaws[jaw];
        const key = geometry === null ? undefined : reviewKeys.get(geometry);
        if (geometry === null || key === undefined) { continue; }
        const auto = new Uint8Array(counts[jaw]);
        for (const source of sources) {
          if (source.jaw !== jaw) { continue; }
          source.faces.forEach((face, local): void => { auto[face] = source.faceTooth[local] ?? 0; });
        }
        const result = votesToMarks(votes[jaw], auto, faceCentroids(geometry.getAttribute("position").array));
        // Paint speckle is removed so the cervical line is one line; the painting still decides each side.
        cleanSpeckle(Float32Array.from(geometry.getAttribute("position").array), result.marks);
        setReviewedFaces(key, result.marks);
        total.faces += counts[jaw]; total.gum += result.gum; total.tooth += result.tooth; total.cervical += result.cervical;
      }
      gl.render(scene, camera); invalidate();
      return total;
    };
    captureRef.project = project;
    return (): void => { if (captureRef.project === project) { captureRef.project = null; } };
  }, [gl, scene, camera, captureRef, geometries, invalidate]);
  useEffect((): () => void => {
    const capture = (): ScanFrames | null => {
      if (captureRef === undefined) { return null; }
      const temporaryScene = new Scene();
      temporaryScene.background = new Color("#000000");
      const disposables: Array<{ geometry: BufferGeometry; material: MeshBasicMaterial }> = [];
      const surfaces = new Set<Mesh>();
      for (const source of captureRef.sources.values()) {
        if (source === undefined || !source.isVisible()) { continue; }
        surfaces.add(source.mesh);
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
      try {
        const photo = captureSurfaces(scene, surfaces, (): string => {
          gl.render(scene, camera);
          return gl.domElement.toDataURL("image/png");
        });
        gl.render(temporaryScene, camera);
        const meta = viewCamera(captureRef.sources.values(), camera, gl.domElement.width, gl.domElement.height);
        return { photo, segmentation: gl.domElement.toDataURL("image/png"), camera: meta };
      } finally {
        for (const item of disposables) { item.geometry.dispose(); item.material.dispose(); }
        gl.render(scene, camera);
        invalidate();
      }
    };
    if (captureRef !== undefined) { captureRef.current = capture; }
    return (): void => { if (captureRef !== undefined && captureRef.current === capture) { captureRef.current = null; } };
  }, [gl, scene, camera, captureRef, invalidate]);
  return null;
}

export function ScanCanvas({ props, buffers }: { props: Props; buffers: { upper: ArrayBuffer | null; lower: ArrayBuffer | null } }): ReactNode {
  const geometries = useMemo((): ScanGeometry => {
    const parse = (b: ArrayBuffer | null, jaw: MarkJaw): BufferGeometry | null => {
      if (b === null) { return null; }
      if (!validBinaryStl(b) && !new TextDecoder().decode(b.slice(0, 80)).trim().startsWith("solid")) { throw new Error("O arquivo STL está incompleto."); }
      const g = new STLLoader().parse(b);
      const key = scanReview(b, jaw);
      if (key !== undefined) { reviewKeys.set(g, key); }
      g.computeVertexNormals();
      g.computeBoundingBox();
      return g;
    };
    const upper = parse(buffers.upper, "upper");
    const lower = parse(buffers.lower, "lower");
    const box = new Box3();
    for (const g of [upper, lower]) { if (g?.boundingBox !== null && g?.boundingBox !== undefined) { box.union(g.boundingBox); } }
    const size = box.getSize(new Vector3());
    return { upper, lower, center: box.getCenter(new Vector3()), scale: 13 / Math.max(size.x, size.y, size.z, 1) };
  }, [buffers]);
  useEffect((): () => void => (): void => { geometries.upper?.dispose(); geometries.lower?.dispose(); }, [geometries]);
  return <Canvas frameloop="demand" camera={{ position: [0, 2, 27], fov: 36 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} onContextMenu={(e): void => { e.preventDefault(); }}><ResponsiveCamera resetKey={props.resetKey} minimum={props.frame ?? 27} /><StudioLights /><Meshes geometries={geometries} props={props} /><MaskCapture captureRef={props.captureRef} geometries={geometries} /><OrbitControls key={props.resetKey} touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }} enablePan={false} enableRotate={false} enableDamping={false} zoomSpeed={0.6} minDistance={12} maxDistance={90} /><Finish /></Canvas>;
}
