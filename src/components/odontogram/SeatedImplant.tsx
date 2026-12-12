import { useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Quaternion, Vector3 } from "three";
import type { BufferAttribute, InterleavedBufferAttribute } from "three";
import { cervicalSeat, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import type { Point3 } from "@/lib/implant-placement";
import type { PlacedImplant } from "@/lib/implants";
import { toothModelUrl } from "./anatomy-assets";
import { isMesh } from "./anatomy-materials";
import { Implant3D } from "./Implant3D";

const UP = new Vector3(0, 1, 0);

type SeatProps = {
  id: number;
  implant: PlacedImplant;
  /** Offset that moves anatomy coordinates into the jaw group (minus the hinge). */
  offset: Vector3;
  guessAxis: Vector3;
  unitsPerMm: number;
  side: number;
  showCrown: boolean;
};

function readPoints(position: BufferAttribute | InterleavedBufferAttribute, out: Array<Point3>, apply: (v: Vector3) => Vector3): void {
  const v = new Vector3();
  const step = Math.max(1, Math.floor(position.count / 4000));
  for (let i = 0; i < position.count; i += step) {
    const p = apply(v.fromBufferAttribute(position, i));
    out.push([p.x, p.y, p.z]);
  }
}

/**
 * Seats the fixture from the tooth's own enamel: platform 2 mm below the curved CEJ, on the crown's
 * real long axis, with an emergence profile that widens from the implant to the CEJ outline.
 * @param props - Tooth, chosen implant and the jaw frame.
 * @returns The implant positioned for this tooth's anatomy.
 */
export function SeatedImplant(props: SeatProps): ReactNode {
  const { id, implant, offset, guessAxis, unitsPerMm, side, showCrown } = props;
  const gltf = useGLTF(toothModelUrl(id) ?? "");
  const seat = useMemo(() => {
    const points: Array<Point3> = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!name.startsWith("enamel")) { return; }
      readPoints(node.geometry.getAttribute("position"), points, (v) => v.applyMatrix4(node.matrixWorld));
    });
    return cervicalSeat(points, [guessAxis.x, guessAxis.y, guessAxis.z]);
  }, [gltf, guessAxis]);
  if (seat === null) { return null; }
  const axis = new Vector3(...seat.axis);
  const platform = new Vector3(...seat.center).add(offset).addScaledVector(axis, -PLATFORM_BELOW_CEJ_MM * unitsPerMm);
  const turn = new Quaternion().setFromUnitVectors(UP, axis);
  const emergence = showCrown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: (seat.radius / unitsPerMm) * 0.94 } : null;
  return (
    <group name={`tooth-${String(id)}`} position={platform} quaternion={turn} scale={unitsPerMm}>
      <Implant3D implant={implant} tooth={id} side={side} emergence={emergence} />
    </group>
  );
}
