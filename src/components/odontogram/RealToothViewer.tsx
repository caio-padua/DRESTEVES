import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils, Quaternion, Vector3 } from "three";
import type { Group } from "three";
import { implantCrownOpacity, implantSide, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { AtlasRoot } from "./AtlasRoot";
import { AtlasCrownFill } from "./AtlasCrownFill";
import { preparedTooth, useScanImplantExit, useScanImplantSeat, useScanVeneer, windowFor } from "./filled-tooth";
import { Implant3D } from "./Implant3D";
import type { PlacedImplant } from "@/lib/implants";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { nearestToothView, PEARL, TOOTH_VIEWS, toothViewPlanKey } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";
import { veneerProfile } from "@/lib/scan-restorations";
import type { VeneerProfileId } from "@/lib/scan-restorations";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; zoom: number; layers: boolean; onLayers: (layers: boolean) => void; crownOpen: boolean; reducedMotion: boolean; token?: string | null; implant?: PlacedImplant | undefined; veneer?: VeneerProfileId | undefined };
type Capture = { run: () => Array<string> };

const FIT = 4.6;

function Spin({ scan, tooth, yaw, pitch, implant, canal, crownOpen, capture, veneer: veneerId }: Props & { canal: boolean; capture: { current: Capture | null } }): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera, invalidate } = useThree();
  const body = scan.bodies.get(tooth);
  const prepared = useMemo(() => body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame), [body, scan, tooth]);
  const crown = prepared?.crown ?? null;
  const finish = prepared?.finish ?? null;
  const seat = useScanImplantSeat(scan, tooth, implant?.adjustment);
  const exit = useScanImplantExit(scan, tooth, implant !== undefined && implant.crown && crownOpen ? seat : null);
  const moldArea = useMemo(() => (body === undefined || finish === null ? null : windowFor(scan, tooth, body.solid.frame, finish.geometry)), [body, finish, scan, tooth]);
  const filled = !crownOpen && moldArea !== null;
  const veneer = useScanVeneer(scan, tooth, veneerId === undefined ? undefined : veneerProfile(veneerId).thicknessMm);
  useEffect(() => {
    capture.current = {
      run: () => {
        const g = group.current;
        if (g === null) { return []; }
        const saved = [g.rotation.x, g.rotation.y];
        const shots = TOOTH_VIEWS.map((v) => { g.rotation.set(MathUtils.degToRad(v.pitch), MathUtils.degToRad(v.yaw), 0); gl.render(scene, camera); return gl.domElement.toDataURL("image/png"); });
        g.rotation.set(saved[0] ?? 0, saved[1] ?? 0, 0);
        invalidate();
        return shots;
      },
    };
    return () => { capture.current = null; };
  }, [gl, scene, camera, capture, invalidate]);
  if (body === undefined || crown === null || finish === null) { return null; }
  const { rootLength, cervicalRadius } = body.solid;
  const shownRoot = rootLength * 1.6;
  const scale = FIT / (crown.height + shownRoot);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
    <group scale={scale} rotation={[0, Math.PI, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-crown.axis[0], -crown.axis[1], (shownRoot - crown.height) / 2]}>
          {implant?.crown === false ? null : filled && moldArea !== null ? (
            <Suspense fallback={<mesh geometry={finish.geometry}><meshPhysicalMaterial color={PEARL} roughness={0.3} side={DoubleSide} /></mesh>}>
              <AtlasCrownFill tooth={tooth} scanGeometry={finish.geometry} crownHeight={crown.height} window={moldArea} canal={canal} showRoot={implant === undefined} />
            </Suspense>
          ) : (
            <mesh geometry={finish.geometry} renderOrder={2}>
              <meshPhysicalMaterial color={PEARL} roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.18} sheen={0.3} side={DoubleSide} transparent={canal || crownOpen} opacity={canal ? 0.42 : implantCrownOpacity(crownOpen)} depthWrite={!canal && !crownOpen} />
            </mesh>
          )}
          {veneer === null || implant?.crown === false ? null : <mesh name={`lente-isolada-${String(tooth)}`} geometry={veneer}><meshPhysicalMaterial color={PEARL} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh>}
          {implant === undefined || !implant.crown || !crownOpen || exit === null ? null : <mesh name="implant-access-exit" position={exit}><sphereGeometry args={[0.22, 16, 12]} /><meshBasicMaterial color="#20b6b0" /></mesh>}
          {implant === undefined
            ? (filled ? null : <Suspense fallback={null}><AtlasRoot tooth={tooth} neckRadius={cervicalRadius} axis={crown.axis} canal={canal} /></Suspense>)
            : seat === null ? null : <group name={`isolated-scan-implant-${String(tooth)}`} position={seat.platform} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...seat.axis))}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} emergence={implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null} {...(crownOpen && implant.crown ? { guideHeightMm: crown.height + PLATFORM_BELOW_CEJ_MM } : {})} /></group>}
        </group>
      </group>
    </group>
  </group>;
}

export default function RealToothViewer(props: Props): ReactNode {
  const capture = useRef<Capture | null>(null);
  const render = useServerFn(renderToothView);
  const [views, setViews] = useState<Map<string, { scan: JawScan; images: Array<string | null> }>>(new Map());
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const canal = props.layers;
  const total = TOOTH_VIEWS.length;
  const key = toothViewPlanKey(props.tooth, canal, props.crownOpen, props.implant ?? null, props.veneer ?? null);
  const cached = views.get(key);
  const set = cached?.scan === props.scan ? cached.images : undefined;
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
    setViews((prev) => new Map(prev).set(key, { scan: props.scan, images: results }));
    if (results.some((r) => r === null)) { setError(`${String(results.filter((r) => r === null).length)} de ${String(total)} vistas falharam. Renderize de novo.`); }
    setBusy(null);
    setShow3d(false);
  };
  return <div className="relative h-full w-full">
    <Canvas frameloop="demand" camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}><ZoomCamera zoom={props.zoom} /><StudioLights /><Spin {...props} canal={canal} capture={capture} /><Finish /></Canvas>
    {ready && !show3d && current !== null ? <img src={current} alt={`Dente ${props.tooth} renderizado`} className="pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ transform: `scale(${String(props.zoom)})` }} /> : null}
    {token === null ? null : <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
      <button type="button" className={canal ? "pax-well" : "pax-key"} aria-pressed={canal} disabled={busy !== null} onClick={() => { props.onLayers(!canal); }}>Canal</button>
      {busy === null ? <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" onClick={() => { void generate(); }}>{ready ? "Renderizar de novo" : `Renderizar ${String(total)} vistas`}</button> : <span className="pax-key" role="status">Renderizando {busy}/{total}…</span>}
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver renderizado" : "Ver 3D"}</button> : null}
    </div>}
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-2 text-center text-xs">{error}</p>}
  </div>;
}
