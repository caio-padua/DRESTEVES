import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Billboard, Outlines } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Vector3 } from "three";
import type { Group, Mesh } from "three";
import type { ScanPart } from "@/lib/arch-compiler";
import { CERVICAL_TONE, enamelColor, enamelCoordinates, pearlMaterial, toothTip } from "@/lib/enamel-finish";
import { hierarchyVisible } from "@/lib/scan-capture";
import type { ScanMaskCaptureRef } from "@/lib/scan-capture";
import { GINGIVA } from "@/lib/scan-marking";
import type { SimJaw } from "@/lib/scan-simulation";

type Props = {
  tissue?: Uint8Array | undefined;
  gumColor?: string | undefined;
  toothColor?: string | undefined;
  reviewed?: Uint8Array | undefined;
  part: ScanPart;
  jaw: SimJaw;
  color: string;
  natural: boolean;
  visible: boolean;
  translucent: boolean;
  selected: boolean;
  cuts: ReadonlySet<number>;
  capture: ScanMaskCaptureRef | undefined;
  onPick: ((id: number) => void) | undefined;
  onHover: ((id: number | null) => void) | undefined;
  onAnchor: ((point: [number, number, number]) => void) | undefined;
};

// One pickable STL region; edits to visibility or opacity keep its GPU geometry intact.
export function ScanLayer({
  tissue,
  gumColor,
  toothColor,
  reviewed,
  part,
  jaw,
  color,
  natural,
  visible,
  translucent,
  selected,
  cuts,
  capture,
  onPick,
  onHover,
  onAnchor,
}: Props): ReactNode {
  const ref = useRef<Mesh>(null);
  const target = useRef<Group>(null);
  const invalidate = useThree((state): ((frames?: number) => void) => state.invalidate);
  const tooth = part.label > GINGIVA;
  const geometry = useMemo((): BufferGeometry => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(part.positions, 3));
    g.setAttribute("normal", new BufferAttribute(part.normals, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }, [part]);
  useEffect(
    (): (() => void) => (): void => {
      geometry.dispose();
    },
    [geometry],
  );
  const attribute = useMemo(
    (): BufferAttribute | null =>
      tooth || tissue !== undefined
        ? new BufferAttribute(new Float32Array(part.positions.length), 3)
        : null,
    [part, tooth, tissue],
  );
  useLayoutEffect((): void => {
    if (!natural || attribute === null) {
      return;
    }
    const shade = new Color(tissue === undefined ? color : toothColor ?? color);
    const gum = new Color(gumColor ?? color);
    const mix = new Color();
    const sign = jaw === "upper" ? -1 : 1;
    const peak = toothTip(part.positions, sign);
    const colors = attribute.array;
    const confirmedFaces = Uint8Array.from(part.faces, (face): number => Number(reviewed?.[face] === 100 + part.label));
    for (let i = 0; i < colors.length; i += 3) {
      const confirmed = confirmedFaces[Math.floor(i / 9)] === 1;
      const z = part.positions[i + 2] ?? 0;
      // The saved AI painting gives the tone of each triangle; the part itself stays the engine's.
      const painted = tissue?.[Math.floor(i / 9)];
      if (painted === 1) {
        mix.copy(gum);
      } else if (confirmed) {
        mix.set(CERVICAL_TONE);
      } else if (tooth) {
        enamelColor(mix, shade, peak - sign * z, 0, 0, 0, false);
      } else {
        mix.copy(shade);
      }
      mix.toArray(colors, i);
    }
    attribute.needsUpdate = true;
    geometry.setAttribute("color", attribute);
    if (tooth) {
      enamelCoordinates(geometry, sign, confirmedFaces);
    }
    invalidate();
  }, [part, geometry, attribute, natural, color, jaw, invalidate, reviewed, tissue, gumColor, toothColor, tooth]);
  useEffect((): void => {
    if (part.label !== GINGIVA) {
      return;
    }
    if (cuts.size === 0) {
      geometry.setIndex(null);
    } else {
      const kept: Array<number> = [];
      part.faces.forEach((face, local): void => {
        if (!cuts.has(face)) {
          kept.push(local * 3, local * 3 + 1, local * 3 + 2);
        }
      });
      geometry.setIndex(kept);
    }
    invalidate();
  }, [part, geometry, cuts, invalidate]);
  useEffect((): (() => void) => {
    const mesh = ref.current;
    if (capture === undefined || mesh === null) {
      return (): void => {};
    }
    const key = jaw + "-" + String(part.label);
    const source = {
      mesh,
      geometry,
      matrixWorld: mesh.matrixWorld,
      updateWorldMatrix: mesh.updateWorldMatrix.bind(mesh),
      isVisible: (): boolean => hierarchyVisible(mesh),
      faceTooth: new Uint8Array(part.faces.length).fill(tooth ? part.label : 0),
      jaw,
      faces: part.faces,
      positions: part.positions,
    };
    capture.sources.set(key, source);
    return (): void => {
      if (capture.sources.get(key) === source) {
        capture.sources.delete(key);
      }
    };
  }, [capture, geometry, jaw, part, tooth]);
  const click = (e: ThreeEvent<MouseEvent>): void => {
    if (!visible || e.delta > 6) {
      return;
    }
    if (tooth && onPick !== undefined) {
      e.stopPropagation();
      onPick(part.label);
    }
    if (!tooth && onAnchor !== undefined && ref.current !== null) {
      e.stopPropagation();
      const p = ref.current.worldToLocal(e.point.clone());
      onAnchor([p.x, p.y, p.z]);
    }
  };
  const move = (e: ThreeEvent<PointerEvent>): void => {
    if (!tooth || !visible || ref.current === null || target.current === null) {
      return;
    }
    e.stopPropagation();
    target.current.position.copy(ref.current.worldToLocal(new Vector3().copy(e.point)));
    target.current.visible = true;
    invalidate();
  };
  const colored = natural && (tooth || tissue !== undefined);
  return (
    <group visible={visible}>
      <mesh
        ref={ref}
        name={jaw + "-stl-" + String(part.label)}
        geometry={geometry}
        {...(visible ? {} : { raycast: (): void => {} })}
        onClick={click}
        onPointerOver={(): void => {
          if (tooth && visible) {
            onHover?.(part.label);
          }
        }}
        onPointerMove={move}
        onPointerOut={(): void => {
          if (tooth) {
            onHover?.(null);
          }
          if (target.current !== null) {
            target.current.visible = false;
            invalidate();
          }
        }}
      >
        <meshPhysicalMaterial
          key={colored ? (tooth ? "enamel" : "painted") : "surface"}
          color={colored ? "#ffffff" : color}
          vertexColors={colored}
          transparent={translucent}
          opacity={translucent ? 0.38 : 1}
          depthWrite={!translucent}
          roughness={tooth ? 0.27 : 0.48}
          {...(colored && tooth ? pearlMaterial : { clearcoat: tooth ? 0.65 : 0.12 })}
          transmission={colored && tooth && !translucent ? pearlMaterial.transmission : 0}
          side={DoubleSide}
        />
        {selected && visible && tooth ? (
          <Outlines thickness={0.7} color="#443936" screenspace />
        ) : null}
      </mesh>
      {visible && tooth ? (
        <group ref={target} visible={false}>
          <Billboard>
            <mesh renderOrder={8} raycast={(): void => {}}>
              <ringGeometry args={[0.65, 0.75, 28]} />
              <meshBasicMaterial
                color="#594b47"
                side={DoubleSide}
                depthTest={false}
                depthWrite={false}
              />
            </mesh>
          </Billboard>
        </group>
      ) : null}
    </group>
  );
}
