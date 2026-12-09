import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { BufferGeometry, Float32BufferAttribute, Color } from "three";
import type { Mesh } from "three";
import { toothTurnSeconds } from "@/lib/smile-comparison";

function crownGeometry(): BufferGeometry {
  const vertices: Array<number> = [];
  const indices: Array<number> = [];
  const rows = 48;
  const sides = 64;
  for (let row = 0; row <= rows; row += 1) {
    const t = row / rows;
    const y = 1.25 - t * 2.5;
    const cap = Math.min(1, Math.sin(Math.PI * t) * 9);
    const width = (0.52 + 0.31 * Math.sin(t * Math.PI * 0.72)) * cap;
    const depth = (0.36 + 0.1 * Math.sin(t * Math.PI) - 0.17 * t) * cap;
    for (let side = 0; side <= sides; side += 1) {
      const angle = side / sides * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const x = width * Math.sign(cos) * Math.pow(Math.abs(cos), 0.72);
      const groove = 0.025 * Math.cos(x * 12) * Math.sin(t * Math.PI);
      const z = depth * sin + (sin > 0 ? groove : 0.09 * Math.sin(t * Math.PI));
      vertices.push(x, y + 0.015 * Math.cos(x * 10) * Math.pow(t, 12), z);
      if (row < rows && side < sides) {
        const a = row * (sides + 1) + side;
        const b = a + sides + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function Crown({ color, reducedMotion }: { color: Color; reducedMotion: boolean }): ReactNode {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(crownGeometry, []);
  useEffect(() => () => { geometry.dispose(); }, [geometry]);
  useFrame(({ clock }) => {
    if (mesh.current !== null) {
      mesh.current.rotation.y = reducedMotion ? 0.35 : clock.getElapsedTime() * Math.PI * 2 / toothTurnSeconds;
    }
  });
  return <mesh ref={mesh} geometry={geometry} rotation={[0.06, 0, 0]}><meshPhysicalMaterial color={color} roughness={0.3} metalness={0} clearcoat={0.3} clearcoatRoughness={0.22} transmission={0} opacity={1} /></mesh>;
}

export default function ToothScene({ shade }: { shade: string }): ReactNode {
  const stage = useRef<HTMLDivElement>(null);
  const [color, setColor] = useState(new Color());
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    if (stage.current !== null) {
      const sample = stage.current.querySelector(".tooth-color-probe");
      if (sample !== null) {
        const rgb = getComputedStyle(sample).backgroundColor;
        // Canvas resolves the theme's OKLCH color into sRGB for the renderer.
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (context !== null) {
          context.fillStyle = rgb;
          context.fillRect(0, 0, 1, 1);
          const pixel = context.getImageData(0, 0, 1, 1).data;
          setColor(new Color(`rgb(${String(pixel[0] ?? 255)},${String(pixel[1] ?? 255)},${String(pixel[2] ?? 255)})`));
        }
      }
    }
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const update = (): void => { setReducedMotion(query.matches); };
    query.addEventListener("change", update);
    return () => { query.removeEventListener("change", update); };
  }, [shade]);
  return <div ref={stage} className="tooth-volume shade-sample" data-shade={shade} data-scene-ready="true">
    <span className="tooth-color-probe" aria-hidden="true" />
    <Canvas camera={{ position: [0, 0, 5.2], fov: 36 }} dpr={[1, 1.5]} gl={{ alpha: true }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 4, 5]} intensity={2.5} />
      <Environment resolution={64}><Lightformer intensity={3} position={[-3, 2, 4]} scale={[3, 5, 1]} /><Lightformer intensity={2} position={[3, 0, -3]} scale={[2, 5, 1]} /></Environment>
      <Crown color={color} reducedMotion={reducedMotion} />
    </Canvas>
  </div>;
}