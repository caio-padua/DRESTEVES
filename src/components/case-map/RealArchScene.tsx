import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { BackSide, Box3, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, SRGBColorSpace, TOUCH, Vector3 } from "three";
import { isFdi } from "@/lib/arch-split";
import { framePose, FRONT_GAP_MM } from "@/lib/case-arch";
import type { ArchView, Box, Vec } from "@/lib/case-arch";
import type { Point, ToothVote } from "@/lib/cervical-vote";
import type { PaintSet } from "@/lib/painted-tissue";
import type { SimJaw } from "@/lib/scan-simulation";
import { StudioLights } from "../odontogram/scene-parts";
import { jawColours } from "../paint/exam-mouth";
import type { JawColours, MouthJaw } from "../paint/exam-mouth";
import { UNCERTAIN, usePartGeometry } from "../paint/painted-mouth";

/** Colour of a tooth's decision, whether it has one, and whether it is outside the plan. */
export type ArchTone = { color: string; decided: boolean; locked: boolean };
type Props = {
  upper: MouthJaw | null;
  lower: MouthJaw | null;
  set: PaintSet | null;
  view: ArchView;
  tick: number;
  numbers: boolean;
  selected: number | null;
  tone: (fdi: number) => ArchTone;
  onPick: (fdi: number) => void;
  doubt: boolean;
};
type Tooth = { fdi: number; positions: Float32Array; bounds: Box3; centre: Vec };
type Gum = { label: number; positions: Float32Array; bounds: Box3 };
type Framing = { box: Box; front: Vec };
type Jaw = { jaw: SimJaw; gum: Array<Gum>; teeth: Array<Tooth>; votes: ReadonlyArray<ToothVote>; uncertain: Array<Point> };

const FOV = 24;
const PLASTER = "#bdb9b1";
const SELECTED = "#fff3c4";
const OUTLINE = 1.045;
const still = (): void => {};

function boundsOf(positions: Float32Array): Box3 {
  return new Box3().setFromBufferAttribute(new BufferAttribute(positions, 3));
}

function jawParts(jaw: SimJaw, separated: MouthJaw | null): Jaw | null {
  if (separated === null) {
    return null;
  }
  const gum: Array<Gum> = [];
  const teeth: Array<Tooth> = [];
  for (const part of separated.compiled.parts) {
    const bounds = boundsOf(part.positions);
    if (isFdi(part.label)) {
      const c = bounds.getCenter(new Vector3());
      teeth.push({ fdi: part.label, positions: part.positions, bounds, centre: [c.x, c.y, c.z] });
    } else {
      gum.push({ label: part.label, positions: part.positions, bounds });
    }
  }
  return { jaw, gum, teeth, votes: separated.votes, uncertain: separated.votes.flatMap((vote) => vote.uncertain) };
}

// Cervical stretches drawn as dots over the surface: amber where no two sources agree, teal for the proposed reference.
function Dots({ points, color, size }: { points: ReadonlyArray<Point>; color: string; size: number }): ReactNode {
  const geometry = useMemo((): BufferGeometry => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(Float32Array.from(points.flat()), 3));
    return g;
  }, [points]);
  useEffect((): (() => void) => (): void => { geometry.dispose(); }, [geometry]);
  return points.length === 0 ? null : <points geometry={geometry} raycast={still} renderOrder={5}><pointsMaterial color={color} size={size} sizeAttenuation depthTest={false} transparent opacity={0.95} /></points>;
}

// The surface wears the saved painting; without one it stays the colour of the scan, never a colour chosen by code.
function Surface({ positions, colors, name, onTap }: { positions: Float32Array; colors: Float32Array | undefined; name?: string; onTap: ((delta: number, face: number) => void) | null }): ReactNode {
  const geometry = usePartGeometry(positions, colors);
  useEffect((): (() => void) => (): void => { geometry.dispose(); }, [geometry]);
  const painted = colors !== undefined;
  return (
    <mesh geometry={geometry} {...(name === undefined ? {} : { name })} onClick={(event): void => { event.stopPropagation(); onTap?.(event.delta, event.faceIndex ?? -1); }}>
      <meshPhysicalMaterial key={painted ? "pintura" : "exame"} color={painted ? "#ffffff" : PLASTER} vertexColors={painted} roughness={painted ? 0.34 : 0.8} clearcoat={painted ? 0.9 : 0.1} clearcoatRoughness={0.18} side={DoubleSide} />
    </mesh>
  );
}

// The decision sits over the painted tooth as a light tint and a contour; the tooth underneath stays visible.
function Decision({ tooth, color, strong }: { tooth: Tooth; color: string; strong: boolean }): ReactNode {
  const geometry = usePartGeometry(tooth.positions);
  useEffect((): (() => void) => (): void => { geometry.dispose(); }, [geometry]);
  const k = 1 - OUTLINE;
  return (
    <>
      <mesh geometry={geometry} raycast={still} renderOrder={2}>
        <meshBasicMaterial color={color} transparent opacity={strong ? 0.42 : 0.26} depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} side={DoubleSide} />
      </mesh>
      <mesh geometry={geometry} raycast={still} position={[tooth.centre[0] * k, tooth.centre[1] * k, tooth.centre[2] * k]} scale={OUTLINE}>
        <meshBasicMaterial color={color} side={BackSide} />
      </mesh>
    </>
  );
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

function Mouth({ upper, lower, set, view, tick, numbers, selected, tone, onPick, doubt }: Props): ReactNode {
  const up = useMemo((): Jaw | null => jawParts("upper", upper), [upper]);
  const low = useMemo((): Jaw | null => jawParts("lower", lower), [lower]);
  const paint = useMemo((): Record<SimJaw, JawColours | null> => ({ upper: upper === null || set === null ? null : jawColours(upper, set, doubt), lower: lower === null || set === null ? null : jawColours(lower, set, doubt) }), [upper, lower, set, doubt]);

  // One arch alone in its bite view; both, slightly open, in the front view.
  const shown: SimJaw | "both" = view === "cima" && up !== null ? "upper" : view === "baixo" && low !== null ? "lower" : "both";
  const lift = shown === "both" && up !== null && low !== null ? FRONT_GAP_MM : 0;
  const { box, front } = useMemo((): Framing => {
    const union = new Box3();
    const whole = new Box3();
    for (const jaw of [up, low]) {
      if (jaw === null) { continue; }
      const own = new Box3();
      for (const part of [...jaw.teeth, ...jaw.gum]) { own.union(part.bounds); }
      whole.union(own);
      if (shown !== "both" && shown !== jaw.jaw) { continue; }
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
      <Pose box={box} view={view} front={front} signal={`${String(tick)}-${shown}`} onApplied={bump} />
      <Redraw signal={[selected, tone, numbers, up, low, shown, paint]} />
      {[up, low].map((jaw) => jaw === null || (shown !== "both" && shown !== jaw.jaw) ? null : (
        // A hidden arch is not drawn at all: an invisible mesh would still take the tap.
        <group key={jaw.jaw} position={[0, 0, jaw.jaw === "upper" ? lift : 0]}>
          {jaw.gum.map((part) => (
            // The gum takes the tap so a tooth hidden behind it is never picked.
            <Surface key={`gum-${String(part.label)}`} positions={part.positions} colors={paint[jaw.jaw]?.colors.get(part.label)} onTap={(delta, face): void => {
              // Where the painting gives this gum triangle to a tooth, the tap picks that tooth.
              const owner = paint[jaw.jaw]?.owners.get(part.label)?.[face] ?? 0;
              if (delta <= 6 && jaw.teeth.some((t) => t.fdi === owner)) { onPick(owner); }
            }} />
          ))}
          {jaw.teeth.map((tooth) => {
            const t = tone(tooth.fdi);
            const chosen = tooth.fdi === selected;
            return (
              <group key={tooth.fdi}>
                <Surface positions={tooth.positions} colors={paint[jaw.jaw]?.colors.get(tooth.fdi)} name={`dente-${String(tooth.fdi)}`} onTap={(delta): void => { if (delta <= 6) { onPick(tooth.fdi); } }} />
                {chosen ? <Decision tooth={tooth} color={SELECTED} strong /> : t.decided && !t.locked ? <Decision tooth={tooth} color={t.color} strong={false} /> : null}
                {numbers ? (
                  <sprite position={[tooth.centre[0], tooth.centre[1], tooth.centre[2] + (jaw.jaw === "upper" ? -3.2 : 3.2)]} scale={[3.9, 1.85, 1]} renderOrder={10} raycast={still}>
                    <spriteMaterial map={numberTag(tooth.fdi, t.locked)} depthTest={false} transparent />
                  </sprite>
                ) : null}
              </group>
            );
          })}
          {doubt ? <Dots points={jaw.uncertain} color={UNCERTAIN} size={0.32} /> : null}
          {jaw.votes.filter((vote) => vote.tooth === selected).map((vote) => <Dots key={vote.tooth} points={vote.reference} color="#19d3c5" size={0.26} />)}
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
