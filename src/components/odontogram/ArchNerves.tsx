import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { neurovascularModelUrl } from "./anatomy-assets";
import { isMesh, nerve } from "./anatomy-materials";

const UPPER = /maxillary|infraorbital|superior-alveolar|greater-palatine|nasopalatine/u;
const LOWER = /mandibular|inferior-alveolar|incisive|mental|lingual|buccal/u;

// Local oral nerves from the atlas, already fitted to the same jaws as the basic arch.
export function ArchNerves({ upper }: { upper: boolean }): ReactNode {
  const gltf = useGLTF(neurovascularModelUrl);
  const { object, materials } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const material = nerve();
    const pattern = upper ? UPPER : LOWER;
    clone.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      node.visible = name.includes("nerve") && pattern.test(name);
      node.material = material;
    });
    return { object: clone, materials: [material] };
  }, [gltf, upper]);
  useEffect(() => () => { for (const material of materials) { material.dispose(); } }, [materials]);
  return <group name={upper ? "nerves-upper" : "nerves-lower"}><primitive object={object} /></group>;
}

