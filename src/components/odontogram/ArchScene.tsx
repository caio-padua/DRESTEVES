import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import { Box3, Color, Group, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { MeshPhysicalMaterial, Object3D } from "three";
import { coreModelUrl, extractionOf, toothSite } from "./anatomy-assets";
import { implantXray } from "@/lib/implant-placement";
import { crownSize } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { Implant3D } from "./Implant3D";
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
  /** Giro do modelo em graus: yaw horizontal, pitch vertical. */
  yaw: number;
  pitch: number;
  freeOrbit: boolean;
  resetKey: number;
  structures: Structures;
  landmarks: boolean;
  onHoverLandmark: (name: string | null) => void;
  /** Dentes retirados: o alvéolo fica vazio mesmo com a boca fechada. */
  extracted: ReadonlyArray<number>;
  implants: Readonly<Record<number, PlacedImplant>>;
};

export type Structures = { gingiva: boolean; bone: boolean; sinus: boolean };

type RootCut = { value: number };

type Landmark = { name: string; jaw: "upper" | "lower"; at: Vector3 };

type Rig = {
  upper: Group;
  lower: Group;
  hinge: Vector3;
  teeth: Map<number, { node: Object3D; material: MeshPhysicalMaterial; rest: Vector3; cervical: Vector3; axis: Vector3; unitsPerMm: number; cut: RootCut }>;
  tissue: Array<{ material: MeshPhysicalMaterial; jaw: "upper" | "lower" }>;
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

/**
 * Hides the natural root of an implanted tooth in the shader: fragments apical to the cervical plane
 * (in model space) are discarded, so the crown stays intact and the fixture takes the root's place.
 * @param node - Tooth node from the core model.
 * @param material - The tooth's own enamel material.
 * @param cervical - Cervical point in model space.
 * @param axis - Tooth long axis pointing to the crown.
 * @returns Uniform switch: 1 hides the root, 0 shows the whole tooth.
 */
function rootCut(node: Object3D, material: MeshPhysicalMaterial, cervical: Vector3, axis: Vector3): RootCut {
  const cut: RootCut = { value: 0 };
  let matrix = new Matrix4();
  let found = false;
  node.traverse((child) => { if (!found && isMesh(child)) { matrix = child.matrixWorld.clone(); found = true; } });
  material.onBeforeCompile = (shader) => {
    shader.uniforms["uCut"] = cut;
    shader.uniforms["uRigMatrix"] = { value: matrix };
    shader.uniforms["uCervical"] = { value: cervical };
    shader.uniforms["uAxis"] = { value: axis };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uRigMatrix;\nvarying vec3 vRig;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRig = (uRigMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uCut;\nuniform vec3 uCervical;\nuniform vec3 uAxis;\nvarying vec3 vRig;")
      .replace("void main() {", "void main() {\n  if (uCut > 0.5 && dot(vRig - uCervical, uAxis) < 0.0) { discard; }");
  };
  material.customProgramCacheKey = (): string => "root-cut";
  return cut;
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
    if (id !== null) { material = enamel(false); } else if (name.startsWith("gingiva")) { material = gingiva(); tissue.push({ material, jaw: isLower ? "lower" : "upper" }); } else { material = bone(); tissue.push({ material, jaw: isLower ? "lower" : "upper" }); }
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
      const cut = rootCut(node, material, cervical, axis);
      teeth.set(id, { node, material, rest: node.position.clone(), cervical, axis, unitsPerMm, cut });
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
      entry.cut.value = props.implants[id] === undefined ? 0 : 1;
      entry.node.visible = (props.selected !== id || props.implants[id]?.crown === true) && !props.extracted.includes(id);
    }
  });
  useEffect(() => { for (const entry of rig.tissue) { makeSeeThrough(entry.material, implantXray(props.implants, entry.jaw, props.xray), 0.2); } }, [rig, props.xray, props.implants]);

  useEffect(() => {
    for (const n of rig.gingiva) { n.visible = props.structures.gingiva; }
    for (const n of rig.bone) { n.visible = props.structures.bone; }
    for (const n of rig.sinus) { n.visible = props.structures.sinus; }
  }, [rig, props.structures]);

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
    const toothHit = event.intersections.find((intersection) => toothIdOf(intersection.object) !== null);
    const id = toothHit === undefined ? null : toothIdOf(toothHit.object);
    if (id === null) { props.onToggleMouth(); return; }
    props.onSelect(id);
  };
  return (
    <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]} onClick={click} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = toothIdOf(e.object) === null ? "" : "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <primitive object={rig.upper}>{props.landmarks ? <Markers rig={rig} jaw="upper" onHover={props.onHoverLandmark} /> : null}<Implants rig={rig} upper implants={props.implants} /></primitive>
      <primitive object={rig.lower}>{props.landmarks ? <Markers rig={rig} jaw="lower" onHover={props.onHoverLandmark} /> : null}<Implants rig={rig} upper={false} implants={props.implants} /></primitive>
    </group>
  );
}

const UP = new Vector3(0, 1, 0);

function Implants({ rig, upper, implants }: { rig: Rig; upper: boolean; implants: Readonly<Record<number, PlacedImplant>> }): ReactNode {
  return Object.entries(implants).map(([key, implant]) => {
    const id = Number(key);
    if ((id < 30) !== upper) { return null; }
    const site = toothSite(id);
    const entry = rig.teeth.get(id);
    if (site === null || entry === undefined) { return null; }
    const cervical = entry.cervical.clone().sub(rig.hinge);
    const turn = new Quaternion().setFromUnitVectors(UP, entry.axis);
    const side = site.origin.x > rig.hinge.x ? 1 : -1;
    return <group key={id} name={`tooth-${String(id)}`} position={cervical} quaternion={turn} scale={entry.unitsPerMm}><Implant3D implant={implant} tooth={id} side={side} /></group>;
  });
}

function Markers({ rig, jaw, onHover }: { rig: Rig; jaw: Landmark["jaw"]; onHover: (name: string | null) => void }): ReactNode {
  return rig.landmarks.map((l, index) => (l.jaw === jaw ? (
    <Html key={l.name} position={l.at} center zIndexRange={[20, 0]}>
      <button type="button" aria-label={l.name} className="pax-landmark" onPointerEnter={() => { onHover(l.name); }} onPointerLeave={() => { onHover(null); }} onFocus={() => { onHover(l.name); }} onBlur={() => { onHover(null); }}>{index + 1}</button>
    </Html>
  ) : null));
}

// Gira o modelo inteiro com amortecimento até o yaw/pitch pedidos.
function Turntable({ yaw, pitch, reducedMotion, children }: { yaw: number; pitch: number; reducedMotion: boolean; children: ReactNode }): ReactNode {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    const g = ref.current;
    if (g === null) { return; }
    const ty = MathUtils.degToRad(yaw);
    const tx = MathUtils.degToRad(pitch);
    g.rotation.y = reducedMotion ? ty : MathUtils.damp(g.rotation.y, ty, 8, delta);
    g.rotation.x = reducedMotion ? tx : MathUtils.damp(g.rotation.x, tx, 8, delta);
  });
  return <group ref={ref}>{children}</group>;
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
        <Turntable yaw={props.yaw} pitch={props.pitch} reducedMotion={props.reducedMotion}><group position={[0, -1.2, -3]}><Jaws {...props} /></group></Turntable>
        {props.selected === null || props.implants[props.selected]?.crown === true ? null : <Lifted key={props.selected} id={props.selected} onClose={() => { props.onSelect(null); }} reducedMotion={props.reducedMotion} />}
      </Suspense>
      <OrbitControls key={props.resetKey} enablePan={false} enableRotate={props.freeOrbit} minDistance={10} maxDistance={45} enableDamping dampingFactor={0.06} rotateSpeed={0.8} />
      <Finish />
    </Canvas>
  );
}
