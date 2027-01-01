import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, DoubleSide } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

type Props = { tooth: number; jaw: string; positions: Float32Array; color: string; gum: boolean; onPick: ((tooth: number) => void) | undefined };

/**
 * A planned piece shown in place of its scanned tooth: the same tooth surface, already brought to the line, in the chosen shade. The gum that follows those teeth is drawn the same way.
 * @param props - What to draw.
 * @param props.tooth - Label of the surface: an FDI number, or the gum.
 * @param props.jaw - Arch it belongs to.
 * @param props.positions - The moved surface, as loose triangles in scan millimetres.
 * @param props.color - Shade of the piece, or the gum colour.
 * @param props.gum - Whether it is gum, which is matte and is not tapped.
 * @param props.onPick - What a tap on a tooth does.
 * @returns The piece mesh.
 */
export function ProposedPiece({ tooth, jaw, positions, color, gum, onPick }: Props): ReactNode {
  const geometry = useMemo((): BufferGeometry => {
    const soup = new BufferGeometry();
    soup.setAttribute("position", new BufferAttribute(positions, 3));
    const welded = mergeVertices(soup, 1e-4);
    soup.dispose();
    welded.computeVertexNormals();
    welded.computeBoundingSphere();
    return welded;
  }, [positions]);
  useEffect((): (() => void) => (): void => { geometry.dispose(); }, [geometry]);
  const click = (event: ThreeEvent<MouseEvent>): void => {
    if (gum || onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <mesh name={`${jaw}-proposta-${String(tooth)}`} geometry={geometry} onClick={click}>{gum ? <meshPhysicalMaterial color={color} roughness={0.48} clearcoat={0.12} side={DoubleSide} /> : <meshPhysicalMaterial color={color} roughness={0.2} clearcoat={0.9} clearcoatRoughness={0.12} sheen={0.4} sheenColor="#fffbf4" side={DoubleSide} />}</mesh>;
}
