import { useDesignedLens, useLensGeometry } from "./reformed-lens";
import { useFitPlanning } from "@/lib/fit-planning";
import type { VeneerReform } from "@/lib/veneer-reform";
import type { Piece } from "./piece-state";
import { SeatPulse } from "./ScanFeedback";
import type { SeatFeedback } from "./ScanFeedback";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { useCrownSite } from "./anatomical-proposal";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils, Vector3, Sphere } from "three";
import type { BufferGeometry, Group } from "three";
import { AtlasCrownFill } from "./AtlasCrownFill";
import { preparedTooth, useScanImplantSeat } from "./filled-tooth";
import { PlannedFixture, referenceSeat } from "./DesignCrown";
import type { PlacedImplant } from "@/lib/implants";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { PEARL_BASE } from "@/lib/enamel-finish";
import { useCountedProgress } from "./processing-activity";
import { nearestToothView, TOOTH_VIEWS, toothViewPlanKey } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";
import { veneerProfile } from "@/lib/scan-restorations";
import type { VeneerProfileId } from "@/lib/scan-restorations";

type Props = {
  piece?: Piece;
  color?: string;
  design?: VeneerReform | undefined;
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
  piece = "root",
  color,
  marker,
  onSource,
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
  marker: [Vector3, Vector3] | null;
  onSource: (name: string) => void;
  onReference: (visible: boolean) => void;
  canal: boolean;
  shell: BufferGeometry | null;
  capture: { current: Capture | null };
}): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera, invalidate, size } = useThree();
  const aspect = Math.min(1, size.width / Math.max(1, size.height));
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
  const fit = useMemo((): Sphere | null => {
    if (!finish || piece === "root") {
      return null;
    }
    const geometry = piece === "lens" ? veneer : finish.geometry;
    if (!geometry) {
      return null;
    }
    if (geometry.boundingSphere === null) {
      geometry.computeBoundingSphere();
    }
    const sphere = geometry.boundingSphere?.clone() ?? new Sphere();
    if (piece === "layered" && veneer) {
      if (!veneer.boundingSphere) {
        veneer.computeBoundingSphere();
      }
      if (veneer.boundingSphere) {
        sphere.union(veneer.boundingSphere);
      }
    }
    if (marker) {
      sphere.expandByPoint(marker[0]);
      sphere.expandByPoint(marker[1]);
    }
    return sphere.radius > 0 ? sphere : null;
  }, [finish, piece, veneer, marker]);
  const localSeat = useScanImplantSeat(scan, tooth, implant?.adjustment);
  const seat =
    body === undefined && implant !== undefined ? referenceSeat(tooth, implant) : localSeat;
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
        <group
          scale={(piece === "proposal" ? 0.32 : 0.17) * aspect}
          position={[0, piece === "proposal" ? -1.45 * aspect : 0, 0]}
          rotation={[0, Math.PI, 0]}
        >
          <group rotation={[-Math.PI / 2, 0, 0]}>
            <SeatPulse feedback={feedback} direction={1}>
              <PlannedFixture
                scan={scan}
                onSource={onSource}
                proposalOnly={piece === "proposal"}
                tooth={tooth}
                seat={seat}
                implant={implant}
                open={crownOpen}
              />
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
  const shownRoot = piece === "root" ? rootLength * 1.6 : 0;
  const scale = fit ? (2.12 * aspect) / fit.radius : FIT / (crown.height + shownRoot);
  const offset: [number, number, number] = fit
    ? [-fit.center.x, -fit.center.y, -fit.center.z]
    : [-crown.axis[0], -crown.axis[1], (shownRoot - crown.height) / 2];
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return (
    <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
      <group scale={scale} rotation={[0, Math.PI, 0]}>
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <SeatPulse feedback={feedback} direction={1}>
            <group position={offset}>
              {marker ? (
                <group name="conferencia-cervical">
                  <Line
                    points={marker}
                    color="#ce4e24"
                    lineWidth={2}
                    depthTest={false}
                    depthWrite={false}
                    renderOrder={901}
                  />
                  {marker.map((p, i): ReactNode => (
                    <mesh key={i} position={p} renderOrder={902}>
                      <sphereGeometry args={[0.13, 16, 12]} />
                      <meshBasicMaterial
                        color={i === 0 ? "#00716a" : "#cf4418"}
                        depthTest={false}
                        depthWrite={false}
                      />
                    </mesh>
                  ))}
                </group>
              ) : null}
              {piece === "lens" ? null : (
                <AtlasCrownFill
                  tooth={tooth}
                  scanGeometry={finish.geometry}
                  scan={scan}
                  canal={canal}
                  showRoot={piece === "root"}
                  baseZ={crown.baseZ}
                  onReference={onReference}
                />
              )}
              {veneer === null || implant?.crown === false ? null : (
                <mesh name={`lente-isolada-${String(tooth)}`} geometry={veneer}>
                  <meshPhysicalMaterial
                    color={color ?? PEARL_BASE}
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
  const { plan } = useFitPlanning();
  const capture = useRef<Capture | null>(null);
  const render = useServerFn(renderToothView);
  const [views, setViews] = useState<Map<string, { scan: JawScan; images: Array<string | null> }>>(
    new Map(),
  );
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const plannedSite = useCrownSite(props.scan, props.tooth);
  const [showMargin, setShowMargin] = useState(false);
  const [source, setSource] = useState("");
  const canal = props.layers && (props.piece ?? "root") === "root";
  const total = TOOTH_VIEWS.length;
  useCountedProgress("paint", busy, total);
  const [reference, setReference] = useState(false);
  const key =
    toothViewPlanKey(
      props.tooth,
      canal,
      props.crownOpen,
      props.implant ?? null,
      props.veneer ?? null,
    ) +
    JSON.stringify([
      props.piece,
      props.design,
      plan,
      props.color,
      plannedSite,
      props.implant?.crown === true ? source : null,
    ]);
  const cached = views.get(key);
  const set = cached?.scan === props.scan ? cached.images : undefined;
  const ready = set !== undefined && set.some((v): boolean => v !== null);
  const current =
    set === undefined ? null : (set[nearestToothView(props.yaw, props.pitch)] ?? null);
  const profile = props.veneer;
  const lens = useDesignedLens(
    props.scan,
    props.tooth,
    profile === undefined ? undefined : veneerProfile(profile).thicknessMm,
    props.design,
  );
  const shell = useLensGeometry(lens);
  const coverage = lens?.coverage ?? null;
  const marker = useMemo((): [Vector3, Vector3] | null => {
    if (!showMargin || !coverage || !lens) {
      return null;
    }
    const inverse = lens.toArch.clone().invert();
    const point = new Vector3(...coverage.worstPoint).applyMatrix4(inverse);
    const target = new Vector3(...coverage.worstTo).applyMatrix4(inverse);
    return coverage.worstFrom === "reference" ? [point, target] : [target, point];
  }, [showMargin, coverage, lens]);
  const waiting =
    marker !== null ||
    (profile !== undefined && shell === null) ||
    (props.implant?.crown === true &&
      (source === "" || source.startsWith("Preparando") || source.includes("indisponível")));
  const token = props.token ?? null;
  const frameHeight = token !== null && marker === null ? "calc(100% - 48px)" : "100%";
  const generate = async (): Promise<void> => {
    if (waiting || token === null || capture.current === null) {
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
        style={{ height: frameHeight }}
        frameloop="demand"
        camera={{ position: [0, 0, 9], fov: 34 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <ZoomCamera zoom={props.zoom} />
        <StudioLights />
        <Spin
          {...props}
          marker={marker}
          onSource={setSource}
          onReference={setReference}
          shell={shell}
          canal={canal}
          capture={capture}
        />
        <Finish />
      </Canvas>
      {ready && !show3d && current !== null && marker === null ? (
        <img
          src={current}
          alt={`Dente ${props.tooth} renderizado`}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          style={{ height: frameHeight, transform: `scale(${String(props.zoom)})` }}
        />
      ) : null}
      {coverage ? (
        <button
          type="button"
          aria-pressed={showMargin}
          style={{ textTransform: "none" }}
          className="pax-key pax-mini absolute left-2 top-9"
          onClick={(): void => {
            setShowMargin(!showMargin);
          }}
        >
          {showMargin ? "Ocultar desvio" : "Ver maior desvio"} ·{" "}
          {coverage.worstMm.toFixed(2).replace(".", ",")} mm
        </button>
      ) : null}
      {marker ? (
        <p className="pax-hint pointer-events-none absolute inset-x-2 bottom-2 text-center">
          <span className="text-teal-800">● Referência</span> ·{" "}
          <span className="text-orange-800">● Borda da lente</span>
        </p>
      ) : null}
      {token === null || marker !== null ? null : (
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
          {busy === null ? (
            <button
              type="button"
              className="pax-key"
              disabled={waiting}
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
        {props.implant?.crown === true ? <p>{source}</p> : null}
        {reference && props.implant === undefined && props.piece !== "lens" ? (
          <p>Reconstrução de referência</p>
        ) : null}
        {profile === undefined ? null : (
          <p>
            {shell === null
              ? lens === undefined
                ? "Preparando a lente…"
                : "Lente indisponível para este dente"
              : coverage === null
                ? "Margem vestibular sem amostras para comparação"
                : `Borda cervical · ${coverage.cervicalMm.toFixed(2).replace(".", ",")} mm · ${coverage.pendingSegments.length} trechos pendentes`}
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
