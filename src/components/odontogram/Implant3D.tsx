import { useMemo } from "react";
import type { ReactNode } from "react";
import { LatheGeometry, MathUtils, Vector2 } from "three";
import { implantConnection } from "@/lib/implant-placement";
import { implantMaterials, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

const PITCH = 0.8;

type ImplantProps = { implant: PlacedImplant; tooth: number; side: number };

// External surface of the osseous fixture, from its apical end to the cervical platform.
function fixtureProfile(form: string, diameter: number, length: number): Array<Vector2> {
  const radius = diameter / 2;
  const points: Array<Vector2> = [new Vector2(0, -length), new Vector2(radius * 0.42, -length)];
  if (form === "basal") {
    for (let y = -length; y < 0; y += 0.2) {
      const disc = Math.abs(y + length * 0.8) < 0.35 || Math.abs(y + length * 0.55) < 0.35;
      points.push(new Vector2(disc ? radius : radius * 0.42, y));
    }
  } else {
    for (let y = -length + 0.4; y < -0.3; y += PITCH / 2) {
      const progress = (y + length) / length;
      const core = form === "conico" ? radius * (0.58 + 0.28 * progress) : radius * 0.8;
      const thread = form === "conico" ? radius * (0.7 + 0.3 * progress) : radius;
      points.push(new Vector2(core, y), new Vector2(thread, y + PITCH / 4));
    }
  }
  points.push(new Vector2(radius * 0.94, 0), new Vector2(0, 0));
  return points;
}

/**
 * Only the fixture and its internal connection are drawn. The patient's/atlas crown is rendered
 * separately and is never replaced or scaled here. Only the bone fixture has x-ray visibility;
 * the connection uses normal depth testing and cannot appear in front of the crown or gingiva.
 * @param props - Chosen implant, FDI tooth and side for tilted fixtures.
 * @returns The fixture and its internal connection, without a generated crown.
 */
export function Implant3D(props: ImplantProps): ReactNode {
  const { implant, tooth, side } = props;
  const type = implantTypes.find((candidate) => candidate.id === implant.type);
  const material = implantMaterials.find((candidate) => candidate.id === implant.material);
  const connection = implantConnection(tooth, implant.type);
  const fixture = useMemo(
    () => type === undefined ? null : new LatheGeometry(fixtureProfile(type.form, type.diameter, type.length), 40),
    [type],
  );
  if (type === undefined || material === undefined || connection === null || fixture === null) { return null; }
  const surface = { color: material.color, metalness: material.metal ? 1 : 0, roughness: material.metal ? 0.32 : 0.25 };
  const tilt = MathUtils.degToRad(type.tilt) * side;
  const abutmentHeight = connection.abutmentTop;
  return (
    <group name={`implant-${String(tooth)}`}>
      <group name="implant-fixture" rotation={[0, 0, tilt]} renderOrder={2}>
        {type.form === "subperiosteo" ? (
          <>
            <mesh position={[0, -1.5, 0]}><cylinderGeometry args={[1.2, 1.5, 3, 24]} /><meshStandardMaterial {...surface} depthTest={false} /></mesh>
            {[-2.5, 2.5].map((x) => <group key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><mesh rotation={[0, 0, Math.PI]}><torusGeometry args={[4, 0.4, 12, 32, Math.PI]} /><meshStandardMaterial {...surface} depthTest={false} /></mesh></group>)}
            <mesh position={[0, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 5.8, 12]} /><meshStandardMaterial {...surface} depthTest={false} /></mesh>
          </>
        ) : <mesh geometry={fixture}><meshStandardMaterial {...surface} depthTest={false} /></mesh>}
      </group>
      <mesh name="implant-connection" position={[0, abutmentHeight / 2, 0]}>
        <cylinderGeometry args={[type.diameter * 0.28, type.diameter * 0.4, abutmentHeight, 32]} />
        <meshStandardMaterial color={material.color} metalness={material.metal ? 1 : 0} roughness={0.3} />
      </mesh>
    </group>
  );
}
