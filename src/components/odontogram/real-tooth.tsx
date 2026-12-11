import type { ReactNode } from "react";
import { BufferGeometry, Float32BufferAttribute } from "three";
import type { RootPlacement, SimJaw, ToothSegmentation } from "@/lib/scan-simulation";

/** Segmented real scan of one jaw, shared with the side viewer. */
export type JawScan = { jaw: SimJaw; geometry: BufferGeometry; seg: ToothSegmentation };

/**
 * Copies one tooth's crown faces from the real scan, centred on its cervical site.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @returns Crown geometry in scan millimetres, or null when the tooth was not found.
 */
export function crownOf(scan: JawScan, tooth: number): BufferGeometry | null {
  const site = scan.seg.sites.find((s) => s.tooth === tooth);
  if (site === undefined) { return null; }
  const pos = scan.geometry.getAttribute("position").array;
  const out: Array<number> = [];
  for (let f = 0; f < scan.seg.faceTooth.length; f++) {
    if (scan.seg.faceTooth[f] !== tooth) { continue; }
    for (let k = 0; k < 9; k++) { out.push((pos[f * 9 + k] ?? 0) - (site.position[k % 3] ?? 0)); }
  }
  if (out.length === 0) { return null; }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

type RootConesProps = { roots: ReadonlyArray<RootPlacement>; jaw: SimJaw; pulp: boolean; origin?: [number, number, number]; see?: boolean };

/**
 * Illustrative roots (and pulp canals) in scan millimetres along the jaw's apical direction.
 * @param props - Roots, jaw, pulp flag and an optional origin to subtract.
 * @returns Root cones drawn over the scan.
 */
export function RootCones(props: RootConesProps): ReactNode {
  const { roots, jaw, pulp, origin = [0, 0, 0], see = false } = props;
  const dir = jaw === "upper" ? 1 : -1;
  return <group>{roots.map((p, i) => <group key={`${String(p.tooth)}-${String(i)}`} position={[p.position[0] - origin[0], p.position[1] - origin[1], p.position[2] - origin[2]]} rotation={[0, 0, p.theta]}><group rotation={[0, dir * 0.16 + p.tilt, 0]}>
    <mesh position={[0, 0, (dir * p.length) / 2]} rotation={[(dir * Math.PI) / 2, 0, 0]} renderOrder={3}><coneGeometry args={[p.radius, p.length, 24, 1]} /><meshStandardMaterial color="#f0dcb0" roughness={0.45} transparent opacity={pulp ? 0.35 : 0.9} depthTest={see} depthWrite={false} /></mesh>
    {pulp ? <mesh position={[0, 0, (dir * p.length * 0.47)]} rotation={[(dir * Math.PI) / 2, 0, 0]} renderOrder={4}><coneGeometry args={[p.radius * 0.28, p.length * 0.92, 12, 1]} /><meshStandardMaterial color="#d2474f" emissive="#7a1d22" roughness={0.5} depthTest={false} /></mesh> : null}
  </group></group>)}</group>;
}
