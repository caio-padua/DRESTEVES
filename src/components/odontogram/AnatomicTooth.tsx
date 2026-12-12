import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Vector3 } from "three";
import type { MeshPhysicalMaterial } from "three";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh, layer, makeSeeThrough } from "./anatomy-materials";
import { Implant3D } from "./Implant3D";
import { crownSize } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { implantCrownOpacity, implantSide } from "@/lib/implant-placement";

const isRootPart = (name: string): boolean => name.startsWith("cementum") || name.startsWith("dentin-radicular") || name.startsWith("pulp") || name.startsWith("canal");

// Dente anatômico real (esmalte, dentina, cemento, polpa e canais) em pose de atlas.
export function AnatomicTooth({ id, layers, scale, implant, crownOpen = false }: { id: number; layers: boolean; scale: number; implant?: PlacedImplant | undefined; crownOpen?: boolean }): ReactNode {
  const url = toothModelUrl(id) ?? "";
  const gltf = useGLTF(url);
  const withImplant = implant !== undefined;
  const { object, materials, cej, unitsPerMm } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const list: Array<{ name: string; material: MeshPhysicalMaterial }> = [];
    clone.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      const material = layer(name);
      // Com implante, só a coroa original fica: a raiz natural dá lugar ao implante.
      if (material === null || (withImplant && isRootPart(name))) { node.visible = false; return; }
      node.material = material;
      list.push({ name, material });
    });
    clone.applyMatrix4(toothPose(id));
    clone.updateMatrixWorld(true);
    clone.position.sub(new Box3().setFromObject(clone).getCenter(new Vector3()));
    clone.updateMatrixWorld(true);
    const enamelBox = new Box3();
    clone.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (isMesh(node) && name.startsWith("enamel")) { enamelBox.expandByObject(node); }
    });
    const ok = !enamelBox.isEmpty();
    return { object: clone, materials: list, cej: ok ? enamelBox.min.y : 0, unitsPerMm: ok ? (enamelBox.max.y - enamelBox.min.y) / crownSize(id).height : 0.1 };
  }, [gltf, id, withImplant]);
  useEffect(() => {
    for (const { name, material } of materials) {
      if (name.startsWith("enamel") || name.startsWith("cementum")) { makeSeeThrough(material, layers || crownOpen, crownOpen ? implantCrownOpacity(true) : 0.22); }
      if (name.startsWith("dentin")) { makeSeeThrough(material, layers || crownOpen, crownOpen ? 0.2 : 0.45); }
    }
  }, [materials, layers, crownOpen]);
  useEffect(() => () => { for (const { material } of materials) { material.dispose(); } }, [materials]);
  return <group scale={scale}>
    <primitive object={object} />
    {implant === undefined ? null : <group position={[0, cej, 0]} scale={unitsPerMm}><Implant3D implant={implant} tooth={id} side={implantSide(id)} /></group>}
  </group>;
}
