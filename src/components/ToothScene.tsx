import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, useTexture } from "@react-three/drei";
import { BufferGeometry, Float32BufferAttribute, SRGBColorSpace } from "three";
import type { Mesh } from "three";
import { toothTurnSeconds } from "@/lib/smile-comparison";
import { toothSection } from "@/lib/tooth-shape";
import { shadeImage } from "@/lib/shade-images";

function toothGeometry(): BufferGeometry {
  const vertices: Array<number> = [];
  const uv: Array<number> = [];
  const indices: Array<number> = [];
  const rearIndices: Array<number> = [];
  const geometry = new BufferGeometry();
  const rows = 96;
  const sides = 64;
  for (let row = 0; row <= rows; row += 1) {
    const t = row / rows;
    const section = toothSection(t);
    const width = (section.right - section.left) * 0.94;
    const cap = Math.min(1, Math.sin(Math.PI * t) * 25);
    for (let side = 0; side <= sides; side += 1) {
      const angle = side / sides * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const x = width * cos * cap;
      const depth = Math.min(section.depth, width * 0.8);
      const z = depth * sin + (sin < 0 && t < 0.45 ? 0.045 * Math.sin(t / 0.45 * Math.PI) : 0);
      vertices.push(x, 1.75 - t * 3.5, z);
      uv.push((section.left + section.right) / 2 + (section.right - section.left) * cos * 0.48, 1 - (16 + t * 694) / 736);
      if (row < rows && side < sides) {
        const a = row * (sides + 1) + side;
        const b = a + sides + 1;
        const face = Math.sin((side + 0.5) / sides * Math.PI * 2) >= 0 ? indices : rearIndices;
        face.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.addGroup(0, indices.length, 0);
  geometry.addGroup(indices.length, rearIndices.length, 1);
  geometry.setIndex([...indices, ...rearIndices]);
  geometry.computeVertexNormals();
  return geometry;
}

function Tooth({ shade, reducedMotion, stage }: { shade: string; reducedMotion: boolean; stage: RefObject<HTMLDivElement | null> }): ReactNode {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(toothGeometry, []);
  const [front, back] = useTexture([shadeImage("tooth-front", shade), shadeImage("tooth-back", shade)]);
  useEffect(() => {
    for (const texture of [front, back]) {
      if (texture !== undefined) { texture.colorSpace = SRGBColorSpace; }
    }
  }, [front, back]);
  useEffect(() => () => { geometry.dispose(); }, [geometry]);
  useFrame(({ clock }) => {
    if (mesh.current !== null) {
      mesh.current.rotation.y = reducedMotion ? 0.35 : clock.getElapsedTime() * Math.PI * 2 / toothTurnSeconds;
      if (stage.current !== null) { stage.current.dataset['sceneReady'] = "true"; }
    }
  });
  return <mesh ref={mesh} geometry={geometry}>
    <meshPhysicalMaterial attach="material-0" map={front ?? null} roughness={0.42} clearcoat={0.12} transmission={0} opacity={1} />
    <meshPhysicalMaterial attach="material-1" map={back ?? null} roughness={0.42} clearcoat={0.12} transmission={0} opacity={1} />
  </mesh>;
}

export default function ToothScene({ shade }: { shade: string }): ReactNode {
  const stage = useRef<HTMLDivElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const update = (): void => { setReducedMotion(query.matches); };
    query.addEventListener("change", update);
    return () => { query.removeEventListener("change", update); };
  }, []);
  return <div ref={stage} className="tooth-volume">
    <Canvas camera={{ position: [0, 0, 6.3], fov: 36 }} dpr={[1, 1.5]} gl={{ alpha: true }}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 4, 5]} intensity={1.1} />
      <Environment resolution={64}><Lightformer intensity={1} position={[-3, 2, 4]} scale={[3, 5, 1]} /><Lightformer intensity={1} position={[3, 0, -3]} scale={[2, 5, 1]} /></Environment>
      <Suspense fallback={null}><Tooth shade={shade} reducedMotion={reducedMotion} stage={stage} /></Suspense>
    </Canvas>
  </div>;
}
