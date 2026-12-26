import type { ReactNode } from "react";
import type { WearSign } from "@/lib/tooth-wear";

/** Colour of the canine whose tip measured flatter than its mirror. */
export const WEAR_FLATTER = "#c2410c";
/** Colour of the mirrored canine used as the comparison. */
export const WEAR_MIRROR = "#0f766e";

type Props = { tooth: number; wear: WearSign; onHover: ((label: string | null) => void) | undefined };

/** Marks the measured tip of a scanned canine: the sampled points of the flat area and a ring around them.
 * @param props Tooth number, its finding and the hover callback.
 * @returns The 3D marker, or nothing when the tip has no sampled points.
 */
export function WearMark(props: Props): ReactNode {
  const facet = props.wear.tip.facet;
  if (facet.length === 0) { return null; }
  const centre: [number, number, number] = [0, 0, 0];
  for (const p of facet) { centre[0] += p[0] / facet.length; centre[1] += p[1] / facet.length; centre[2] += p[2] / facet.length; }
  const reach = Math.max(...facet.map((p): number => Math.hypot(p[0] - centre[0], p[1] - centre[1])));
  const color = props.wear.flatter ? WEAR_FLATTER : WEAR_MIRROR;
  const label = String(props.tooth) + " · Achado visual · " + (props.wear.notes[0] ?? "");
  const over = (e: { stopPropagation: () => void }): void => { e.stopPropagation(); props.onHover?.(label); };
  return <group name={label} onPointerOver={over} onPointerOut={(): void => props.onHover?.(null)} onClick={over}>
    <mesh position={centre}><torusGeometry args={[reach + 0.45, 0.13, 8, 40]} /><meshBasicMaterial color={color} /></mesh>
    {facet.map((point, i): ReactNode => <mesh key={i} position={point}><sphereGeometry args={[0.22, 8, 6]} /><meshBasicMaterial color={color} /></mesh>)}
  </group>;
}
