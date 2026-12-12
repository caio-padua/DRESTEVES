import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Color, MeshPhysicalMaterial, Vector3 } from "three";
import { PEARL } from "@/lib/tooth-render";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh } from "./anatomy-materials";

type Props = { tooth: number; bounds: Box3; canal: boolean };

/** Fill sits just inside the scanned surface so the patient's crown stays on the outside. */
const INSET = 0.96;

/**
 * Closed atlas crown of the same FDI tooth, scaled to the scanned crown's width, depth and height,
 * so areas the scanner did not reach show solid tooth instead of an open shell.
 * Tooth frame: z up, cervical at z = 0.
 * @param props - FDI number, scanned crown bounds in the tooth frame and canal view flag.
 * @param props.tooth - FDI tooth number.
 * @param props.bounds - Scanned crown bounds in the tooth frame.
 * @param props.canal - Whether the canal view is on.
 * @returns The fitted atlas crown volume.
 */
export function AtlasCrownFill({ tooth, bounds, canal }: Props): ReactNode {
  const gltf = useGLTF(toothModelUrl(tooth) ?? "");
  const fitted = useMemo(() => {
    const object = gltf.scene.clone(true);
    object.applyMatrix4(toothPose(tooth));
    object.updateMatrixWorld(true);
    const box = new Box3();
    const point = new Vector3();
    const material = new MeshPhysicalMaterial({ color: new Color(PEARL), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.18, transparent: canal, opacity: canal ? 0.3 : 1, depthWrite: !canal });
    object.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!name.startsWith("enamel")) { node.visible = false; return; }
      node.material = material;
      const pos = node.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i += 1) { box.expandByPoint(point.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld)); }
    });
    if (box.isEmpty()) { return null; }
    const atlas = box.getSize(new Vector3());
    const scan = bounds.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const scale: [number, number, number] = [
      (scan.x * INSET) / Math.max(atlas.x, 1e-6),
      (scan.z * INSET) / Math.max(atlas.y, 1e-6),
      (scan.y * INSET) / Math.max(atlas.z, 1e-6),
    ];
    const offset: [number, number, number] = [-centre.x, -box.min.y, -centre.z];
    return { object, material, scale, offset };
  }, [gltf, tooth, bounds, canal]);
  useEffect(() => () => { fitted?.material.dispose(); }, [fitted]);
  if (fitted === null) { return null; }
  const cx = (bounds.min.x + bounds.max.x) / 2;
  const cy = (bounds.min.y + bounds.max.y) / 2;
  // Atlas tem coroa em +Y; o referencial do dente tem coroa em +Z.
  return <group position={[cx, cy, Math.max(0, bounds.min.z) + scanLift(bounds)]} rotation={[Math.PI / 2, 0, 0]}>
    <group scale={fitted.scale}><group position={fitted.offset}><primitive object={fitted.object} /></group></group>
  </group>;
}

/**
 * @param bounds - Scanned crown bounds in the tooth frame.
 * @returns Lift that centres the inset fill vertically inside the scanned crown.
 */
function scanLift(bounds: Box3): number {
  return (bounds.max.z - bounds.min.z) * (1 - INSET) * 0.5;
}
