import { Suspense, useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { MathUtils } from "three";
import type { Group } from "three";
import type { Tooth } from "@/lib/odontogram";
import type { PlacedImplant } from "@/lib/implants";
import { AnatomicTooth } from "./AnatomicTooth";
import { Finish, StudioLights } from "./scene-parts";

type Props = { tooth: Tooth; yaw: number; pitch: number; layers: boolean; reducedMotion: boolean; implant?: PlacedImplant | undefined };

function Turntable({ tooth, yaw, pitch, layers, reducedMotion, implant }: Props): ReactNode {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    const g = group.current;
    if (g === null) { return; }
    const ty = MathUtils.degToRad(yaw);
    const tx = MathUtils.degToRad(pitch);
    g.rotation.y = reducedMotion ? ty : MathUtils.damp(g.rotation.y, ty, 7, delta);
    g.rotation.x = reducedMotion ? tx : MathUtils.damp(g.rotation.x, tx, 7, delta);
  });
  return <group ref={group}><AnatomicTooth id={tooth.id} layers={layers} scale={1.6} implant={implant} /></group>;
}

export default function ToothViewer(props: Props): ReactNode {
  return (
    <Canvas camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: false, alpha: true }}>
      <StudioLights />
      <Suspense fallback={null}><Turntable {...props} /></Suspense>
      <Finish />
    </Canvas>
  );
}
