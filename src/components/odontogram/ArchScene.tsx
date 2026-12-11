import { useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import type { Group } from "three";
import { teeth } from "@/lib/odontogram";
import type { Tooth } from "@/lib/odontogram";
import { toothSize } from "./tooth-geometry";
import { Finish, StudioLights, enamelMaterial, useToothGeometry } from "./scene-parts";

export type ArchProps = {
  open: boolean;
  xray: boolean;
  selected: number | null;
  tint: (tooth: number) => string | null;
  dimmed: (tooth: number) => boolean;
  onToggleMouth: () => void;
  onSelect: (tooth: number | null) => void;
  reducedMotion: boolean;
};

type Placement = { tooth: Tooth; x: number; z: number; angle: number };
const hinge = 4.2;

function placeArch(upper: boolean): Array<Placement> {
  const radius = upper ? 3.05 : 2.75;
  const depth = radius * 1.18;
  const limit = 1.32;
  const out: Array<Placement> = [];
  for (const tooth of teeth) {
    if (tooth.upper !== upper) { continue; }
    const sign = tooth.quadrant === 1 || tooth.quadrant === 4 ? -1 : 1;
    let along = 0;
    for (const t of teeth) {
      if (t.quadrant === tooth.quadrant && t.position < tooth.position) { along += toothSize(t.kind, upper).width * 0.98; }
    }
    along += toothSize(tooth.kind, upper).width * 0.49;
    const phi = Math.min(along / radius, limit);
    const extra = Math.max(0, along - radius * limit);
    const tx = radius * Math.cos(phi);
    const tz = -depth * Math.sin(phi);
    const len = Math.hypot(tx, tz);
    const x = radius * Math.sin(phi) + extra * tx / len;
    const z = -depth * (1 - Math.cos(phi)) + extra * tz / len;
    const nx = -tz / len;
    const nz = tx / len;
    out.push({ tooth, x: sign * x, z, angle: Math.atan2(sign * nx, nz) });
  }
  return out;
}

function ToothInArch({ placement, upper, props }: { placement: Placement; upper: boolean; props: ArchProps }): ReactNode {
  const geometry = useToothGeometry(placement.tooth.kind, upper);
  const id = placement.tooth.id;
  const tint = props.tint(id);
  const dim = props.dimmed(id);
  const lifted = props.selected === id;
  const cervical = upper ? 0.95 : -0.95;
  const click = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation();
    props.onSelect(lifted ? null : id);
  };
  return (
    <group position={[placement.x, cervical, placement.z]} rotation-y={placement.angle}>
      <mesh geometry={geometry} rotation-z={upper ? Math.PI : 0} visible={!lifted} onClick={click} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
        <meshPhysicalMaterial {...enamelMaterial} color={dim ? "#6b6b72" : "#ffffff"} emissive={tint ?? "#000000"} emissiveIntensity={tint === null ? 0 : 0.42} />
      </mesh>
      {lifted ? (
        <mesh position={[0, upper ? -0.02 : 0.02, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[toothSize(placement.tooth.kind, upper).width * 0.4, 32]} />
          <meshStandardMaterial color="#2a0707" roughness={0.9} />
        </mesh>
      ) : null}
    </group>
  );
}

function Jaw({ upper, props }: { upper: boolean; props: ArchProps }): ReactNode {
  const pivot = useRef<Group>(null);
  const placements = useMemo(() => placeArch(upper), [upper]);
  const curve = useMemo(() => {
    const sorted = placements.toSorted((a, b) => a.x - b.x);
    return new CatmullRomCurve3(sorted.map((p) => new Vector3(p.x * 1.0, 0, p.z - 0.05)));
  }, [placements]);
  useFrame((_, delta) => {
    if (pivot.current === null) { return; }
    const target = props.open ? (upper ? -1.36 : 1.36) : 0;
    const lift = props.open ? (upper ? 0.9 : -0.9) : (upper ? 0.05 : -0.05);
    pivot.current.rotation.x = props.reducedMotion ? target : MathUtils.damp(pivot.current.rotation.x, target, 4, delta);
    pivot.current.position.y = props.reducedMotion ? lift : MathUtils.damp(pivot.current.position.y, lift, 4, delta);
  });
  const gumY = upper ? 1.32 : -1.32;
  const boneY = upper ? 2.05 : -2.05;
  const toggle = (event: ThreeEvent<MouseEvent>): void => { event.stopPropagation(); props.onToggleMouth(); };
  return (
    <group ref={pivot} position={[0, upper ? 0.05 : -0.05, -hinge]}>
      <group position={[0, 0, hinge]}>
        {placements.map((p) => <ToothInArch key={p.tooth.id} placement={p} upper={upper} props={props} />)}
        <mesh position={[0, gumY, 0]} onClick={toggle}>
          <tubeGeometry args={[curve, 96, 0.46, 24, false]} />
          <meshPhysicalMaterial color="#c4666c" roughness={0.42} sheen={1} sheenColor="#ffb7b2" sheenRoughness={0.4} clearcoat={0.35} clearcoatRoughness={0.3} transparent opacity={props.xray ? 0.22 : 1} depthWrite={!props.xray} />
        </mesh>
        <mesh position={[0, boneY, -0.05]} scale={[1, 1.15, 1]} onClick={toggle}>
          <tubeGeometry args={[curve, 96, 0.62, 24, false]} />
          <meshPhysicalMaterial color="#e6d8bb" roughness={0.78} sheen={0.3} transparent opacity={props.xray ? 0.16 : 1} depthWrite={!props.xray} />
        </mesh>
      </group>
    </group>
  );
}

function LiftedTooth({ id, onClose, reducedMotion }: { id: number; onClose: () => void; reducedMotion: boolean }): ReactNode {
  const tooth = teeth.find((t) => t.id === id);
  const group = useRef<Group>(null);
  const geometry = useToothGeometry(tooth?.kind ?? "molar", tooth?.upper ?? true);
  useFrame((state, delta) => {
    if (group.current === null) { return; }
    group.current.scale.setScalar(MathUtils.damp(group.current.scale.x, 1.25, 5, delta));
    if (!reducedMotion) { group.current.rotation.y = state.clock.getElapsedTime() * 0.8; }
  });
  return (
    <group ref={group} position={[4.4, 1.6, 1.2]} scale={0.01}>
      <mesh geometry={geometry} rotation-z={tooth?.upper === true ? Math.PI : 0} onClick={(e) => { e.stopPropagation(); onClose(); }}>
        <meshPhysicalMaterial {...enamelMaterial} />
      </mesh>
    </group>
  );
}

export default function ArchScene(props: ArchProps): ReactNode {
  return (
    <Canvas camera={{ position: [0, 0.4, 17], fov: 38 }} dpr={[1, 2]} gl={{ antialias: false, alpha: true }} onContextMenu={(e) => { e.preventDefault(); }}>
      <StudioLights />
      <group position={[0, 0, 1.2]}>
        <Jaw upper props={props} />
        <Jaw upper={false} props={props} />
      </group>
      {props.selected === null ? null : <LiftedTooth id={props.selected} onClose={() => { props.onSelect(null); }} reducedMotion={props.reducedMotion} />}
      <OrbitControls enablePan={false} minDistance={7} maxDistance={20} minPolarAngle={0.4} maxPolarAngle={2.4} enableDamping />
      <Finish />
    </Canvas>
  );
}
