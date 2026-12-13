import { closedCrown } from "@/lib/basal-cap";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { loadFilledCrown } from "./filled-tooth";
import type { JawScan } from "./real-tooth";
import { Color, MeshPhysicalMaterial } from "three";
import { paintLocalTooth, pearlMaterial } from "@/lib/enamel-finish";
import { useProcessing } from "./processing-activity";
import type { BufferGeometry } from "three";
import { readBuilt } from "./atlas-crown-geometry";
export { buildAtlasTooth, cachedAtlasTooth, CERVICAL_TONE } from "./atlas-crown-geometry";

type ToothMaterials = {
  crown: MeshPhysicalMaterial;
  root: MeshPhysicalMaterial;
  canal: MeshPhysicalMaterial;
};
type Props = {
  tooth: number;
  /** Finished scan crown surface in the tooth frame. */
  scanGeometry: BufferGeometry;
  scan: JawScan;
  canal: boolean;
  showRoot: boolean;
  baseZ: number;
  onReference: (visible: boolean) => void;
};

// Use the same worker result that supplies the three veneers and keep a closed reference while loading.
export function AtlasCrownFill({
  tooth,
  scanGeometry,
  scan,
  canal,
  showRoot,
  baseZ,
  onReference,
}: Props): ReactNode {
  const begin = useProcessing();
  const [, refresh] = useState(0);
  useEffect((): (() => void) => {
    let active = true;
    const finish = begin("mold");
    void loadFilledCrown(scan, tooth)
      .then((): null => {
        if (active) {
          refresh((version): number => version + 1);
        }
        return null;
      })
      .catch((): null => null)
      .finally(finish);
    return (): void => {
      active = false;
      finish();
    };
  }, [scan, tooth, begin]);
  const built = readBuilt(scanGeometry);
  const body = scan.bodies.get(tooth);
  const reference = useMemo((): BufferGeometry | null => {
    if (built !== null || body === undefined) {
      return null;
    }
    const includeRoot = showRoot && closedCrown(body.solid.full);
    if (!includeRoot && !closedCrown(body.solid.crown)) {
      return null;
    }
    const g = (includeRoot ? body.full : body.crown).clone();
    g.translate(0, 0, -baseZ);
    paintLocalTooth(g, body.solid.crownHeight);
    return g;
  }, [baseZ, body, built, showRoot]);
  useEffect(
    (): (() => void) => (): void => {
      reference?.dispose();
    },
    [reference],
  );
  useEffect((): void => {
    onReference(built === null || built.crown.userData["projected"] === true);
  }, [built, onReference]);
  const materials = useMemo((): ToothMaterials => {
    const see = { transparent: canal, opacity: canal ? 0.34 : 1, depthWrite: !canal };
    return {
      crown: new MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.26,
        ...pearlMaterial,
        transmission: canal ? 0 : pearlMaterial.transmission,
        ...see,
      }),
      root: new MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        ...see,
      }),
      canal: new MeshPhysicalMaterial({
        color: new Color("#c23b48"),
        roughness: 0.35,
        emissive: new Color("#5a0d14"),
        emissiveIntensity: 0.4,
        transparent: true,
        opacity: 0.9,
      }),
    };
  }, [canal]);
  useEffect(
    (): (() => void) => (): void => {
      for (const material of Object.values(materials)) {
        material.dispose();
      }
    },
    [materials],
  );
  if (built === null) {
    if (reference === null || body === undefined) {
      return null;
    }
    return (
      <group>
        <mesh
          name={`referencia-${String(tooth)}`}
          geometry={reference}
          material={materials.crown}
          renderOrder={2}
        />
        {showRoot && canal ? (
          <mesh
            position={[0, 0, -baseZ]}
            geometry={body.pulp}
            material={materials.canal}
            renderOrder={3}
          />
        ) : null}
      </group>
    );
  }
  return (
    <group>
      <mesh
        name={`filled-crown-${String(tooth)}`}
        geometry={built.crown}
        material={materials.crown}
        renderOrder={2}
      />
      {showRoot && built.root !== null ? (
        <mesh geometry={built.root} material={materials.root} renderOrder={1} />
      ) : null}
      {showRoot && canal && built.canal !== null ? (
        <mesh geometry={built.canal} material={materials.canal} renderOrder={3} />
      ) : null}
    </group>
  );
}
