import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { DoubleSide } from "three";
import type { MeshPhysicalMaterial } from "three";
import { useGLTF } from "@react-three/drei";
import { implantCrownOpacity } from "@/lib/implant-placement";
import { toothModelUrl } from "./anatomy-assets";
import { enamel, isMesh, makeSeeThrough } from "./anatomy-materials";

// Original anatomical crown with its curved cemento-enamel junction; no planar root cut.
export function ImplantCrown({ id, open }: { id: number; open: boolean }): ReactNode {
  const url = toothModelUrl(id) ?? "";
  const gltf = useGLTF(url);
  const { object, materials } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.name = `tooth-${String(id)}`;
    const enamelMaterial = enamel(false);
    const dentinMaterial = enamel(false);
    dentinMaterial.color.set("#e5d9bf");
    dentinMaterial.roughness = 0.38;
    const list: Array<MeshPhysicalMaterial> = [enamelMaterial, dentinMaterial];
    clone.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      const isEnamel = name.startsWith("enamel");
      const isCoronalDentin = name.startsWith("dentin") && !name.startsWith("dentin-radicular");
      node.visible = isEnamel || isCoronalDentin;
      if (!node.visible) { return; }
      const material = isEnamel ? enamelMaterial : dentinMaterial;
      material.side = DoubleSide;
      makeSeeThrough(material, open, isEnamel ? implantCrownOpacity(open) : 0.16);
      node.material = material;
    });
    return { object: clone, materials: list };
  }, [gltf, id, open]);
  useEffect(() => () => { for (const material of materials) { material.dispose(); } }, [materials]);
  return <primitive object={object} />;
}
