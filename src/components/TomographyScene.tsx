import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { DoubleSide, MeshStandardMaterial } from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import type { TomographyVolume } from "@/lib/tomography";

function Surface({ volume, threshold, detail }: { volume: TomographyVolume; threshold: number; detail: number }): ReactNode {
  const surface = useMemo(() => {
    const resolution = detail;
    const material = new MeshStandardMaterial({ color: "#e9e1ce", roughness: 0.35, metalness: 0.04, side: DoubleSide });
    const mesh = new MarchingCubes(resolution, material, false, false, 250_000);
    mesh.isolation = threshold;
    mesh.field.fill(-10_000);
    const first = volume.slices[0];
    if (first === undefined) { return { mesh, material }; }
    const usable = resolution - 5;
    const sample = (x: number, y: number, z: number): number => {
      const x0 = Math.floor(x); const y0 = Math.floor(y); const z0 = Math.floor(z);
      const tx = x - x0; const ty = y - y0; const tz = z - z0;
      const at = (dx: number, dy: number, dz: number): number => volume.slices[Math.min(volume.slices.length-1,z0+dz)]?.pixels[Math.min(first.rows-1,y0+dy)*first.columns+Math.min(first.columns-1,x0+dx)] ?? -10_000;
      const plane = (dz: number): number => (at(0,0,dz)*(1-tx)+at(1,0,dz)*tx)*(1-ty)+(at(0,1,dz)*(1-tx)+at(1,1,dz)*tx)*ty;
      return plane(0)*(1-tz)+plane(1)*tz;
    };
    for (let z = 2; z < resolution - 2; z++) {
      const depth = (z-2) / usable * (volume.slices.length-1);
      for (let y = 2; y < resolution - 2; y++) {
        const row = (y-2) / usable * (first.rows-1);
        for (let x = 2; x < resolution - 2; x++) {
          const column = (x-2) / usable * (first.columns-1);
          mesh.field[x+y*resolution+z*resolution*resolution] = sample(column, row, depth);
        }
      }
    }
    mesh.update();
    const extents = [(first.columns-1)*volume.spacing[0], (first.rows-1)*volume.spacing[1], (volume.slices.length-1)*volume.spacing[2]];
    const max = Math.max(...extents);
    // MarchingCubes coordinates range -1..1: preserve the physical aspect ratio.
    mesh.scale.set((extents[0] ?? 1)/max*4, (extents[1] ?? 1)/max*4, (extents[2] ?? 1)/max*4);
    return { mesh, material };
  }, [volume, threshold, detail]);
  useEffect(() => () => { surface.mesh.geometry.dispose(); surface.material.dispose(); }, [surface]);
  return <group rotation={[-Math.PI/2, 0, Math.PI]}><primitive object={surface.mesh} /></group>;
}

export default function TomographyScene({ volume, threshold, detail, reset }: { volume: TomographyVolume; threshold: number; detail: number; reset: number }): ReactNode {
  return <Canvas frameloop="demand" camera={{ position: [0, 1, 13], fov: 42 }} dpr={[1, 1.5]} onContextMenu={(event) => { event.preventDefault(); }}>
    <ambientLight intensity={0.8} /><directionalLight position={[4, 6, 8]} intensity={2} /><directionalLight position={[-4, -2, 3]} intensity={0.7} />
    <Surface volume={volume} threshold={threshold} detail={detail} />
    <OrbitControls key={reset} enableDamping={false} zoomSpeed={0.6} minDistance={5} maxDistance={30} />
  </Canvas>;
}
