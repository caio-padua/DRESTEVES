import { useMemo } from "react";
import type { ReactNode } from "react";
import { LatheGeometry, MathUtils, Vector2 } from "three";
import { crownSize, implantMaterials, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

const PITCH = 0.8;

type ImplantProps = { implant: PlacedImplant; tooth: number; side: number };

// Perfil girado do corpo: rosca em dente de serra, cônica ou paralela.
function bodyProfile(form: string, diameter: number, length: number): Array<Vector2> {
  const r = diameter / 2;
  const pts: Array<Vector2> = [new Vector2(0, -length), new Vector2(r * 0.45, -length)];
  if (form === "basal") {
    for (let y = -length; y < 0; y += 0.2) {
      const disc = Math.abs(y + length * 0.8) < 0.35 || Math.abs(y + length * 0.55) < 0.35;
      pts.push(new Vector2(disc ? r : 0.9, y));
    }
  } else {
    for (let y = -length + 0.4; y < -0.3; y += PITCH / 2) {
      const t = (y + length) / length;
      const core = form === "conico" ? r * (0.62 + 0.25 * t) : r * 0.82;
      const outer = form === "conico" ? r * (0.72 + 0.28 * t) : r;
      pts.push(new Vector2(core, y), new Vector2(outer, y + PITCH / 4));
    }
  }
  pts.push(new Vector2(r * 0.95, 0), new Vector2(0, 0));
  return pts;
}

function crownProfile(width: number, height: number, molar: boolean): Array<Vector2> {
  const w = width / 2;
  const pts: Array<Vector2> = [new Vector2(0, 0)];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const bulge = Math.sin(Math.PI * Math.min(1, t * 1.15));
    pts.push(new Vector2(w * (0.62 + 0.38 * bulge) * (t > 0.9 ? (molar ? 0.92 : 1 - (t - 0.9) * 6) : 1), t * height));
  }
  pts.push(new Vector2(0, height));
  return pts;
}

/**
 * A placed implant in millimetres: +Y points to the crown, the platform sits at the origin.
 * @param props - Implant choice, FDI tooth and side sign for tilted types.
 * @returns Implant body, abutment and optional crown.
 */
export function Implant3D(props: ImplantProps): ReactNode {
  const { implant, tooth, side } = props;
  const type = implantTypes.find((t) => t.id === implant.type) ?? implantTypes[0];
  const material = implantMaterials.find((m) => m.id === implant.material) ?? implantMaterials[0];
  const crown = crownSize(tooth);
  const molar = tooth % 10 >= 6;
  const body = useMemo(() => type === undefined ? null : new LatheGeometry(bodyProfile(type.form, type.diameter, type.length), 40), [type]);
  const crownGeom = useMemo(() => new LatheGeometry(crownProfile(crown.width, crown.height, molar), 40), [crown.width, crown.height, molar]);
  if (type === undefined || material === undefined || body === null) { return null; }
  const metal = { color: material.color, metalness: material.metal ? 1 : 0, roughness: material.metal ? 0.32 : 0.25 };
  const tilt = MathUtils.degToRad(type.tilt) * side;
  return <group>
    <group rotation={[0, 0, tilt]}>
      {type.form === "subperiosteo" ? <>
        <mesh position={[0, -1.5, 0]}><cylinderGeometry args={[1.2, 1.5, 3, 24]} /><meshStandardMaterial {...metal} /></mesh>
        {[-2.5, 2.5].map((x) => <group key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><mesh rotation={[0, 0, Math.PI]}><torusGeometry args={[4, 0.4, 12, 32, Math.PI]} /><meshStandardMaterial {...metal} /></mesh></group>)}
        <mesh position={[0, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 5.8, 12]} /><meshStandardMaterial {...metal} /></mesh>
      </> : <mesh geometry={body} renderOrder={4}><meshStandardMaterial {...metal} depthTest={false} /></mesh>}
    </group>
    <mesh position={[0, 1.1, 0]} renderOrder={4}><cylinderGeometry args={[type.diameter * 0.3, type.diameter * 0.42, 2.2, 24]} /><meshStandardMaterial color={material.metal ? "#c9a24a" : material.color} metalness={material.metal ? 1 : 0} roughness={0.3} depthTest={false} /></mesh>
    {implant.crown ? <mesh geometry={crownGeom} position={[0, 1.6, 0]}><meshPhysicalMaterial color="#f6f1e4" roughness={0.18} clearcoat={0.6} clearcoatRoughness={0.15} sheen={0.3} /></mesh> : null}
  </group>;
}
