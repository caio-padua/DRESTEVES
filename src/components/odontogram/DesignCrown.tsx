import { Implant3D } from "./Implant3D";
import type { PlacedImplant } from "@/lib/implants";
import { adjustedImplantSeat } from "@/lib/implant-fit";
import type { ReactNode } from "react";
import { Quaternion, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buccolingual } from "@/lib/arch-teeth";
import { crownSize } from "@/lib/implants";
import { implantSide, implantCrownOpacity, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import type { AnatomicalImplantSeat } from "@/lib/implant-placement";

const templates = new Map<number, RoundedBoxGeometry>();

// Fixed-size reference catalog shared between scans, with no patient data.
export function designCrown(tooth: number): RoundedBoxGeometry {
  const existing = templates.get(tooth);
  if (existing !== undefined) { return existing; }
  const { width, height } = crownSize(tooth);
  const depth = buccolingual(tooth);
  // At half-height the two equatorial rings coincide on short molars,
  // producing zero-area triangles and six uses of each equatorial edge.
  const radius = Math.min(depth * 0.36, width * 0.36, height * 0.49);
  const g = new RoundedBoxGeometry(width, depth, height, 4, radius);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i += 1) {
    const z = p.getZ(i) + height / 2;
    const t = z / height;
    const neck = 0.68 + 0.32 * Math.sin(t * Math.PI * 0.68);
    const incisal = tooth % 10 <= 3 ? 1 - 0.64 * t * t : 1;
    p.setXYZ(i, p.getX(i) * neck, p.getY(i) * neck * incisal, z);
  }
  g.computeVertexNormals(); g.computeBoundingSphere(); templates.set(tooth, g);
  return g;
}

// Show the design crown in the exact local seat used by the fixture.
export function DesignCrown({ tooth, seat, open, onPick }: { tooth: number; seat: AnatomicalImplantSeat; open: boolean; onPick?: ((tooth: number) => void) | undefined }): ReactNode {
  const axis = new Vector3(...seat.axis);
  const origin = new Vector3(...seat.platform).addScaledVector(axis, PLATFORM_BELOW_CEJ_MM);
  return <mesh name={`coroa-proposta-${String(tooth)}`} geometry={designCrown(tooth)} position={origin}
    quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), axis)} onClick={(event): void => { if (event.delta <= 6 && onPick !== undefined) { event.stopPropagation(); onPick(tooth); } }}>
    <meshPhysicalMaterial color="#f8f6f0" clearcoat={0.65} roughness={0.24} transparent={open} opacity={implantCrownOpacity(open)} depthWrite={!open} />
  </mesh>;
}

export function referenceSeat(tooth: number, implant: PlacedImplant): AnatomicalImplantSeat {
  const radius = Math.min(crownSize(tooth).width, buccolingual(tooth)) * 0.31;
  return adjustedImplantSeat({ platform: [0, 0, -PLATFORM_BELOW_CEJ_MM], axis: [0, 0, 1], emergenceRadiusMm: radius, emergenceRadiiMm: [crownSize(tooth).width * 0.31, buccolingual(tooth) * 0.31] }, implant.adjustment);
}

export function PlannedFixture({ tooth, seat, implant, open, onPick }: { tooth: number; seat: AnatomicalImplantSeat; implant: PlacedImplant; open: boolean; onPick?: ((id: number) => void) | undefined }): ReactNode {
  const axis = new Vector3(...seat.axis);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis);
  const distance = PLATFORM_BELOW_CEJ_MM + crownSize(tooth).height;
  const emergence = implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null;
  return <>
    {implant.crown ? <DesignCrown tooth={tooth} seat={seat} open={open} onPick={onPick} /> : null}
    <group position={seat.platform} quaternion={turn} onClick={(e): void => { if (e.delta <= 6 && onPick !== undefined) { e.stopPropagation(); onPick(tooth); } }}>
      <Implant3D tooth={tooth} side={implantSide(tooth)} implant={implant} emergence={emergence} {...(open && implant.crown ? { guideHeightMm: distance } : {})} />
      {open && implant.crown ? <mesh position={[0, distance, 0]}><sphereGeometry args={[0.22, 12, 8]} /><meshBasicMaterial color="#20b6b0" /></mesh> : null}
    </group>
  </>;
}
