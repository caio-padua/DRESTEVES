import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { Box3, Color, Group, MathUtils, Vector3 } from "three";
import type { MeshPhysicalMaterial, Object3D } from "three";
import { coreModelUrl, extractionOf } from "./anatomy-assets";
import { bone, enamel, gingiva, isMesh, makeSeeThrough } from "./anatomy-materials";
import { AnatomicTooth } from "./AnatomicTooth";
import { Finish, StudioLights } from "./scene-parts";

export type ArchProps = {
  open: boolean;
  xray: boolean;
  selected: number | null;
  tint: (tooth: number) => string | null;
  dimmed: (tooth: number) => boolean;
  onToggleMouth: () => void;
  onSelect: (tooth: number | null) => void;
  reducedMotion: boolean;
};

type Rig = {
  upper: Group;
  lower: Group;
  hinge: Vector3;
  teeth: Map<number, { node: Object3D; material: MeshPhysicalMaterial; rest: Vector3 }>;
  tissue: Array<MeshPhysicalMaterial>;
};

function toothIdOf(object: Object3D | null): number | null {
  let node: Object3D | null = object;
  while (node !== null) {
    const match = /^tooth-(\d\d)$/u.exec(node.name);
    if (match !== null) { return Number(match[1]); }
    node = node.parent;
  }
  return null;
}

function buildRig(scene: Object3D): Rig {
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const upper = new Group();
  const lower = new Group();
  const teeth: Rig["teeth"] = new Map();
  const tissue: Array<MeshPhysicalMaterial> = [];
  const dentition = new Box3();
  const tops = [...root.children];
  for (const node of tops) {
    const name = node.name;
    if (name.startsWith("maxillary-sinus")) { continue; }
    const id = toothIdOf(node);
    const isLower = name.startsWith("mandib") || name === "gingiva-lower" || (id !== null && id >= 30);
    if (id !== null) { dentition.expandByObject(node); }
    let material: MeshPhysicalMaterial;
    if (id !== null) { material = enamel(false); } else if (name.startsWith("gingiva")) { material = gingiva(); tissue.push(material); } else { material = bone(); tissue.push(material); }
    node.traverse((child) => { if (isMesh(child)) { child.material = material; } });
    (isLower ? lower : upper).add(node);
    if (id !== null) { teeth.set(id, { node, material, rest: node.position.clone() }); }
  }
  // Dobradiça no plano oclusal atrás dos molares: as arcadas abrem como um livro.
  const center = dentition.getCenter(new Vector3());
  const hinge = new Vector3(center.x, center.y, dentition.min.z);
  for (const g of [upper, lower]) {
    const offset = new Group();
    offset.position.copy(hinge).negate();
    offset.add(...g.children);
    g.add(offset);
    g.position.copy(hinge);
  }
  return { upper, lower, hinge, teeth, tissue };
}

function Jaws(props: ArchProps): ReactNode {
  const gltf = useGLTF(coreModelUrl);
  const rig = useMemo(() => buildRig(gltf.scene), [gltf]);
  const anim = useRef(0);

  useEffect(() => {
    for (const [id, entry] of rig.teeth) {
      const tint = props.tint(id);
      entry.material.color = new Color(props.dimmed(id) ? "#77767c" : "#f7f3ea");
      entry.material.emissive = new Color(tint ?? "#000000");
      entry.material.emissiveIntensity = tint === null ? 0 : 0.45;
      entry.node.visible = props.selected !== id;
    }
  });
  useEffect(() => { for (const m of rig.tissue) { makeSeeThrough(m, props.xray, 0.2); } }, [rig, props.xray]);

  useFrame((_, delta) => {
    const target = props.open ? 1 : 0;
    anim.current = props.reducedMotion ? target : MathUtils.damp(anim.current, target, 3.5, delta);
    rig.upper.rotation.x = -1.32 * anim.current;
    rig.lower.rotation.x = 1.32 * anim.current;
    rig.upper.position.y = rig.hinge.y + 0.5 * anim.current;
    rig.lower.position.y = rig.hinge.y - 0.5 * anim.current;
  });

  const click = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation();
    const id = toothIdOf(event.object);
    if (id === null) { props.onToggleMouth(); return; }
    props.onSelect(props.selected === id ? null : id);
  };
  return (
    <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]} onClick={click} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = toothIdOf(e.object) === null ? "" : "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <primitive object={rig.upper} />
      <primitive object={rig.lower} />
    </group>
  );
}

function Lifted({ id, onClose, reducedMotion }: { id: number; onClose: () => void; reducedMotion: boolean }): ReactNode {
  const group = useRef<Group>(null);
  const lift = extractionOf(id);
  useFrame((state, delta) => {
    const g = group.current;
    if (g === null) { return; }
    g.scale.setScalar(MathUtils.damp(g.scale.x, 1, 4, delta));
    if (!reducedMotion) { g.rotation.y = state.clock.getElapsedTime() * 0.7; }
  });
  return (
    <group position={[4.6, 4.4 + lift.distance * 0.1, 2]}>
      <group ref={group} scale={0.01} onClick={(e) => { e.stopPropagation(); onClose(); }}>
        <AnatomicTooth id={id} layers={false} scale={1.1} />
      </group>
    </group>
  );
}

export default function ArchScene(props: ArchProps): ReactNode {
  return (
    <Canvas camera={{ position: [0, 1, 26], fov: 34 }} dpr={[1, 2]} gl={{ antialias: false, alpha: true }} onContextMenu={(e) => { e.preventDefault(); }}>
      <StudioLights />
      <Suspense fallback={null}>
        <group position={[0, -1.2, -3]}><Jaws {...props} /></group>
        {props.selected === null ? null : <Lifted key={props.selected} id={props.selected} onClose={() => { props.onSelect(null); }} reducedMotion={props.reducedMotion} />}
      </Suspense>
      <OrbitControls enablePan={false} minDistance={10} maxDistance={45} enableDamping />
      <Finish />
    </Canvas>
  );
}
