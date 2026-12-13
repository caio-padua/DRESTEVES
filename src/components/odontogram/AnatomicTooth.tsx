import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Quaternion, Vector3 } from "three";
import type { MeshPhysicalMaterial } from "three";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh, layer, makeSeeThrough } from "./anatomy-materials";
import { Implant3D } from "./Implant3D";
import { crownSize } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { implantCrownOpacity, implantSeatFromCrown, implantSide, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";

const isRootPart = (name: string): boolean => name.startsWith("cementum") || name.startsWith("dentin-radicular") || name.startsWith("pulp") || name.startsWith("canal");

// Dente anatômico real (esmalte, dentina, cemento, polpa e canais) em pose de atlas.
export function AnatomicTooth({ id, layers, scale, implant, crownOpen = false }: { id: number; layers: boolean; scale: number; implant?: PlacedImplant | undefined; crownOpen?: boolean }): ReactNode {
  const url = toothModelUrl(id) ?? "";
  const gltf = useGLTF(url);
  const withImplant = implant !== undefined;
  const crownRemoved = implant !== undefined && !implant.crown;
  const { object, materials, seat, unitsPerMm } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const list: Array<{ name: string; material: MeshPhysicalMaterial }> = [];
    clone.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      const material = layer(name);
      // A raiz natural sai; em "Só implante", a coroa também sai.
      if (material === null || (withImplant && (crownRemoved || isRootPart(name)))) { node.visible = false; return; }
      node.material = material;
      list.push({ name, material });
    });
    clone.applyMatrix4(toothPose(id));
    clone.updateMatrixWorld(true);
    clone.position.sub(new Box3().setFromObject(clone).getCenter(new Vector3()));
    clone.updateMatrixWorld(true);
    const enamelBox = new Box3();
    const enamelPoints: Array<number> = [];
    const point = new Vector3();
    clone.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!isMesh(node) || !name.startsWith("enamel")) { return; }
      enamelBox.expandByObject(node);
      const position = node.geometry.getAttribute("position");
      const step = Math.max(1, Math.floor(position.count / 4000));
      for (let index = 0; index < position.count; index += step) {
        point.fromBufferAttribute(position, index).applyMatrix4(node.matrixWorld);
        enamelPoints.push(point.x, point.y, point.z);
      }
    });
    const ok = !enamelBox.isEmpty();
    const perMm = ok ? (enamelBox.max.y - enamelBox.min.y) / crownSize(id).height : 0.1;
    return { object: clone, materials: list, seat: implantSeatFromCrown(enamelPoints, [0, 1, 0], perMm), unitsPerMm: perMm };
  }, [gltf, id, withImplant, crownRemoved]);
  useEffect(() => {
    for (const { name, material } of materials) {
      if (name.startsWith("enamel") || name.startsWith("cementum")) { makeSeeThrough(material, layers || crownOpen, crownOpen ? implantCrownOpacity(true) : 0.22); }
      if (name.startsWith("dentin")) { makeSeeThrough(material, layers || crownOpen, crownOpen ? 0.2 : 0.45); }
    }
  }, [materials, layers, crownOpen]);
  useEffect(() => () => { for (const { material } of materials) { material.dispose(); } }, [materials]);
  const axis = seat === null ? null : new Vector3(...seat.axis);
  return <group scale={scale}>
    <primitive object={object} />
    {implant === undefined || seat === null || axis === null ? null : <group name={`isolated-atlas-implant-${String(id)}`} position={seat.platform} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis)} scale={unitsPerMm}><Implant3D implant={implant} tooth={id} side={implantSide(id)} emergence={implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null} /></group>}
  </group>;
}
