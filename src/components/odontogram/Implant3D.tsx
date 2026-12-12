import { useMemo } from "react";
import type { ReactNode } from "react";
import { LatheGeometry, MathUtils, Vector2 } from "three";
import { implantConnection } from "@/lib/implant-placement";
import { implantMaterials, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

const PITCH = 0.6;

export type Emergence = { heightMm: number; radiusMm: number };

type ImplantProps = { implant: PlacedImplant; tooth: number; side: number; emergence?: Emergence | null };

// Transmucosal emergence: concave flare from the implant platform to the CEJ outline, so the crown
// margin meets the gingiva instead of a narrow post standing under a wide crown.
function emergenceProfile(platform: number, emergence: Emergence): Array<Vector2> {
  const points: Array<Vector2> = [new Vector2(0, 0)];
  const steps = 16;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const flare = t * t * (3 - 2 * t) * 0.35 + t * t * 0.65;
    points.push(new Vector2(platform + (emergence.radiusMm - platform) * flare, t * emergence.heightMm));
  }
  points.push(new Vector2(0, emergence.heightMm));
  return points;
}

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
      // Rounded thread crest and root so the fixture reads as a machined part, not a sawtooth drawing.
      points.push(new Vector2(core, y), new Vector2(core + (thread - core) * 0.7, y + PITCH * 0.15), new Vector2(thread, y + PITCH * 0.25), new Vector2(core + (thread - core) * 0.7, y + PITCH * 0.35));
    }
  }
  points.push(new Vector2(radius * 0.9, -0.3), new Vector2(radius * 0.96, -0.12), new Vector2(radius * 0.92, 0), new Vector2(0, 0));
  return points;
}

/**
 * Only the fixture and its internal connection are drawn. The patient's/atlas crown is rendered
 * separately and is never replaced or scaled here. All parts use normal depth testing: the fixture shows
 * only through the transparent tissue of the implanted jaw and never in front of the crown.
 * @param props - Chosen implant, FDI tooth and side for tilted fixtures.
 * @returns The fixture and its internal connection, without a generated crown.
 */
export function Implant3D(props: ImplantProps): ReactNode {
  const { implant, tooth, side } = props;
  const emergence = props.emergence ?? null;
  const type = implantTypes.find((candidate) => candidate.id === implant.type);
  const material = implantMaterials.find((candidate) => candidate.id === implant.material);
  const connection = implantConnection(tooth, implant.type);
  const fixture = useMemo(
    () => type === undefined ? null : new LatheGeometry(fixtureProfile(type.form, type.diameter, type.length), 128),
    [type],
  );
  const collar = useMemo(
    () => (type === undefined || emergence === null ? null : new LatheGeometry(emergenceProfile(type.diameter * 0.46, { heightMm: emergence.heightMm, radiusMm: emergence.radiusMm }), 96)),
    [type, emergence?.heightMm, emergence?.radiusMm],
  );
  if (type === undefined || material === undefined || connection === null || fixture === null) { return null; }
  const surface = {
    color: material.color,
    metalness: material.metal ? 0.95 : 0,
    roughness: material.metal ? 0.22 : 0.18,
    clearcoat: material.metal ? 0.6 : 1,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.4,
  };
  const tilt = MathUtils.degToRad(type.tilt) * side;
  const base = emergence?.heightMm ?? 0;
  const abutmentHeight = connection.abutmentTop + base;
  return (
    <group name={`implant-${String(tooth)}`}>
      <group name="implant-fixture" rotation={[0, 0, tilt]}>
        {type.form === "subperiosteo" ? (
          <>
            <mesh position={[0, -1.5, 0]}><cylinderGeometry args={[1.2, 1.5, 3, 64]} /><meshPhysicalMaterial {...surface} /></mesh>
            {[-2.5, 2.5].map((x) => <group key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><mesh rotation={[0, 0, Math.PI]}><torusGeometry args={[4, 0.4, 24, 64, Math.PI]} /><meshPhysicalMaterial {...surface} /></mesh></group>)}
            <mesh position={[0, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 5.8, 32]} /><meshPhysicalMaterial {...surface} /></mesh>
          </>
        ) : <mesh geometry={fixture}><meshPhysicalMaterial {...surface} /></mesh>}
      </group>
      <mesh name="implant-connection" position={[0, abutmentHeight / 2, 0]}>
        <cylinderGeometry args={[type.diameter * 0.28, type.diameter * 0.4, abutmentHeight, 64]} />
        <meshPhysicalMaterial {...surface} />
      </mesh>
      {collar === null ? null : <mesh name="implant-emergence" geometry={collar}><meshPhysicalMaterial color="#efe9dc" roughness={0.3} clearcoat={1} clearcoatRoughness={0.2} /></mesh>}
      {implant.crown ? <group name="implant-retention-screw">
        <mesh position={[0, abutmentHeight - 0.2, 0]}><cylinderGeometry args={[0.42, 0.42, 1.25, 48]} /><meshPhysicalMaterial {...surface} /></mesh>
        <mesh position={[0, abutmentHeight + 0.45, 0]}><cylinderGeometry args={[0.62, 0.62, 0.34, 6]} /><meshPhysicalMaterial {...surface} roughness={0.16} /></mesh>
        {[-0.62, -0.38, -0.14].map((y) => <mesh key={y} position={[0, abutmentHeight + y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.45, 0.08, 12, 48]} /><meshPhysicalMaterial {...surface} /></mesh>)}
      </group> : null}
    </group>
  );
}
