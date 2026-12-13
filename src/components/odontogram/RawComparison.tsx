import { useEffect, useMemo } from "react";
import type { ReactNode, RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AmbientLight,
  DirectionalLight,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  Scene,
  Vector4,
} from "three";
import type { BufferGeometry, Group } from "three";

type ComparisonScene = {
  scene: Scene;
  material: MeshStandardMaterial;
  top: Mesh | null;
  bottom: Mesh | null;
  old: Vector4;
};
type Layer = { geometry: BufferGeometry | null; frame: RefObject<Group | null>; visible: boolean };
// Second pass on a scissored region, reusing the original vertex buffer, world matrices and camera.
export function RawComparison({
  upper,
  lower,
  split,
}: {
  upper: Layer;
  lower: Layer;
  split: number;
}): ReactNode {
  const data = useMemo((): ComparisonScene => {
    const scene = new Scene();
    const material = new MeshStandardMaterial({ color: "#dfd9ce", side: DoubleSide });
    const sun = new DirectionalLight(0xff_ff_ff, 2);
    sun.position.set(4, 6, 8);
    scene.add(sun, new AmbientLight(0xff_ff_ff, 1.1));
    function make(g: BufferGeometry | null): Mesh | null {
      if (g === null) {
        return null;
      }
      const mesh = new Mesh(g, material);
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      return mesh;
    }
    return {
      scene,
      material,
      top: make(upper.geometry),
      bottom: make(lower.geometry),
      old: new Vector4(),
    };
  }, [upper.geometry, lower.geometry]);
  useEffect(
    (): (() => void) => (): void => {
      data.material.dispose();
    },
    [data],
  );
  useFrame(({ camera, gl, size }): void => {
    function sync(mesh: Mesh | null, layer: Layer): void {
      if (mesh === null || layer.frame.current === null) {
        return;
      }
      layer.frame.current.updateWorldMatrix(true, false);
      mesh.matrix.copy(layer.frame.current.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.visible = layer.visible;
    }
    sync(data.top, upper);
    sync(data.bottom, lower);
    const test = gl.getScissorTest();
    gl.getScissor(data.old);
    gl.setScissor(0, 0, Math.round((size.width * split) / 100), size.height);
    gl.setScissorTest(true);
    try {
      gl.clear(true, true, true);
      gl.render(data.scene, camera);
    } finally {
      gl.setScissor(data.old);
      gl.setScissorTest(test);
    }
  }, 2);
  return null;
}
