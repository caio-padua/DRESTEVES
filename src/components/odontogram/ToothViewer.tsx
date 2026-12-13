import { Suspense } from "react";
import type { ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { MathUtils } from "three";
import type { Tooth } from "@/lib/odontogram";
import type { PlacedImplant } from "@/lib/implants";
import { AnatomicTooth } from "./AnatomicTooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";

type Props = { tooth: Tooth; yaw: number; pitch: number; zoom: number; layers: boolean; crownOpen: boolean; reducedMotion: boolean; implant?: PlacedImplant | undefined };

function Turntable({ tooth, yaw, pitch, layers, crownOpen, implant }: Props): ReactNode {
  return <group rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}><AnatomicTooth id={tooth.id} layers={layers} scale={1.6} implant={implant} crownOpen={crownOpen} /></group>;
}

export default function ToothViewer(props: Props): ReactNode {
  return (
    <Canvas frameloop="demand" camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: false, alpha: true }}>
      <ZoomCamera zoom={props.zoom} />
      <StudioLights />
      <Suspense fallback={null}><Turntable {...props} /></Suspense>
      <Finish />
    </Canvas>
  );
}
