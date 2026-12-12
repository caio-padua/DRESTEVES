import { useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Plane, Vector3 } from "three";
import type { BufferGeometry, Group, MeshPhysicalMaterial } from "three";
import { smoothAtlasSurface } from "@/lib/scan-surface-finish";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh, layer } from "./anatomy-materials";

type Props = { tooth: number; neckRadius: number; axis: readonly [number, number]; canal: boolean };

/**
 * Atlas root (BodyParts3D) of the same FDI tooth, cut at its cemento-enamel junction,
 * scaled to the real crown's neck and seated under it (tooth frame: z up, neck at z = 0).
 * @param props - FDI number, real neck radius in mm and crown axis offset.
 * @returns The fitted anatomical root.
 */
export function AtlasRoot(props: Props): ReactNode {
  const { tooth, neckRadius, axis, canal } = props;
  const gl = useThree((s) => s.gl);
  const gltf = useGLTF(toothModelUrl(tooth) ?? "");
  const fitted = useMemo(() => {
    const pose = toothPose(tooth);
    const object = gltf.scene.clone(true);
    object.applyMatrix4(pose);
    object.updateMatrixWorld(true);
    // Junção cemento-esmalte: ponto mais baixo do esmalte do atlas.
    let cej = Number.POSITIVE_INFINITY;
    const e = new Vector3();
    object.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!isMesh(node) || !name.startsWith("enamel")) { return; }
      const pos = node.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i += 1) { e.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld); cej = Math.min(cej, e.y); }
    });
    if (!Number.isFinite(cej)) { cej = 0; }
    let hasRadicularDentin = false;
    object.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (isMesh(node) && name.startsWith("dentin-radicular")) { hasRadicularDentin = true; }
    });
    const isSurface = (name: string): boolean => hasRadicularDentin ? name.startsWith("dentin-radicular") : name.startsWith("cementum");
    // Largura do atlas no colo: raio médio dos vértices perto da junção.
    let sum = 0;
    let count = 0;
    const v = new Vector3();
    object.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!isMesh(node) || !isSurface(name)) { return; }
      const pos = node.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i += 3) {
        v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        if (Math.abs(v.y - cej) < 0.06) { sum += Math.hypot(v.x, v.z); count += 1; }
      }
    });
    const atlasNeck = count > 0 ? sum / count : 0.4;
    const cut = new Plane(new Vector3(0, -1, 0), cej + 0.04);
    const mats: Array<MeshPhysicalMaterial> = [];
    const geometries: Array<BufferGeometry> = [];
    object.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      const material = layer(name);
      const internal = name.startsWith("pulp") || name.startsWith("canal");
      if (material === null || (!isSurface(name) && !(canal && internal))) { node.visible = false; return; }
      if (isSurface(name)) {
        node.geometry = smoothAtlasSurface(node.geometry);
        geometries.push(node.geometry);
      }
      if (internal) {
        node.renderOrder = 3;
      } else {
        // Uma única superfície externa evita sobreposição com as camadas internas.
        material.color.set("#f6f3ee");
        material.roughness = 0.2;
        material.metalness = 0;
        material.clearcoat = 1;
        material.clearcoatRoughness = 0.06;
        material.transparent = canal;
        material.opacity = canal ? 0.34 : 1;
        material.depthWrite = !canal;
      }
      material.clippingPlanes = [cut];
      material.clipShadows = true;
      node.material = material;
      mats.push(material);
    });
    return { object, scale: (neckRadius * 1.1) / atlasNeck, cej, mats, geometries, cut, local: cut.clone() };
  }, [gltf, tooth, neckRadius, canal]);
  const holder = useRef<Group>(null);
  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  // Planos de corte são em coordenadas de mundo: acompanham o giro do dente.
  useFrame(() => {
    const g = holder.current;
    if (g === null) { return; }
    g.updateMatrixWorld(true);
    fitted.cut.copy(fitted.local).applyMatrix4(g.matrixWorld);
  });
  useEffect(() => () => {
    for (const m of fitted.mats) { m.dispose(); }
    for (const geometry of fitted.geometries) { geometry.dispose(); }
  }, [fitted]);
  // Atlas tem coroa em +Y; o referencial do dente tem coroa em +Z.
  return <group position={[axis[0], axis[1], 0.15]} rotation={[Math.PI / 2, 0, 0]} scale={fitted.scale}>
    <group position={[0, -fitted.cej, 0]}><group ref={holder}><primitive object={fitted.object} /></group></group>
  </group>;
}
