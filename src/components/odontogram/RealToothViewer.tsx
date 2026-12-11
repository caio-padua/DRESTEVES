import { useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { DoubleSide, MathUtils } from "three";
import type { Group } from "three";
import { crownOf, RootCones } from "./real-tooth";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights } from "./scene-parts";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; layers: boolean; reducedMotion: boolean; color: string };

const SCALE = 0.17;

function Spin({ scan, tooth, yaw, pitch, layers, reducedMotion, color }: Props): ReactNode {
  const group = useRef<Group>(null);
  const crown = useMemo(() => crownOf(scan, tooth), [scan, tooth]);
  useEffect(() => () => { crown?.dispose(); }, [crown]);
  const site = scan.seg.sites.find((s) => s.tooth === tooth);
  const roots = scan.seg.roots.filter((r) => r.tooth === tooth);
  useFrame((state, delta) => {
    const g = group.current;
    if (g === null) { return; }
    const spin = reducedMotion ? 0 : state.clock.getElapsedTime() * 0.25;
    const ty = MathUtils.degToRad(yaw) + spin;
    const tx = MathUtils.degToRad(pitch);
    g.rotation.y = reducedMotion ? ty : MathUtils.damp(g.rotation.y, ty, 7, delta);
    g.rotation.x = reducedMotion ? tx : MathUtils.damp(g.rotation.x, tx, 7, delta);
  });
  if (crown === null || site === undefined) { return null; }
  const upper = scan.jaw === "upper";
  // Coroa para cima, face vestibular voltada para a câmera.
  const turn = Math.PI / 2 - site.theta;
  const avgLength = roots.reduce((a, r) => a + r.length, 0) / Math.max(roots.length, 1);
  return <group ref={group}>
    <group position={[0, (avgLength * SCALE) / 2 - 1.2, 0]} scale={SCALE}>
      <group rotation={[upper ? Math.PI / 2 : -Math.PI / 2, 0, 0]}><group rotation={[0, 0, upper ? turn : -Math.PI / 2 - site.theta]}>
        <mesh geometry={crown}><meshPhysicalMaterial color={color} roughness={0.32} clearcoat={0.5} clearcoatRoughness={0.2} side={DoubleSide} transparent={layers} opacity={layers ? 0.45 : 1} /></mesh>
        <RootCones roots={roots} jaw={scan.jaw} pulp={layers} origin={site.position} see />
      </group></group>
    </group>
  </group>;
}

export default function RealToothViewer(props: Props): ReactNode {
  return <Canvas camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}><StudioLights /><Spin {...props} /><Finish /></Canvas>;
}
