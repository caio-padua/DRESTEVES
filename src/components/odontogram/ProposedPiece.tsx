import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { Color, DoubleSide } from "three";
import type { BufferGeometry } from "three";
import { partGeometry } from "../paint/painted-mouth";

type Props = { tooth: number; jaw: string; positions: Float32Array; color: string; gumColor: string; gum: boolean; tissue: Uint8Array | undefined; tone: Uint8Array | undefined; onPick: ((tooth: number) => void) | undefined };

/**
 * A planned piece shown in place of its scanned tooth: the same tooth surface, already brought to the line, in the chosen shade. The gum that follows those teeth is drawn the same way.
 * @param props - What to draw.
 * @param props.tooth - Label of the surface: an FDI number, or the gum.
 * @param props.jaw - Arch it belongs to.
 * @param props.positions - The moved surface, as loose triangles in scan millimetres.
 * @param props.color - Shade of the piece.
 * @param props.gumColor - Colour of the gum.
 * @param props.gum - Whether the surface is a gum part, which is matte and is not tapped.
 * @param props.tissue - Tone the saved AI painting gives each triangle (1 is gum); without it the whole surface takes one colour.
 * @param props.tone - What the piece itself says of each triangle: 1 is gum under its gum line, 2 is piece, 0 follows the painting.
 * @param props.onPick - What a tap on a tooth does.
 * @returns The piece mesh.
 */
export function ProposedPiece({ tooth, jaw, positions, color, gumColor, gum, tissue, tone: says, onPick }: Props): ReactNode {
  const geometry = useMemo((): BufferGeometry => {
    const shade = new Color(color);
    const pink = new Color(gumColor);
    const colors = new Float32Array(positions.length);
    for (let face = 0; face * 9 < positions.length; face += 1) {
      // Triangles added to a piece beyond its scanned surface, such as a rebuilt crown, are piece.
      const fallback = gum ? 1 : 2;
      const said = says?.[face] ?? 0;
      const painted = said === 0 ? tissue?.[face] ?? fallback : said;
      const tone = painted === 1 ? pink : shade;
      for (let k = 0; k < 3; k += 1) { tone.toArray(colors, face * 9 + k * 3); }
    }
    const made = partGeometry(positions, colors);
    made.computeBoundingSphere();
    return made;
  }, [positions, color, gumColor, gum, tissue, says]);
  useEffect((): (() => void) => (): void => { geometry.dispose(); }, [geometry]);
  const click = (event: ThreeEvent<MouseEvent>): void => {
    if (gum || onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <mesh name={`${jaw}-proposta-${String(tooth)}`} geometry={geometry} onClick={click}>{gum ? <meshPhysicalMaterial vertexColors roughness={0.48} clearcoat={0.12} side={DoubleSide} /> : <meshPhysicalMaterial vertexColors roughness={0.2} clearcoat={0.9} clearcoatRoughness={0.12} sheen={0.4} sheenColor="#fffbf4" side={DoubleSide} />}</mesh>;
}
