import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, SRGBColorSpace, TOUCH, Vector3 } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { ArchCompilation } from "@/lib/arch-compiler";
import { isFdi } from "@/lib/arch-split";
import { framePose, FRONT_GAP_MM } from "@/lib/case-arch";
import type { ArchView, Box, Vec } from "@/lib/case-arch";
import type { ExamTeeth } from "@/lib/case-map";
import type { SimJaw } from "@/lib/scan-simulation";
import { StudioLights } from "../odontogram/scene-parts";
import { useArchCompilation } from "../odontogram/use-arch-compilation";

export type ArchTone = { color: string; locked: boolean };
type Props = {
  upper: ArrayBuffer | null;
  lower: ArrayBuffer | null;
  view: ArchView;
  tick: number;
  numbers: boolean;
  selected: number | null;
  tone: (fdi: number) => ArchTone;
  onPick: (fdi: number) => void;
  onFound: (found: ExamTeeth | null) => void;
};
type Tooth = { fdi: number; geometry: BufferGeometry; centre: Vec };
type Framing = { box: Box; front: Vec };
type Jaw = { jaw: SimJaw; raw: BufferGeometry; gum: Array<BufferGeometry>; teeth: Array<Tooth>; ready: boolean };

const FOV = 24;
const GUM = "#de8d92";
const PLASTER = "#bdb9b1";
const SELECTED = "#fff3c4";
const RESTING = "#a7adb8";

function parseStl(buffer: ArrayBuffer | null): BufferGeometry | null {
  if (buffer === null) {
    return null;
  }
  const geometry = new STLLoader().parse(buffer);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}

function smooth(positions: Float32Array): BufferGeometry {
  const soup = new BufferGeometry();
  soup.setAttribute("position", new BufferAttribute(positions, 3));
  const welded = mergeVertices(soup, 1e-4);
  welded.computeVertexNormals();
  welded.computeBoundingBox();
  return welded;
}

function jawParts(jaw: SimJaw, raw: BufferGeometry | null, compiled: ArchCompilation | null): Jaw | null {
  if (raw === null) {
    return null;
  }
  if (compiled === null) {
    return { jaw, raw, gum: [], teeth: [], ready: false };
  }
  const gum: Array<BufferGeometry> = [];
  const teeth: Array<Tooth> = [];
  for (const part of compiled.parts) {
    const geometry = smooth(part.positions);
    if (isFdi(part.label)) {
      const c = geometry.boundingBox?.getCenter(new Vector3()) ?? new Vector3();
      teeth.push({ fdi: part.label, geometry, centre: [c.x, c.y, c.z] });
    } else {
      gum.push(geometry);
    }
  }
  return { jaw, raw, gum, teeth, ready: true };
}

const tags = new Map<string, CanvasTexture>();
// One small drawn tag per tooth number; a tooth outside the plan carries a padlock.
function numberTag(fdi: number, locked: boolean): CanvasTexture {
  const key = `${String(fdi)}-${String(locked)}`;
  const cached = tags.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 136;
  canvas.height = 64;
  const pen = canvas.getContext("2d");
  if (pen !== null) {
    pen.fillStyle = locked ? "#39414f" : "#e6f6f4";
    pen.beginPath();
    pen.roundRect(2, 2, 132, 60, 14);
    pen.fill();
    pen.fillStyle = locked ? "#d5dae3" : "#06232a";
    pen.strokeStyle = pen.fillStyle;
    pen.font = "600 38px system-ui, sans-serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(String(fdi), locked ? 86 : 68, 34);
    if (locked) {
      pen.lineWidth = 5;
      pen.beginPath();
      pen.arc(32, 28, 9, Math.PI, 0);
      pen.stroke();
      pen.beginPath();
      pen.roundRect(18, 28, 28, 22, 4);
      pen.fill();
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  tags.set(key, texture);
  return texture;
}

function Pose({ box, view, front, signal, onApplied }: { box: Box; view: ArchView; front: Vec; signal: string; onApplied: () => void }): ReactNode {
  const { camera, invalidate, size } = useThree();
  const latest = useRef({ box, front });
  useEffect((): void => { latest.current = { box, front }; });
  const aspect = size.width / Math.max(size.height, 1);
  // Placed when a view is requested, when the teeth arrive and when the picture changes shape; never on a drag.
  useEffect((): void => {
    const pose = framePose(latest.current.box, view, latest.current.front, FOV, aspect);
    camera.up.set(pose.up[0], pose.up[1], pose.up[2]);
    camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
    camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
    camera.updateProjectionMatrix();
    invalidate();
    onApplied();
  }, [view, signal, aspect, camera, invalidate, onApplied]);
  return null;
}

function Redraw({ signal }: { signal: unknown }): ReactNode {
  const invalidate = useThree((three): ((frames?: number) => void) => three.invalidate);
  useEffect((): void => { invalidate(); }, [signal, invalidate]);
  return null;
}

function Mouth({ upper, lower, view, tick, numbers, selected, tone, onPick, onFound }: Props): ReactNode {
  const rawUpper = useMemo((): BufferGeometry | null => parseStl(upper), [upper]);
  const rawLower = useMemo((): BufferGeometry | null => parseStl(lower), [lower]);
  const compiledUpper = useArchCompilation(rawUpper, "upper", 0.45);
  const compiledLower = useArchCompilation(rawLower, "lower", 0.45);
  const up = useMemo((): Jaw | null => jawParts("upper", rawUpper, compiledUpper), [rawUpper, compiledUpper]);
  const low = useMemo((): Jaw | null => jawParts("lower", rawLower, compiledLower), [rawLower, compiledLower]);
  const ready = (up === null || up.ready) && (low === null || low.ready);
  const found = useMemo((): ExamTeeth | null => (ready ? { upper: up === null ? null : up.teeth.map((t) => t.fdi), lower: low === null ? null : low.teeth.map((t) => t.fdi) } : null), [ready, up, low]);
  useEffect((): void => { onFound(found); }, [found, onFound]);

  // One arch alone in its bite view; both, slightly open, in the front view.
  const shown: SimJaw | "both" = view === "cima" && up !== null ? "upper" : view === "baixo" && low !== null ? "lower" : "both";
  const lift = shown === "both" && up !== null && low !== null ? FRONT_GAP_MM : 0;
  const { box, front } = useMemo((): Framing => {
    const union = new Box3();
    const whole = new Box3();
    for (const jaw of [up, low]) {
      if (jaw === null || jaw.raw.boundingBox === null) { continue; }
      whole.union(jaw.raw.boundingBox);
      if (shown !== "both" && shown !== jaw.jaw) { continue; }
      // The teeth and the gum around them fill the picture; the scan's base is left out once the parts exist.
      const own = new Box3();
      for (const g of jaw.ready ? [...jaw.teeth.map((t) => t.geometry), ...jaw.gum] : [jaw.raw]) { if (g.boundingBox !== null) { own.union(g.boundingBox); } }
      if (jaw.jaw === "upper") { own.translate(new Vector3(0, 0, lift)); }
      union.union(own);
    }
    const c = whole.isEmpty() ? new Vector3() : whole.getCenter(new Vector3());
    const incisors = [...(up?.teeth ?? []), ...(low?.teeth ?? [])].filter((t) => t.fdi % 10 === 1);
    const mean = incisors.reduce<[number, number]>((sum, t) => [sum[0] + t.centre[0], sum[1] + t.centre[1]], [0, 0]);
    const direction: Vec = incisors.length === 0 ? [0, -1, 0] : [mean[0] / incisors.length - c.x, mean[1] / incisors.length - c.y, 0];
    return { box: { min: [union.min.x, union.min.y, union.min.z], max: [union.max.x, union.max.y, union.max.z] }, front: direction };
  }, [up, low, shown, lift]);
  const [applied, setApplied] = useState(0);
  const bump = useRef((): void => { setApplied((n) => n + 1); }).current;
  const target: [number, number, number] = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];

  return (
    <>
      <Pose box={box} view={view} front={front} signal={`${String(tick)}-${String(ready)}-${shown}`} onApplied={bump} />
      <Redraw signal={[selected, tone, numbers, up, low, shown]} />
      {[up, low].map((jaw) => jaw === null || (shown !== "both" && shown !== jaw.jaw) ? null : (
        // A hidden arch is not drawn at all: an invisible mesh would still take the tap.
        <group key={jaw.jaw} position={[0, 0, jaw.jaw === "upper" ? lift : 0]}>
          {jaw.ready ? null : <mesh geometry={jaw.raw}><meshPhysicalMaterial color={PLASTER} roughness={0.85} side={DoubleSide} /></mesh>}
          {jaw.gum.map((geometry, index) => (
            // The gum takes the tap so a tooth hidden behind it is never picked.
            <mesh key={`gum-${String(index)}`} geometry={geometry} onClick={(event): void => { event.stopPropagation(); }}>
              <meshPhysicalMaterial color={GUM} roughness={0.42} clearcoat={1} clearcoatRoughness={0.2} side={DoubleSide} />
            </mesh>
          ))}
          {jaw.teeth.map((tooth) => {
            const t = tone(tooth.fdi);
            const chosen = tooth.fdi === selected;
            return (
              <group key={tooth.fdi}>
                <mesh geometry={tooth.geometry} name={`dente-${String(tooth.fdi)}`} onClick={(event): void => { if (event.delta <= 6) { event.stopPropagation(); onPick(tooth.fdi); } }}>
                  <meshPhysicalMaterial color={chosen ? SELECTED : t.locked ? RESTING : t.color} emissive={chosen ? "#b8860b" : "#000000"} emissiveIntensity={chosen ? 0.35 : 0} roughness={t.locked ? 0.7 : 0.3} clearcoat={t.locked ? 0.1 : 0.8} clearcoatRoughness={0.16} side={DoubleSide} />
                </mesh>
                {numbers ? (
                  <sprite position={[tooth.centre[0], tooth.centre[1], tooth.centre[2] + (jaw.jaw === "upper" ? -3.2 : 3.2)]} scale={[3.9, 1.85, 1]} renderOrder={10} raycast={(): void => {}}>
                    <spriteMaterial map={numberTag(tooth.fdi, t.locked)} depthTest={false} transparent />
                  </sprite>
                ) : null}
              </group>
            );
          })}
        </group>
      ))}
      <OrbitControls key={applied} target={target} touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }} enableDamping={false} minDistance={10} maxDistance={600} />
    </>
  );
}

/** The patient's own scanned arches with every separated tooth tappable and painted with its decision.
 * @param props Scan bytes, the requested view, the selected tooth, the colour of each tooth and what a tap does.
 * @returns The 3D canvas.
 */
export default function RealArchScene(props: Props): ReactNode {
  return (
    <Canvas frameloop="demand" className="cursor-pointer" camera={{ position: [0, -200, 120], fov: FOV, near: 1, far: 2000 }} dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: true }} onContextMenu={(event): void => { event.preventDefault(); }}>
      <color attach="background" args={["#0b1629"]} />
      <StudioLights />
      <Mouth {...props} />
    </Canvas>
  );
}
