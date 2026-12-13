import { Suspense } from "react";
import type { ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { MathUtils } from "three";
import type { Tooth } from "@/lib/odontogram";
import type { PlacedImplant } from "@/lib/implants";
import { PlannedFixture, referenceSeat } from "./DesignCrown";
import { AnatomicTooth } from "./AnatomicTooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";

type Props = { gap?: boolean; tooth: Tooth; yaw: number; pitch: number; zoom: number; layers: boolean; crownOpen: boolean; reducedMotion: boolean; implant?: PlacedImplant | undefined };

function Turntable({ tooth, yaw, pitch, layers, crownOpen, implant, gap }: Props): ReactNode {
  if (gap === true && implant !== undefined) {
    return <group rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}><group scale={0.17} rotation={[0, Math.PI, 0]}><group rotation={[-Math.PI / 2, 0, 0]}><PlannedFixture tooth={tooth.id} seat={referenceSeat(tooth.id, implant)} implant={implant} open={crownOpen} /></group></group></group>;
  }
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
