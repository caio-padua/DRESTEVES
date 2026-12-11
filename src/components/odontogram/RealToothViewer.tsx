import { Suspense, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { MathUtils } from "three";
import type { Group } from "three";
import { SolidTooth } from "./real-tooth";
import { AtlasRoot } from "./AtlasRoot";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights } from "./scene-parts";
import { nearestToothView, PEARL, TOOTH_VIEWS } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; layers: boolean; reducedMotion: boolean; token?: string | null };
type Capture = { run: () => Array<string> };

const FIT = 4.6;

function Spin({ scan, tooth, yaw, pitch, reducedMotion, canal, frozen, capture }: Props & { canal: boolean; frozen: boolean; capture: { current: Capture | null } }): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera } = useThree();
  const body = scan.bodies.get(tooth);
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
  useFrame((state, delta) => {
    const g = group.current;
    if (g === null) { return; }
    const spin = reducedMotion || frozen ? 0 : state.clock.getElapsedTime() * 0.25;
    const ty = MathUtils.degToRad(yaw) + spin;
    const tx = MathUtils.degToRad(pitch);
    g.rotation.y = reducedMotion ? ty : MathUtils.damp(g.rotation.y, ty, 7, delta);
    g.rotation.x = reducedMotion ? tx : MathUtils.damp(g.rotation.x, tx, 7, delta);
  });
  if (body === undefined) { return null; }
  const { crownHeight, rootLength, axis, cervicalRadius } = body.solid;
  const shownRoot = rootLength * 1.6;
  const scale = FIT / (crownHeight + shownRoot);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return <group ref={group}>
    <group scale={scale} rotation={[0, Math.PI, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-axis[0], -axis[1], (shownRoot - crownHeight) / 2]}>
          <SolidTooth body={body} color={PEARL} root={false} pulp={canal} placed={false} />
          <Suspense fallback={null}><AtlasRoot tooth={tooth} neckRadius={cervicalRadius} axis={axis} /></Suspense>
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
    <Canvas camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}><StudioLights /><Spin {...props} canal={canal} frozen={ready && !show3d} capture={capture} /><Finish /></Canvas>
    {ready && !show3d && current !== null ? <img src={current} alt={`Dente ${props.tooth} renderizado`} className="pointer-events-none absolute inset-0 h-full w-full object-contain" /> : null}
    {token === null ? null : <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
      <button type="button" className={canal ? "pax-well" : "pax-key"} aria-pressed={canal} disabled={busy !== null} onClick={() => { setCanal(!canal); }}>Canal</button>
      {busy === null ? <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" onClick={() => { void generate(); }}>{ready ? "Renderizar de novo" : `Renderizar ${String(total)} vistas`}</button> : <span className="pax-key" role="status">Renderizando {busy}/{total}…</span>}
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver renderizado" : "Ver 3D"}</button> : null}
    </div>}
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-2 text-center text-xs">{error}</p>}
  </div>;
}
