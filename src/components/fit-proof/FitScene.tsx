import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { BackSide, Box3, CatmullRomCurve3, DoubleSide, Plane, TOUCH, TubeGeometry, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import type { ArchCompilation } from "@/lib/arch-compiler";
import { validBinaryStl } from "@/lib/exam-catalog";
import { cutPlane, jawLift, unit, viewPose } from "@/lib/fit-case";
import type { FitCase, FitView, Vec, ViewFrame } from "@/lib/fit-case";
import { GINGIVA } from "@/lib/scan-marking";
import type { SimJaw } from "@/lib/scan-simulation";
import { isMesh } from "../odontogram/anatomy-materials";
import { StudioLights } from "../odontogram/scene-parts";
import { useArchCompilation } from "../odontogram/use-arch-compilation";
import { partGeometry, usePaintedMouth } from "../paint/painted-mouth";
import type { PaintedMouth, ReadyPaint } from "../paint/painted-mouth";

export type SceneState = { lift: number; closed: number; line: boolean; cut: boolean; before: boolean; view: FitView; viewTick: number; piece: number };
type Props = { upper: ArrayBuffer | null; lower: ArrayBuffer | null; caseBuffer: ArrayBuffer | null; fitCase: FitCase | null; state: SceneState; onPick: (index: number) => void; onReady: (ready: boolean) => void; paint: ReadyPaint | null; doubt: boolean; onPainted: (mouth: PaintedMouth | null) => void };
type Kind = "gum" | "tooth" | "plaster" | "piece" | "stump";
type Surface = { key: string; geometry: BufferGeometry; kind: Kind; painted?: boolean };

const tones: Readonly<Record<Kind, { color: string; cap: string; roughness: number; clearcoat: number; clearcoatRoughness: number }>> = {
  gum: { color: "#de8d92", cap: "#7c1d27", roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.2 },
  tooth: { color: "#f3efe4", cap: "#c9c5b8", roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.14 },
  plaster: { color: "#bdb9b1", cap: "#8a867f", roughness: 0.85, clearcoat: 0, clearcoatRoughness: 0.5 },
  piece: { color: "#eef0ec", cap: "#e2e3de", roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 },
  stump: { color: "#d9bf8c", cap: "#cfae66", roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 },
};

function parseStl(buffer: ArrayBuffer | null): BufferGeometry | null {
  if (buffer === null) {
    return null;
  }
  if (!validBinaryStl(buffer) && !new TextDecoder().decode(buffer.slice(0, 80)).trim().startsWith("solid")) {
    throw new Error("O arquivo STL está incompleto.");
  }
  const geometry = new STLLoader().parse(buffer);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}


function scanSurfaces(jaw: SimJaw, raw: BufferGeometry | null, compiled: ArchCompilation | null, colors: Map<number, Float32Array> | undefined): Array<Surface> {
  if (raw === null) {
    return [];
  }
  if (compiled === null) {
    return [{ key: `${jaw}-gesso`, geometry: raw, kind: "plaster" }];
  }
  // The scan wears the saved painting; without one it stays plaster, never a colour chosen by code.
  return compiled.parts.map((part): Surface => {
    const own = colors?.get(part.label);
    return { key: `${jaw}-${String(part.label)}`, geometry: partGeometry(part.positions, own), kind: own === undefined ? "plaster" : part.label > GINGIVA ? "tooth" : "gum", painted: own !== undefined };
  });
}

function centre(geometry: BufferGeometry): Vec {
  if (geometry.boundingBox === null) {
    geometry.computeBoundingBox();
  }
  const c = geometry.boundingBox?.getCenter(new Vector3()) ?? new Vector3();
  return [c.x, c.y, c.z];
}

function Solid({ surface, planes, cut, onClick }: { surface: Surface; planes: Array<Plane>; cut: boolean; onClick?: () => void }): ReactNode {
  const tone = tones[surface.kind];
  return (
    <>
      <mesh geometry={surface.geometry} {...(onClick === undefined ? {} : { onClick: (event): void => { if (event.delta <= 6) { event.stopPropagation(); onClick(); } } })}>
        <meshPhysicalMaterial key={surface.painted === true ? "pintura" : "liso"} color={surface.painted === true ? "#ffffff" : tone.color} vertexColors={surface.painted === true} roughness={tone.roughness} clearcoat={tone.clearcoat} clearcoatRoughness={tone.clearcoatRoughness} side={DoubleSide} clippingPlanes={planes} />
      </mesh>
      {cut ? <mesh geometry={surface.geometry} raycast={(): void => {}}><meshBasicMaterial color={tone.cap} side={BackSide} clippingPlanes={planes} /></mesh> : null}
    </>
  );
}

function CameraPose({ frame, view, tick }: { frame: ViewFrame; view: FitView; tick: number }): ReactNode {
  const { camera, invalidate, size } = useThree();
  const latest = useRef({ frame, aspect: 1 });
  useEffect((): void => { latest.current = { frame, aspect: size.width / Math.max(size.height, 1) }; });
  // The pose is applied when a view is requested, not on every drag or resize.
  useEffect((): void => {
    const pose = viewPose(view, latest.current.frame, latest.current.aspect);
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

function useCaseMeshes(buffer: ArrayBuffer | null): Map<string, BufferGeometry> | null {
  const [loaded, setLoaded] = useState<{ buffer: ArrayBuffer; meshes: Map<string, BufferGeometry> } | null>(null);
  useEffect((): (() => void) => {
    let live = true;
    if (buffer !== null) {
      new GLTFLoader().parse(buffer.slice(0), "", (gltf): void => {
        const meshes = new Map<string, BufferGeometry>();
        gltf.scene.traverse((object): void => {
          if (isMesh(object)) {
            meshes.set(object.name, object.geometry);
          }
        });
        if (live) { setLoaded({ buffer, meshes }); }
      }, (): void => { if (live) { setLoaded({ buffer, meshes: new Map() }); } });
    }
    return (): void => { live = false; };
  }, [buffer]);
  return loaded !== null && loaded.buffer === buffer ? loaded.meshes : null;
}

function Mouth({ upper, lower, caseBuffer, fitCase, state, onPick, onReady, paint, doubt, onPainted }: Props): ReactNode {
  const rawUpper = useMemo((): BufferGeometry | null => parseStl(upper), [upper]);
  const rawLower = useMemo((): BufferGeometry | null => parseStl(lower), [lower]);
  const compiledUpper = useArchCompilation(rawUpper, "upper", 0.45);
  const compiledLower = useArchCompilation(rawLower, "lower", 0.45);
  const mouth = usePaintedMouth(compiledUpper, compiledLower, paint, doubt);
  useEffect((): void => { onPainted(mouth); }, [mouth, onPainted]);
  const upperScan = useMemo((): Array<Surface> => scanSurfaces("upper", rawUpper, compiledUpper, mouth?.upper?.colors), [rawUpper, compiledUpper, mouth]);
  const lowerScan = useMemo((): Array<Surface> => scanSurfaces("lower", rawLower, compiledLower, mouth?.lower?.colors), [rawLower, compiledLower, mouth]);
  const meshes = useCaseMeshes(caseBuffer);
  const ready = (rawUpper === null || compiledUpper !== null) && (rawLower === null || compiledLower !== null) && (caseBuffer === null || meshes !== null);
  useEffect((): void => { onReady(ready); }, [ready, onReady]);

  const pieces = useMemo((): Array<{ index: number; jaw: SimJaw; axis: Vec; surface: Surface }> => {
    if (fitCase === null || meshes === null) {
      return [];
    }
    return fitCase.pecas.flatMap((piece, index) => {
      const geometry = meshes.get(piece.no);
      const surface: Surface | null = geometry === undefined ? null : { key: piece.no, geometry, kind: "piece" };
      return surface === null ? [] : [{ index, jaw: piece.arcada, axis: unit(piece.eixo), surface }];
    });
  }, [fitCase, meshes]);
  const derived = useMemo((): Array<Surface> => {
    if (fitCase === null || fitCase.arcada === null || meshes === null) {
      return [];
    }
    const named: ReadonlyArray<readonly [string, Kind]> = [[fitCase.arcada.gengiva, "gum"], [fitCase.arcada.dentes, "tooth"], ...fitCase.arcada.preparos.map((name): readonly [string, Kind] => [name, "stump"])];
    return named.flatMap(([name, kind]) => { const geometry = meshes.get(name); return geometry === undefined ? [] : [{ key: name, geometry, kind }]; });
  }, [fitCase, meshes]);
  const lines = useMemo((): Array<{ key: string; geometry: TubeGeometry }> => (fitCase?.linhas ?? []).map((line) => ({ key: String(line.dente), geometry: new TubeGeometry(new CatmullRomCurve3(line.pontos.map((p) => new Vector3(p[0], p[1], p[2] + 0.04)), true), 240, 0.075, 8, true) })), [fitCase]);

  const frame = useMemo((): ViewFrame => {
    const box = new Box3();
    for (const geometry of [rawUpper, rawLower]) { if (geometry !== null && geometry.boundingBox !== null) { box.union(geometry.boundingBox); } }
    const c = box.isEmpty() ? new Vector3() : box.getCenter(new Vector3());
    const center: Vec = [c.x, c.y, c.z];
    const incisors = [...upperScan, ...lowerScan].flatMap((s) => (/-(?:11|21|31|41)$/u.test(s.key) ? [centre(s.geometry)] : []));
    const mean = incisors.reduce<[number, number, number]>((sum, p) => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0]);
    const front = incisors.length === 0 ? unit([0, -1, 0]) : unit([mean[0] / incisors.length - center[0], mean[1] / incisors.length - center[1], 0], [0, -1, 0]);
    const chosen = pieces.find((p) => p.index === state.piece) ?? pieces[0];
    if (chosen === undefined) {
      return { center, front, focus: center, up: [0, 0, 1], radius: 14, cut: [-front[0], -front[1], 0] };
    }
    const base = centre(chosen.surface.geometry);
    const focus: Vec = [base[0], base[1], base[2] + jawLift(chosen.jaw === "upper", state.closed)];
    const radius = chosen.surface.geometry.boundingBox?.getSize(new Vector3()).length() ?? 28;
    const outward = unit([base[0] - center[0], base[1] - center[1], 0], front);
    const plane = cutPlane(chosen.surface.geometry.getAttribute("position").array, chosen.axis, outward);
    return { center, front, focus, up: chosen.jaw === "upper" ? [0, 0, -1] : [0, 0, 1], radius: radius / 2, cut: plane.normal };
  }, [rawUpper, rawLower, upperScan, lowerScan, pieces, state.piece, state.closed]);

  const cutting = state.cut && !state.before && pieces.length > 0;
  const planes = useMemo((): Array<Plane> => (cutting ? [new Plane().setFromNormalAndCoplanarPoint(new Vector3(frame.cut[0], frame.cut[1], frame.cut[2]), new Vector3(frame.focus[0], frame.focus[1], frame.focus[2]))] : []), [cutting, frame]);
  const replaced = state.before ? null : (fitCase?.substitui ?? null);
  const upperPieces = pieces.some((p) => p.jaw === "upper");
  const showUpper = state.closed > 0.01 || upperPieces || rawLower === null;
  const jaws: ReadonlyArray<{ jaw: SimJaw; scan: Array<Surface>; visible: boolean }> = [
    { jaw: "upper", scan: upperScan, visible: showUpper },
    { jaw: "lower", scan: lowerScan, visible: true },
  ];
  return (
    <>
      <CameraPose frame={frame} view={state.view} tick={state.viewTick + (ready ? 1000 : 0)} />
      <Redraw signal={[state, planes, upperScan, lowerScan, meshes]} />
      {jaws.map(({ jaw, scan, visible }) => (
        <group key={jaw} visible={visible} position={[0, 0, jawLift(jaw === "upper", state.closed)]}>
          {(replaced === jaw ? derived : scan).map((surface) => <Solid key={surface.key} surface={surface} planes={planes} cut={cutting} />)}
          {state.before ? null : pieces.filter((p) => p.jaw === jaw).map((piece) => (
            <group key={piece.surface.key} position={[piece.axis[0] * state.lift, piece.axis[1] * state.lift, piece.axis[2] * state.lift]}>
              <Solid surface={piece.surface} planes={planes} cut={cutting} onClick={(): void => { onPick(piece.index); }} />
            </group>
          ))}
          {jaw === "lower" && state.line && !state.before ? lines.map((line) => <mesh key={line.key} geometry={line.geometry} raycast={(): void => {}}><meshStandardMaterial color="#19d3c5" emissive="#0fb5aa" emissiveIntensity={0.55} roughness={0.3} clippingPlanes={planes} /></mesh>) : null}
        </group>
      ))}
      <OrbitControls key={`${state.view}-${String(state.viewTick)}-${String(ready)}`} target={[state.view === "arcada" ? frame.center[0] : frame.focus[0], state.view === "arcada" ? frame.center[1] : frame.focus[1], state.view === "arcada" ? frame.center[2] : frame.focus[2]]} touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }} enableDamping={false} minDistance={12} maxDistance={420} />
    </>
  );
}

/** Rotatable mouth built from the patient's own scan, with the pieces of a fit case seated on it.
 * @param props Scan bytes, case bytes and description, and the current presentation state.
 * @returns The 3D canvas.
 */
export default function FitScene(props: Props): ReactNode {
  return (
    <Canvas frameloop="demand" camera={{ position: [0, -160, 100], fov: 24, near: 1, far: 1400 }} dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: true, localClippingEnabled: true }} onContextMenu={(event): void => { event.preventDefault(); }}>
      <color attach="background" args={["#0b1629"]} />
      <StudioLights />
      <Mouth {...props} />
    </Canvas>
  );
}
