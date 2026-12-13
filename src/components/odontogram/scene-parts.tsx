import { useEffect } from "react";
import type { ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, N8AO, SMAA, Vignette } from "@react-three/postprocessing";

export function ZoomCamera({ zoom, distance = 9 }: { zoom: number; distance?: number }): ReactNode {
  const { camera, invalidate } = useThree();
  useEffect(() => {
    camera.position.z = distance / zoom;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, distance, zoom, invalidate]);
  return null;
}

export function StudioLights(): ReactNode {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} />
      <directionalLight position={[-6, -2, 4]} intensity={0.5} color="#cfe0ff" />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} position={[0, 4, 6]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-6, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[6, 0, 2]} rotation-y={-Math.PI / 2} scale={[6, 4, 1]} color="#ffe9c4" />
        <Lightformer form="ring" intensity={1.5} position={[0, -4, -4]} scale={4} />
      </Environment>
    </>
  );
}

export function Finish(): ReactNode {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO aoRadius={0.6} intensity={2.2} distanceFalloff={0.8} quality="high" />
      <SMAA />
      <Vignette offset={0.3} darkness={0.55} />
    </EffectComposer>
  );
}

