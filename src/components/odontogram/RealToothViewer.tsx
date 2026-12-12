import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils } from "three";
import type { Group } from "three";
import { implantCrownOpacity, implantSide } from "@/lib/implant-placement";
import { AtlasRoot } from "./AtlasRoot";
import { AtlasCrownFill } from "./AtlasCrownFill";
import { Implant3D } from "./Implant3D";
import type { PlacedImplant } from "@/lib/implants";
import { extractScanCrown } from "@/lib/scan-crown";
import type { ScanCrown } from "@/lib/scan-crown";
import type { ToothFrame } from "@/lib/tooth-reconstruction";
import { finishScanSurface } from "@/lib/scan-surface-finish";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { nearestToothView, PEARL, TOOTH_VIEWS } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";
import { createVeneerMesh, meshGeometry, veneerProfile } from "@/lib/scan-restorations";
import { cutPlan } from "@/lib/tooth-contact";
import { moldWindow, robustExtent } from "@/lib/tooth-fill";
import type { MoldWindow } from "@/lib/tooth-fill";
import { toLocal } from "@/lib/tooth-reconstruction";
import type { VeneerProfileId } from "@/lib/scan-restorations";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; zoom: number; layers: boolean; crownOpen: boolean; reducedMotion: boolean; token?: string | null; implant?: PlacedImplant | undefined; veneer?: VeneerProfileId | undefined };
type Capture = { run: () => Array<string> };

const FIT = 4.6;

type Prepared = { crown: ScanCrown; finish: ReturnType<typeof finishScanSurface> };
/** Per-scan cache: a tooth is extracted and finished once, so later clicks show it at once. */
const preparedCache = new WeakMap<JawScan, Map<number, Prepared | null>>();

function preparedTooth(scan: JawScan, tooth: number, frame: ToothFrame): Prepared | null {
  let teeth = preparedCache.get(scan);
  if (teeth === undefined) { teeth = new Map(); preparedCache.set(scan, teeth); }
  const cached = teeth.get(tooth);
  if (cached !== undefined) { return cached; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, frame);
  const result = crown === null ? null : { crown, finish: finishScanSurface(crown.geometry) };
  teeth.set(tooth, result);
  return result;
}

/**
 * Scan points allowed to shape the crown: tight towards a touching neighbour, free on a terminal side.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param frame - Tooth frame.
 * @param crownGeometry - Scan crown in the tooth frame.
 * @returns Mesiodistal window in the tooth frame.
 */
function windowFor(scan: JawScan, tooth: number, frame: ToothFrame, crownGeometry: ReturnType<typeof finishScanSurface>["geometry"]): MoldWindow {
  const plan = cutPlan(tooth, new Set(scan.bodies.keys()));
  const positions = crownGeometry.getAttribute("position").array;
  const rough = robustExtent(positions, 0);
  const centre = (rough[0] + rough[1]) / 2;
  const side = (neighbour: number | null): number | null => {
    const site = scan.seg.sites.find((entry) => entry.tooth === neighbour);
    if (site === undefined) { return null; }
    return (toLocal(site.position, frame)[0] ?? 0) - centre;
  };
  const mesialOffset = side(plan.mesial.tooth);
  const distalOffset = side(plan.distal.tooth);
  let mesialSign: 1 | -1 = 1;
  if (mesialOffset !== null) { mesialSign = mesialOffset >= 0 ? 1 : -1; }
  else if (distalOffset !== null) { mesialSign = distalOffset >= 0 ? -1 : 1; }
  const mesialTouching = plan.mesial.contact === "touching";
  const distalTouching = plan.distal.contact === "touching";
  // Do lado com vizinho, os últimos pontos costumam ser a casca do dente ao lado: corte mais justo.
  const plusTouching = mesialSign === 1 ? mesialTouching : distalTouching;
  const minusTouching = mesialSign === 1 ? distalTouching : mesialTouching;
  const extent: [number, number] = [
    robustExtent(positions, 0, minusTouching ? 0.07 : 0.02, 0.5)[0],
    robustExtent(positions, 0, 0.5, plusTouching ? 0.93 : 0.98)[1],
  ];
  return moldWindow(extent, mesialSign, mesialTouching, distalTouching);
}

function Spin({ scan, tooth, yaw, pitch, implant, canal, crownOpen, capture, veneer: veneerId }: Props & { canal: boolean; capture: { current: Capture | null } }): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera } = useThree();
  const body = scan.bodies.get(tooth);
  const prepared = useMemo(() => body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame), [body, scan, tooth]);
  const crown = prepared?.crown ?? null;
  const finish = prepared?.finish ?? null;
  const moldArea = useMemo(() => (body === undefined || finish === null ? null : windowFor(scan, tooth, body.solid.frame, finish.geometry)), [body, finish, scan, tooth]);
  const filled = !crownOpen && moldArea !== null;
  const veneer = useMemo(() => {
    if (veneerId === undefined || filled) { return null; }
    const mesh = createVeneerMesh(scan, tooth, veneerProfile(veneerId).thicknessMm);
    return mesh === null ? null : meshGeometry(mesh);
  }, [scan, tooth, veneerId, filled]);
  useEffect(() => () => { veneer?.dispose(); }, [veneer]);
  useEffect(() => {
    capture.current = {
      run: () => {
        const g = group.current;
        if (g === null) { return []; }
        const saved = [g.rotation.x, g.rotation.y];
        const shots = TOOTH_VIEWS.map((v) => { g.rotation.set(MathUtils.degToRad(v.pitch), MathUtils.degToRad(v.yaw), 0); gl.render(scene, camera); return gl.domElement.toDataURL("image/png"); });
        g.rotation.set(saved[0] ?? 0, saved[1] ?? 0, 0);
        return shots;
      },
    };
    return () => { capture.current = null; };
  }, [gl, scene, camera, capture]);
  if (body === undefined || crown === null || finish === null) { return null; }
  const { rootLength, cervicalRadius } = body.solid;
  const shownRoot = rootLength * 1.6;
  const scale = FIT / (crown.height + shownRoot);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
    <group scale={scale} rotation={[0, Math.PI, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-crown.axis[0], -crown.axis[1], (shownRoot - crown.height) / 2]}>
          {filled && moldArea !== null ? (
            <Suspense fallback={<mesh geometry={finish.geometry}><meshPhysicalMaterial color={PEARL} roughness={0.3} side={DoubleSide} /></mesh>}>
              <AtlasCrownFill scan={scan} tooth={tooth} scanGeometry={finish.geometry} crownHeight={crown.height} window={moldArea} canal={canal} showRoot={implant === undefined} veneerMm={veneerId === undefined ? undefined : veneerProfile(veneerId).thicknessMm} />
            </Suspense>
          ) : (
            <mesh geometry={finish.geometry} renderOrder={2}>
              <meshPhysicalMaterial color={PEARL} roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.18} sheen={0.3} side={DoubleSide} transparent={canal || crownOpen} opacity={canal ? 0.42 : implantCrownOpacity(crownOpen)} depthWrite={!canal && !crownOpen} />
            </mesh>
          )}
          {veneer === null ? null : <mesh geometry={veneer}><meshPhysicalMaterial color={PEARL} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh>}
          {implant === undefined
            ? (filled ? null : <Suspense fallback={null}><AtlasRoot tooth={tooth} neckRadius={cervicalRadius} axis={crown.axis} canal={canal} /></Suspense>)
            : <group position={[crown.axis[0], crown.axis[1], 0]} rotation={[Math.PI / 2, 0, 0]}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} /></group>}
        </group>
      </group>
    </group>
  </group>;
}

export default function RealToothViewer(props: Props): ReactNode {
  const capture = useRef<Capture | null>(null);
  const render = useServerFn(renderToothView);
  const [views, setViews] = useState<Map<string, Array<string | null>>>(new Map());
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const [canal, setCanal] = useState(false);
  const total = TOOTH_VIEWS.length;
  const key = `${String(props.tooth)}:${String(canal)}`;
  const set = views.get(key);
  const ready = set !== undefined && set.some((v) => v !== null);
  const current = set === undefined ? null : (set[nearestToothView(props.yaw, props.pitch)] ?? null);
  const token = props.token ?? null;
  const generate = async (): Promise<void> => {
    if (token === null || capture.current === null) { return; }
    const shots = capture.current.run();
    setError(null);
    setBusy(0);
    let done = 0;
    const results = await Promise.all(shots.map(async (image, i) => {
      try {
        const view = TOOTH_VIEWS[i];
        const r = await render({ data: { token, tooth: props.tooth, yaw: view?.yaw ?? 0, pitch: view?.pitch ?? 0, canal, image } });
        return r.image;
      } catch {
        return null;
      } finally {
        done += 1;
        setBusy(done);
      }
    }));
    setViews((prev) => new Map(prev).set(key, results));
    if (results.some((r) => r === null)) { setError(`${String(results.filter((r) => r === null).length)} de ${String(total)} vistas falharam. Renderize de novo.`); }
    setBusy(null);
    setShow3d(false);
  };
  return <div className="relative h-full w-full">
    <Canvas camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}><ZoomCamera zoom={props.zoom} /><StudioLights /><Spin {...props} canal={canal} capture={capture} /><Finish /></Canvas>
    {ready && !show3d && current !== null ? <img src={current} alt={`Dente ${props.tooth} renderizado`} className="pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ transform: `scale(${String(props.zoom)})` }} /> : null}
    {token === null ? null : <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
      <button type="button" className={canal ? "pax-well" : "pax-key"} aria-pressed={canal} disabled={busy !== null} onClick={() => { setCanal(!canal); }}>Canal</button>
      {busy === null ? <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" onClick={() => { void generate(); }}>{ready ? "Renderizar de novo" : `Renderizar ${String(total)} vistas`}</button> : <span className="pax-key" role="status">Renderizando {busy}/{total}…</span>}
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver renderizado" : "Ver 3D"}</button> : null}
    </div>}
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-2 text-center text-xs">{error}</p>}
  </div>;
}
