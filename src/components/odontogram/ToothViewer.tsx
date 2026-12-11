import { useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { MathUtils } from "three";
import type { Group } from "three";
import type { Tooth } from "@/lib/odontogram";
import { Finish, StudioLights, enamelMaterial, useToothGeometry } from "./scene-parts";

function Spinning({ tooth, yaw, pitch, reducedMotion }: { tooth: Tooth; yaw: number; pitch: number; reducedMotion: boolean }): ReactNode {
  const group = useRef<Group>(null);
  const geometry = useToothGeometry(tooth.kind, tooth.upper);
  useFrame((_, delta) => {
    const g = group.current;
    if (g === null) { return; }
    const ty = MathUtils.degToRad(yaw);
    const tx = MathUtils.degToRad(pitch);
    g.rotation.y = reducedMotion ? ty : MathUtils.damp(g.rotation.y, ty, 7, delta);
    g.rotation.x = reducedMotion ? tx : MathUtils.damp(g.rotation.x, tx, 7, delta);
  });
  return (
    <group ref={group}>
      <mesh geometry={geometry} position={[0, -0.3, 0]} scale={1.55}>
        <meshPhysicalMaterial {...enamelMaterial} transmission={0.12} thickness={1.4} attenuationColor="#f3e3c0" attenuationDistance={2.5} />
      </mesh>
    </group>
  );
}

export default function ToothViewer({ tooth, yaw, pitch, reducedMotion }: { tooth: Tooth; yaw: number; pitch: number; reducedMotion: boolean }): ReactNode {
  return (
    <Canvas camera={{ position: [0, 0, 7.4], fov: 34 }} dpr={[1, 2]} gl={{ antialias: false, alpha: true }}>
      <StudioLights />
      <Spinning tooth={tooth} yaw={yaw} pitch={pitch} reducedMotion={reducedMotion} />
      <Finish />
    </Canvas>
  );
}
