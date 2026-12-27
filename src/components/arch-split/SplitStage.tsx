import { useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide, SRGBColorSpace, TOUCH, TubeGeometry, Vector3 } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { agreement, engineLabels, splitParts, splitPose, spreadOffset, toothColor } from "@/lib/arch-split";
import type { Agreement, SplitFrame, SplitPart, SplitReference, SplitView, Vec } from "@/lib/arch-split";
import type { SimJaw } from "@/lib/scan-simulation";
import { StudioLights } from "../odontogram/scene-parts";
import { useArchCompilation } from "../odontogram/use-arch-compilation";

export type SplitSource = "engine" | "reference";
export type SplitState = { numbers: boolean; colours: boolean; line: boolean; spread: number; view: SplitView; tick: number };
export type SplitInfo = { teeth: Array<number>; seconds: number; score: number; approved: boolean; issues: Array<string>; review: Array<number>; agreement: Agreement | null };
type Props = { buffer: ArrayBuffer; jaw: SimJaw; reference: SplitReference | null; source: SplitSource; state: SplitState; onInfo: (info: SplitInfo | null) => void };
type Shown = { part: SplitPart; geometry: BufferGeometry };

const GUM = "#de8d92";
const ENAMEL = "#f3efe4";
const PLASTER = "#bdb9b1";
const STILL: Vec = [0, 0, 0];

function smooth(positions: Float32Array): BufferGeometry {
  const soup = new BufferGeometry();
  soup.setAttribute("position", new BufferAttribute(positions, 3));
  const welded = mergeVertices(soup, 1e-4);
  welded.computeVertexNormals();
  return welded;
}

function tube(points: ReadonlyArray<Vec>, closed: boolean): TubeGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1], p[2])), closed);
  return new TubeGeometry(curve, Math.min(1600, points.length * 2), 0.07, 6, closed);
}

const tags = new Map<string, CanvasTexture>();
// One small drawn tag per tooth number; orange marks a tooth the engine asks a person to check.
function numberTag(tooth: number, review: boolean): CanvasTexture {
  const key = `${String(tooth)}-${String(review)}`;
  const cached = tags.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 104;
  canvas.height = 64;
  const pen = canvas.getContext("2d");
  if (pen !== null) {
    pen.fillStyle = review ? "#ffb454" : "#e6f6f4";
    pen.beginPath();
    pen.roundRect(2, 2, 100, 60, 14);
    pen.fill();
    pen.fillStyle = "#06232a";
    pen.font = "600 40px system-ui, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(String(tooth), 52, 34);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  tags.set(key, texture);
  return texture;
}

function Pose({ frame, view, tick }: { frame: SplitFrame; view: SplitView; tick: number }): ReactNode {
  const { camera, invalidate, size } = useThree();
  const latest = useRef({ frame, aspect: 1 });
  useEffect((): void => { latest.current = { frame, aspect: size.width / Math.max(size.height, 1) }; });
  // The pose is applied when a view is requested, not on every drag or resize.
  useEffect((): void => {
    const pose = splitPose(view, latest.current.frame, latest.current.aspect);
    camera.up.set(0, 0, 1);
    camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
    camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
    camera.updateProjectionMatrix();
    invalidate();
  }, [view, tick, camera, invalidate]);
  return null;
}

function Redraw({ signal }: { signal: unknown }): ReactNode {
  const invalidate = useThree((three): ((frames?: number) => void) => three.invalidate);
  useEffect((): void => { invalidate(); }, [signal, invalidate]);
  return null;
}

function Arch({ buffer, jaw, reference, source, state, onInfo }: Props): ReactNode {
  const raw = useMemo((): BufferGeometry => {
    const geometry = new STLLoader().parse(buffer);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    return geometry;
  }, [buffer]);
  const positions = useMemo((): Float32Array => Float32Array.from(raw.getAttribute("position").array), [raw]);
  const faces = positions.length / 9;
  const started = useRef(0);
  useEffect((): void => { started.current = performance.now(); }, [raw]);
  const compiled = useArchCompilation(raw, jaw, 0.45);
  const engine = useMemo((): Uint8Array | null => (compiled === null ? null : engineLabels(compiled.parts, faces)), [compiled, faces]);
  const outside = reference !== null && reference.labels.length === faces ? reference : null;
  const info = useMemo((): Omit<SplitInfo, "seconds"> | null => {
    if (compiled === null || engine === null) {
      return null;
    }
    const review = [...compiled.inspections].flatMap(([tooth, inspection]) => (inspection.reviewLabel === true ? [tooth] : []));
    return {
      teeth: [...new Set(engine)].filter((label) => label !== 0).toSorted((a, b) => a - b),
      score: compiled.seg.audit.score,
      approved: compiled.seg.audit.approved,
      issues: compiled.seg.audit.issues,
      review,
      agreement: outside === null ? null : agreement(positions, engine, outside.labels),
    };
  }, [compiled, engine, outside, positions]);
  useEffect((): void => {
    onInfo(info === null ? null : { ...info, seconds: (performance.now() - started.current) / 1000 });
  }, [info, onInfo]);

  const labels = source === "reference" && outside !== null ? outside.labels : engine;
  const shown = useMemo((): Array<Shown> => (labels === null ? [] : splitParts(positions, labels).map((part) => ({ part, geometry: smooth(part.positions) }))), [labels, positions]);
  const lines = useMemo((): Array<{ key: string; geometry: TubeGeometry }> => {
    if (source === "reference" && outside !== null) {
      return outside.linha.length < 3 ? [] : [{ key: "referencia", geometry: tube(outside.linha, false) }];
    }
    if (compiled === null) {
      return [];
    }
    return [...compiled.inspections].flatMap(([tooth, inspection]) => (inspection.margin.length < 3 ? [] : [{ key: String(tooth), geometry: tube(inspection.margin, true) }]));
  }, [compiled, outside, source]);
  const frame = useMemo((): SplitFrame => {
    const box = raw.boundingBox;
    const c = box?.getCenter(new Vector3()) ?? new Vector3();
    const size = box?.getSize(new Vector3()) ?? new Vector3(60, 60, 20);
    const centre: Vec = [c.x, c.y, c.z];
    const incisors = shown.filter(({ part }) => part.label % 10 === 1 && part.label > 0);
    if (incisors.length === 0) {
      return { centre, front: [0, -1, 0], focus: centre, radius: Math.max(size.x, size.y) * 0.4, upper: jaw === "upper" };
    }
    const sum = incisors.reduce<[number, number, number]>((total, { part }) => [total[0] + part.centre[0], total[1] + part.centre[1], total[2] + part.centre[2]], [0, 0, 0]);
    const mean: Vec = [sum[0] / incisors.length, sum[1] / incisors.length, sum[2] / incisors.length];
    return { centre, front: [mean[0] - c.x, mean[1] - c.y, 0], focus: mean, radius: Math.max(size.x, size.y) * 0.4, upper: jaw === "upper" };
  }, [raw, shown, jaw]);
  const review = new Set(source === "engine" ? (info?.review ?? []) : []);
  const ready = labels !== null;
  return (
    <>
      <Pose frame={frame} view={state.view} tick={state.tick + (ready ? 1000 : 0)} />
      <Redraw signal={[state, shown, lines]} />
      {ready ? null : <mesh geometry={raw}><meshPhysicalMaterial color={PLASTER} roughness={0.85} side={DoubleSide} /></mesh>}
      {shown.map(({ part, geometry }) => {
        const tooth = part.label !== 0;
        const offset = tooth ? spreadOffset(part.centre, frame.centre, state.spread, frame.upper) : STILL;
        return (
          <group key={part.label} position={[offset[0], offset[1], offset[2]]}>
            <mesh geometry={geometry}>
              <meshPhysicalMaterial color={tooth ? (state.colours ? toothColor(part.label) : ENAMEL) : GUM} roughness={tooth ? 0.32 : 0.42} clearcoat={tooth ? 0.7 : 1} clearcoatRoughness={0.18} side={DoubleSide} />
            </mesh>
            {tooth && state.numbers ? (
              <sprite position={[part.centre[0], part.centre[1], part.centre[2] + (frame.upper ? -3.2 : 3.2)]} scale={[3.4, 2.1, 1]} renderOrder={10} raycast={(): void => {}}>
                <spriteMaterial map={numberTag(part.label, review.has(part.label))} depthTest={false} transparent />
              </sprite>
            ) : null}
          </group>
        );
      })}
      {state.line && state.spread < 0.05 ? lines.map((line) => <mesh key={line.key} geometry={line.geometry} raycast={(): void => {}}><meshStandardMaterial color="#19d3c5" emissive="#0fb5aa" emissiveIntensity={0.55} roughness={0.3} /></mesh>) : null}
      <OrbitControls key={`${state.view}-${String(state.tick)}-${String(ready)}`} target={state.view === "perto" ? [frame.focus[0], frame.focus[1], frame.focus[2]] : [frame.centre[0], frame.centre[1], frame.centre[2]]} touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }} enableDamping={false} minDistance={12} maxDistance={520} />
    </>
  );
}

/** One scanned arch shown with gum and teeth as separate parts, from the system's engine or a stored reference.
 * @param props Scan bytes, which arch it is, the optional reference, the chosen source and the presentation state.
 * @returns The 3D canvas.
 */
export default function SplitStage(props: Props): ReactNode {
  return (
    <Canvas frameloop="demand" camera={{ position: [0, -200, 120], fov: 24, near: 1, far: 1600 }} dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: true }} onContextMenu={(event): void => { event.preventDefault(); }}>
      <color attach="background" args={["#0b1629"]} />
      <StudioLights />
      <Arch {...props} />
    </Canvas>
  );
}
