import { useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { MathUtils } from "three";
import type { Group } from "three";
import { SolidTooth } from "./real-tooth";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights } from "./scene-parts";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; layers: boolean; reducedMotion: boolean; color: string };

const FIT = 4.6;

function Spin({ scan, tooth, yaw, pitch, layers, reducedMotion, color }: Props): ReactNode {
  const group = useRef<Group>(null);
  const body = scan.bodies.get(tooth);
  useFrame((state, delta) => {
    const g = group.current;
    if (g === null) { return; }
    const spin = reducedMotion ? 0 : state.clock.getElapsedTime() * 0.25;
    const ty = MathUtils.degToRad(yaw) + spin;
    const tx = MathUtils.degToRad(pitch);
    g.rotation.y = reducedMotion ? ty : MathUtils.damp(g.rotation.y, ty, 7, delta);
    g.rotation.x = reducedMotion ? tx : MathUtils.damp(g.rotation.x, tx, 7, delta);
  });
  if (body === undefined) { return null; }
  const { crownHeight, rootLength, axis } = body.solid;
  const scale = FIT / (crownHeight + rootLength);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return <group ref={group}>
    <group scale={scale} rotation={[0, Math.PI, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-axis[0], -axis[1], (rootLength - crownHeight) / 2]}>
          <SolidTooth body={body} color={color} root pulp={layers} placed={false} />
        </group>
      </group>
    </group>
  </group>;
}

export default function RealToothViewer(props: Props): ReactNode {
  return <Canvas camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}><StudioLights /><Spin {...props} /><Finish /></Canvas>;
}
