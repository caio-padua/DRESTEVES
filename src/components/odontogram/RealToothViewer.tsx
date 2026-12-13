import { measureMargin } from "@/lib/veneer-coverage";
import { SeatPulse } from "./ScanFeedback";
import type { SeatFeedback } from "./ScanFeedback";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils } from "three";
import type { BufferGeometry, Group } from "three";
import { AtlasCrownFill } from "./AtlasCrownFill";
import { preparedTooth, useScanImplantSeat, useScanVeneer } from "./filled-tooth";
import { PlannedFixture } from "./DesignCrown";
import type { PlacedImplant } from "@/lib/implants";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { PEARL_BASE } from "@/lib/enamel-finish";
import { useCountedProgress } from "./processing-activity";
import { nearestToothView, TOOTH_VIEWS, toothViewPlanKey } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";
import { veneerArchMatrix, veneerProfile } from "@/lib/scan-restorations";
import type { VeneerProfileId } from "@/lib/scan-restorations";

type Props = {
  feedback?: SeatFeedback | undefined;
  scan: JawScan;
  tooth: number;
  yaw: number;
  pitch: number;
  zoom: number;
  layers: boolean;
  onLayers: (layers: boolean) => void;
  crownOpen: boolean;
  reducedMotion: boolean;
  token?: string | null;
  implant?: PlacedImplant | undefined;
  veneer?: VeneerProfileId | undefined;
};
type Capture = { run: () => Array<string> };

const FIT = 4.6;

function Spin({
  onReference,
  scan,
  tooth,
  yaw,
  pitch,
  implant,
  canal,
  crownOpen,
  capture,
  feedback,
  shell: veneer,
}: Props & {
  onReference: (visible: boolean) => void;
  canal: boolean;
  shell: BufferGeometry | null;
  capture: { current: Capture | null };
}): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera, invalidate } = useThree();
  const body = scan.bodies.get(tooth);
  const prepared = useMemo(
    (): ReturnType<typeof preparedTooth> =>
      body === undefined || implant !== undefined
        ? null
        : preparedTooth(scan, tooth, body.solid.frame),
    [body, scan, tooth, implant],
  );
  const crown = prepared?.crown ?? null;
  const finish = prepared?.finish ?? null;
  const seat = useScanImplantSeat(scan, tooth, implant?.adjustment);
  useEffect((): (() => void) => {
    capture.current = {
      run: (): Array<string> => {
        const g = group.current;
        if (g === null) {
          return [];
        }
        const saved = [g.rotation.x, g.rotation.y];
        const shots = TOOTH_VIEWS.map((v): string => {
          g.rotation.set(MathUtils.degToRad(v.pitch), MathUtils.degToRad(v.yaw), 0);
          gl.render(scene, camera);
          return gl.domElement.toDataURL("image/png");
        });
        g.rotation.set(saved[0] ?? 0, saved[1] ?? 0, 0);
        invalidate();
        return shots;
      },
    };
    return (): void => {
      capture.current = null;
    };
  }, [gl, scene, camera, capture, invalidate]);
  if (implant !== undefined && seat !== null) {
    return (
      <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
        <group scale={0.17} rotation={[0, Math.PI, 0]}>
          <group rotation={[-Math.PI / 2, 0, 0]}>
            <SeatPulse feedback={feedback} direction={1}>
              <PlannedFixture tooth={tooth} seat={seat} implant={implant} open={crownOpen} />
            </SeatPulse>
          </group>
        </group>
      </group>
    );
  }
  if (body === undefined || crown === null || finish === null) {
    return null;
  }
  const { rootLength } = body.solid;
  const shownRoot = rootLength * 1.6;
  const scale = FIT / (crown.height + shownRoot);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return (
    <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
      <group scale={scale} rotation={[0, Math.PI, 0]}>
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <SeatPulse feedback={feedback} direction={1}>
            <group position={[-crown.axis[0], -crown.axis[1], (shownRoot - crown.height) / 2]}>
              <AtlasCrownFill
                tooth={tooth}
                scanGeometry={finish.geometry}
                scan={scan}
                canal={canal}
                showRoot
                baseZ={crown.baseZ}
                onReference={onReference}
              />
              {veneer === null || implant?.crown === false ? null : (
                <mesh name={`lente-isolada-${String(tooth)}`} geometry={veneer}>
                  <meshPhysicalMaterial
                    color={PEARL_BASE}
                    roughness={0.18}
                    clearcoat={1}
                    clearcoatRoughness={0.1}
                    side={DoubleSide}
                  />
                </mesh>
              )}
            </group>
          </SeatPulse>
        </group>
      </group>
    </group>
  );
}

export default function RealToothViewer(props: Props): ReactNode {
  const capture = useRef<Capture | null>(null);
  const render = useServerFn(renderToothView);
  const [views, setViews] = useState<Map<string, { scan: JawScan; images: Array<string | null> }>>(
    new Map(),
  );
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const canal = props.layers;
  const total = TOOTH_VIEWS.length;
  useCountedProgress("paint", busy, total);
  const [reference, setReference] = useState(false);
  const key = toothViewPlanKey(
    props.tooth,
    canal,
    props.crownOpen,
    props.implant ?? null,
    props.veneer ?? null,
  );
  const cached = views.get(key);
  const set = cached?.scan === props.scan ? cached.images : undefined;
  const ready = set !== undefined && set.some((v): boolean => v !== null);
  const current =
    set === undefined ? null : (set[nearestToothView(props.yaw, props.pitch)] ?? null);
  const profile = props.veneer;
  const [lensState, setLensState] = useState<"loading" | "ready" | "unavailable">("loading");
  const shell = useScanVeneer(
    props.scan,
    props.tooth,
    profile === undefined ? undefined : veneerProfile(profile).thicknessMm,
    setLensState,
  );
  const coverage = useMemo((): ReturnType<typeof measureMargin> => {
    const body = props.scan.bodies.get(props.tooth);
    const margin = props.scan.inspections?.get(props.tooth)?.margin;
    if (body === undefined || margin === undefined || shell === null) {
      return null;
    }
    const prepared = preparedTooth(props.scan, props.tooth, body.solid.frame);
    return prepared === null
      ? null
      : measureMargin(margin, shell, veneerArchMatrix(body.matrix, prepared.crown.baseZ));
  }, [props.scan, props.tooth, shell]);
  const token = props.token ?? null;
  const generate = async (): Promise<void> => {
    if (token === null || capture.current === null) {
      return;
    }
    const shots = capture.current.run();
    setError(null);
    setBusy(0);
    let done = 0;
    const results = await Promise.all(
      shots.map(async (image, i): Promise<string | null> => {
        try {
          const view = TOOTH_VIEWS[i];
          const r = await render({
            data: {
              token,
              tooth: props.tooth,
              yaw: view?.yaw ?? 0,
              pitch: view?.pitch ?? 0,
              canal,
              image,
            },
          });
          return r.image;
        } catch {
          return null;
        } finally {
          done += 1;
          setBusy(done);
        }
      }),
    );
    setViews((prev): Map<string, { scan: JawScan; images: Array<string | null> }> =>
      new Map(prev).set(key, { scan: props.scan, images: results }),
    );
    if (results.some((r): boolean => r === null)) {
      setError(
        `${String(results.filter((r): boolean => r === null).length)} de ${String(total)} vistas falharam. Renderize de novo.`,
      );
    }
    setBusy(null);
    setShow3d(false);
  };
  return (
    <div className="relative h-full w-full">
      <Canvas
        frameloop="demand"
        camera={{ position: [0, 0, 9], fov: 34 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <ZoomCamera zoom={props.zoom} />
        <StudioLights />
        <Spin {...props} onReference={setReference} shell={shell} canal={canal} capture={capture} />
        <Finish />
      </Canvas>
      {ready && !show3d && current !== null ? (
        <img
          src={current}
          alt={`Dente ${props.tooth} renderizado`}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{ transform: `scale(${String(props.zoom)})` }}
        />
      ) : null}
      {token === null ? null : (
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
          {busy === null ? (
            <button
              type="button"
              className="pax-key"
              title="Serviço pago · PaxMed Odonto"
              onClick={(): void => {
                void generate();
              }}
            >
              {ready ? "Renderizar de novo" : `Renderizar ${String(total)} vistas`}
            </button>
          ) : (
            <span className="pax-key" role="status">
              Renderizando {busy}/{total}…
            </span>
          )}
          {ready ? (
            <button
              type="button"
              className="pax-key"
              aria-pressed={show3d}
              onClick={(): void => {
                setShow3d(!show3d);
              }}
            >
              {show3d ? "Ver renderizado" : "Ver 3D"}
            </button>
          ) : null}
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-2 top-2 pax-hint">
        {reference && props.implant === undefined ? <p>Reconstrução de referência</p> : null}
        {profile === undefined ? null : (
          <p>
            {shell === null
              ? lensState === "loading"
                ? "Preparando a lente…"
                : "Lente indisponível para este dente"
              : coverage === null
                ? "Margem vestibular sem amostras para comparação"
                : `Margem estimada · ${coverage.within}/${coverage.sampled} pontos a até 0,25 mm · maior distância ${coverage.worstMm.toFixed(2)} mm`}
          </p>
        )}
      </div>
      {error === null ? null : (
        <p role="alert" className="absolute inset-x-2 top-2 text-center text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
