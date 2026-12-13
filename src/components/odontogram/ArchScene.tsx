import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import { Box3, Color, Group, MathUtils, Vector3 } from "three";
import type { MeshPhysicalMaterial, Object3D } from "three";
import { coreModelUrl, extractionOf, toothSite } from "./anatomy-assets";
import { implantGingivaXray, implantXray } from "@/lib/implant-placement";
import { crownSize } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { SeatedImplant } from "./SeatedImplant";
import { bone, enamel, gingiva, isMesh, makeSeeThrough } from "./anatomy-materials";
import { AnatomicTooth } from "./AnatomicTooth";
import { ArchNerves } from "./ArchNerves";
import { ImplantCrown } from "./ImplantCrown";
import { Finish, StudioLights } from "./scene-parts";
import { archCameraDistance } from "@/lib/viewer-navigation";

export type ArchProps = {
  open: boolean;
  xray: boolean;
  selected: number | null;
  tint: (tooth: number) => string | null;
  dimmed: (tooth: number) => boolean;
  onToggleMouth: () => void;
  onSelect: (tooth: number | null) => void;
  reducedMotion: boolean;
  /** Giro do modelo em graus: yaw horizontal, pitch vertical. */
  yaw: number;
  pitch: number;
  resetKey: number;
  structures: Structures;
  landmarks: boolean;
  onHoverLandmark: (name: string | null) => void;
  /** Dentes retirados: o alvéolo fica vazio mesmo com a boca fechada. */
  extracted: ReadonlyArray<number>;
  implants: Readonly<Record<number, PlacedImplant>>;
  crownOpen: boolean;
};

export type Structures = { gingiva: boolean; bone: boolean; sinus: boolean; nerves: boolean };

type Landmark = { name: string; jaw: "upper" | "lower"; at: Vector3 };

type Rig = {
  upper: Group;
  lower: Group;
  hinge: Vector3;
  teeth: Map<number, { node: Object3D; material: MeshPhysicalMaterial; rest: Vector3; cervical: Vector3; axis: Vector3; unitsPerMm: number }>;
  tissue: Array<{ material: MeshPhysicalMaterial; jaw: "upper" | "lower"; kind: "gingiva" | "bone" }>;
  gingiva: Array<Object3D>;
  bone: Array<Object3D>;
  sinus: Array<Object3D>;
  landmarks: Array<Landmark>;
};

// Vértice extremo de um nó, em coordenadas do modelo, segundo uma pontuação.
function extreme(node: Object3D | undefined, score: (v: Vector3) => number): Vector3 | null {
  if (node === undefined) { return null; }
  let best: Vector3 | null = null;
  let bestScore = -Infinity;
  const v = new Vector3();
  node.traverse((child) => {
    if (!isMesh(child)) { return; }
    const pos = child.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
      const value = score(v);
      if (value > bestScore) { bestScore = value; best = v.clone(); }
    }
  });
  return best;
}

function findLandmarks(byName: Map<string, Object3D>, mid: number): Array<Landmark> {
  const list: Array<Landmark> = [];
  const add = (name: string, jaw: Landmark["jaw"], at: Vector3 | null): void => { if (at !== null) { list.push({ name, jaw, at }); } };
  const body = byName.get("mandible-body");
  for (const [side, sign] of [["direito", -1], ["esquerdo", 1]] as const) {
    const lateral = (v: Vector3): boolean => (v.x - mid) * sign > 0;
    add(`Côndilo da mandíbula ${side}`, "lower", extreme(byName.get(`mandibular-condyle-${sign < 0 ? "right" : "left"}`), (v) => v.y));
    add(`Ângulo da mandíbula (gônio) ${side}`, "lower", extreme(body, (v) => (lateral(v) ? -v.y - v.z : -Infinity)));
    add(`Processo coronoide ${side}`, "lower", extreme(body, (v) => (lateral(v) ? v.y : -Infinity)));
    add(`Túber da maxila ${side}`, "upper", extreme(byName.get(`maxillary-alveolar-process-${sign < 0 ? "right" : "left"}`), (v) => -v.z));
  }
  add("Mento (sínfise mandibular)", "lower", extreme(body, (v) => v.z - v.y * 0.6 - Math.abs(v.x - mid) * 3));
  add("Espinha nasal anterior", "upper", extreme(byName.get("maxilla-right"), (v) => v.z + v.y * 0.4 - Math.abs(v.x - mid) * 3));
  return list;
}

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
  const tissue: Rig["tissue"] = [];
  const dentition = new Box3();
  const tops = [...root.children];
  const byName = new Map(tops.map((n) => [n.name, n]));
  const gingivaNodes: Array<Object3D> = [];
  const boneNodes: Array<Object3D> = [];
  const sinusNodes: Array<Object3D> = [];
  for (const node of tops) {
    const name = node.name;
    const id = toothIdOf(node);
    const isLower = name.startsWith("mandib") || name === "gingiva-lower" || (id !== null && id >= 30);
    if (id !== null) { dentition.expandByObject(node); }
    let material: MeshPhysicalMaterial;
    if (id === null) { (name.startsWith("gingiva") ? gingivaNodes : name.startsWith("maxillary-sinus") ? sinusNodes : boneNodes).push(node); }
    if (id !== null) { material = enamel(false); } else if (name.startsWith("gingiva")) { material = gingiva(); tissue.push({ material, jaw: isLower ? "lower" : "upper", kind: "gingiva" }); } else { material = bone(); tissue.push({ material, jaw: isLower ? "lower" : "upper", kind: "bone" }); }
    node.traverse((child) => { if (isMesh(child)) { child.material = material; } });
    (isLower ? lower : upper).add(node);
    if (id !== null) {
      const site = toothSite(id);
      const axis = site?.axis ?? new Vector3(0, 1, 0);
      const tip = extreme(node, (v) => v.dot(axis));
      const apex = extreme(node, (v) => -v.dot(axis));
      const unitsPerMm = tip !== null && apex !== null && site !== null
        ? tip.clone().sub(apex).dot(axis) / (site.rootMm + crownSize(id).height)
        : site?.unitsPerMm ?? 1;
      const cervical = apex !== null && site !== null
        ? apex.clone().addScaledVector(axis, site.rootMm * unitsPerMm)
        : site?.origin.clone() ?? new Vector3();
      teeth.set(id, { node, material, rest: node.position.clone(), cervical, axis, unitsPerMm });
    }
  }
  // Dobradiça no plano oclusal atrás dos molares: as arcadas abrem como um livro.
  const center = dentition.getCenter(new Vector3());
  const hinge = new Vector3(center.x, center.y, dentition.min.z);
  const landmarks = findLandmarks(byName, center.x);
  for (const l of landmarks) { l.at.sub(hinge); }
  for (const g of [upper, lower]) {
    const offset = new Group();
    offset.position.copy(hinge).negate();
    offset.add(...g.children);
    g.add(offset);
    g.position.copy(hinge);
  }
  return { upper, lower, hinge, teeth, tissue, gingiva: gingivaNodes, bone: boneNodes, sinus: sinusNodes, landmarks };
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
      entry.node.visible = props.implants[id] === undefined && props.selected !== id && !props.extracted.includes(id);
    }
  });
  useEffect(() => {
    for (const entry of rig.tissue) {
      const transparent = entry.kind === "bone" ? implantXray(props.implants, entry.jaw, props.xray) : implantGingivaXray(props.xray);
      makeSeeThrough(entry.material, transparent, entry.kind === "bone" ? 0.18 : 0.32);
    }
  }, [rig, props.xray, props.implants]);

  useEffect(() => {
    for (const n of rig.gingiva) { n.visible = props.structures.gingiva && !props.structures.nerves; }
    for (const n of rig.bone) { n.visible = props.structures.bone && !props.structures.nerves; }
    for (const n of rig.sinus) { n.visible = props.structures.sinus; }
  }, [rig, props.structures]);

  useFrame(({ invalidate }, delta) => {
    const target = props.open ? 1 : 0;
    anim.current = props.reducedMotion ? target : MathUtils.damp(anim.current, target, 3.5, delta);
    if (Math.abs(anim.current - target) > 0.001) { invalidate(); } else { anim.current = target; }
    rig.upper.rotation.x = -1.32 * anim.current;
    rig.lower.rotation.x = 1.32 * anim.current;
    rig.upper.position.y = rig.hinge.y + 0.5 * anim.current;
    rig.lower.position.y = rig.hinge.y - 0.5 * anim.current;
  });

  const click = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation();
    const toothHit = event.intersections.find((intersection) => toothIdOf(intersection.object) !== null);
    const id = toothHit === undefined ? null : toothIdOf(toothHit.object);
    if (id === null) { props.onToggleMouth(); return; }
    props.onSelect(id);
  };
  return (
    <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]} onClick={click} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = toothIdOf(e.object) === null ? "" : "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <primitive object={rig.upper}>{props.landmarks ? <Markers rig={rig} jaw="upper" onHover={props.onHoverLandmark} /> : null}<Implants rig={rig} upper implants={props.implants} extracted={props.extracted} crownOpen={props.crownOpen} />{props.structures.nerves ? <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]}><ArchNerves upper /></group> : null}</primitive>
      <primitive object={rig.lower}>{props.landmarks ? <Markers rig={rig} jaw="lower" onHover={props.onHoverLandmark} /> : null}<Implants rig={rig} upper={false} implants={props.implants} extracted={props.extracted} crownOpen={props.crownOpen} />{props.structures.nerves ? <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]}><ArchNerves upper={false} /></group> : null}</primitive>
    </group>
  );
}


function Implants({ rig, upper, implants, extracted, crownOpen }: { rig: Rig; upper: boolean; implants: Readonly<Record<number, PlacedImplant>>; extracted: ReadonlyArray<number>; crownOpen: boolean }): ReactNode {
  return Object.entries(implants).map(([key, implant]) => {
    const id = Number(key);
    if ((id < 30) !== upper) { return null; }
    const site = toothSite(id);
    const entry = rig.teeth.get(id);
    if (site === null || entry === undefined) { return null; }
    const side = site.origin.x > rig.hinge.x ? 1 : -1;
    return <group key={id}>
      {implant.crown && !extracted.includes(id) ? <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]}><ImplantCrown id={id} open={crownOpen} /></group> : null}
      <SeatedImplant id={id} implant={implant} offset={rig.hinge.clone().negate()} guessAxis={entry.axis} unitsPerMm={entry.unitsPerMm} side={side} showCrown={implant.crown && !extracted.includes(id)} />
    </group>;
  });
}

function Markers({ rig, jaw, onHover }: { rig: Rig; jaw: Landmark["jaw"]; onHover: (name: string | null) => void }): ReactNode {
  return rig.landmarks.map((l, index) => (l.jaw === jaw ? (
    <Html key={l.name} position={l.at} center zIndexRange={[20, 0]}>
      <button type="button" aria-label={l.name} className="pax-landmark" onPointerEnter={() => { onHover(l.name); }} onPointerLeave={() => { onHover(null); }} onFocus={() => { onHover(l.name); }} onBlur={() => { onHover(null); }}>{index + 1}</button>
    </Html>
  ) : null));
}

// A pose acompanha imediatamente o mouse ou a seta, sem velocidade residual.
function Turntable({ yaw, pitch, children }: { yaw: number; pitch: number; children: ReactNode }): ReactNode {
  return <group rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>{children}</group>;
}

function Lifted({ id, onClose, reducedMotion }: { id: number; onClose: () => void; reducedMotion: boolean }): ReactNode {
  const group = useRef<Group>(null);
  const lift = extractionOf(id);
  useFrame(({ invalidate }, delta) => {
    const g = group.current;
    if (g === null) { return; }
    g.scale.setScalar(reducedMotion ? 1 : MathUtils.damp(g.scale.x, 1, 4, delta));
    if (Math.abs(g.scale.x - 1) > 0.001) { invalidate(); } else { g.scale.setScalar(1); }
  });
  return (
    <group position={[4.6, 4.4 + lift.distance * 0.1, 2]}>
      <group ref={group} scale={0.01} onClick={(e) => { e.stopPropagation(); onClose(); }}>
        <AnatomicTooth id={id} layers={false} scale={1.1} />
      </group>
    </group>
  );
}

function ArchCamera({ resetKey }: { resetKey: number }): ReactNode {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    camera.position.set(0, 1, archCameraDistance(size.width, size.height, 26, 34));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, resetKey, invalidate]);
  useFrame(({ gl }) => { gl.domElement.dataset["cameraZ"] = String(camera.position.z); });
  return null;
}

export default function ArchScene(props: ArchProps): ReactNode {
  return (
    <Canvas frameloop="demand" camera={{ position: [0, 1, 26], fov: 34 }} dpr={[1, 2]} gl={{ antialias: false, alpha: true }} onContextMenu={(e) => { e.preventDefault(); }}>
      <ArchCamera resetKey={props.resetKey} />
      <StudioLights />
      <Suspense fallback={null}>
        <Turntable yaw={props.yaw} pitch={props.pitch}><group position={[0, -1.2, -3]}><Jaws {...props} /></group></Turntable>
        {props.selected === null || props.implants[props.selected] !== undefined ? null : <Lifted key={props.selected} id={props.selected} onClose={() => { props.onSelect(null); }} reducedMotion={props.reducedMotion} />}
      </Suspense>
      <OrbitControls key={props.resetKey} enablePan={false} enableRotate={false} enableDamping={false} minDistance={10} maxDistance={45} zoomSpeed={0.8} />
      <Finish />
    </Canvas>
  );
}
