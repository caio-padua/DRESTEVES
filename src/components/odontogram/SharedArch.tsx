import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { isFdi } from "@/lib/arch-split";
import { defaultSimulation } from "@/lib/scan-simulation";
import type { Simulation } from "@/lib/scan-simulation";
import { arrowAngles, draggedAngles } from "@/lib/viewer-navigation";
import { useSavedPaint } from "../paint/painted-mouth";
import type { JawScan } from "./real-tooth";
import type { LogState } from "./use-reconstruction-log";
import { useViewerInertia } from "./use-viewer-inertia";

const ScannedArch = lazy(() => import("./ScannedArch"));
const PLASTER = "#e7ddc8";
const jaws = [{ id: "both", label: "Ambas" }, { id: "upper", label: "Arcada de cima" }, { id: "lower", label: "Arcada de baixo" }] as const;
const logLabels: Readonly<Record<LogState, string>> = { gravado: "Reconstrução gravada com a data de hoje", igual: "Reconstrução igual à última gravada", falhou: "Não foi possível gravar a reconstrução · reabra o exame" };

/** Teeth the engine separated in each arch; null for an arch not reconstructed yet. */
export type ArchTeeth = { upper: Array<number> | null; lower: Array<number> | null };
/** Planned pieces that stand in place of their scanned teeth, per arch, already brought to the line. */
export type ArchPieces = Partial<Record<"upper" | "lower", ReadonlyMap<number, Float32Array>>>;
type Props = { token: string; screen: string; selected: number | null; onPick: (fdi: number) => void; onTeeth?: (teeth: ArchTeeth) => void; onScans?: (scans: ArchScans) => void; tones?: Partial<Record<"upper" | "lower", ReadonlyMap<number, Uint8Array>>> | undefined; pieces?: ArchPieces | undefined; pieceColor?: string | undefined; presets?: boolean; frame?: number };
type JawId = (typeof jaws)[number]["id"];
/** One fixed view of the result. */
export type ArchView = { id: string; label: string; yaw: number; pitch: number; open: boolean; jaw: JawId };
function around(prefix: string, jaw: JawId): Array<ArchView> {
  return [0, 30, 60, 90, -30, -60, -90].map((yaw): ArchView => ({ id: `${prefix}-${String(yaw)}`, label: yaw === 0 ? "Frente" : `${yaw > 0 ? "Direita" : "Esquerda"} ${String(Math.abs(yaw))}°`, yaw, pitch: 0, open: false, jaw }));
}
/** Fixed views of the result: mouth closed all the way round, the lower arch alone all the way round and from above, then the mouth open. */
export const archViews: ReadonlyArray<{ group: string; views: ReadonlyArray<ArchView> }> = [
  { group: "Boca fechada", views: around("fechada", "both") },
  { group: "Só embaixo", views: [...around("baixo", "lower"), { id: "baixo-inclinada", label: "De cima, inclinada", yaw: 0, pitch: 40, open: false, jaw: "lower" }, { id: "baixo-cima", label: "De cima", yaw: 0, pitch: 80, open: false, jaw: "lower" }] },
  { group: "Boca aberta", views: [
    { id: "aberta-0", label: "Frente", yaw: 0, pitch: 0, open: true, jaw: "both" },
    { id: "aberta-30", label: "Direita 30°", yaw: 30, pitch: 0, open: true, jaw: "both" },
    { id: "aberta--30", label: "Esquerda 30°", yaw: -30, pitch: 0, open: true, jaw: "both" },
    { id: "cima-baixo", label: "Em cima, vista de baixo", yaw: 0, pitch: -80, open: false, jaw: "upper" },
  ] },
];
/** The reconstructed arches themselves, for a screen that measures the crowns. */
export type ArchScans = Partial<Record<"upper" | "lower", JawScan>>;

function teethOf(scan: JawScan | undefined): Array<number> | null {
  return scan === undefined ? null : [...(scan.surfaces?.keys() ?? [])].filter((label) => isFdi(label)).toSorted((a, b) => a - b);
}

/**
 * The one arch of the open exam, the same the Odontograma draws: the engine's separation and fill, wet gum, each whole tooth tappable.
 * Other screens show this arch instead of drawing their own.
 * @param props Private access, the screen's name for the dated record, the selected tooth and what a tap does.
 * @returns The arch with its view controls.
 */
export function SharedArch(props: Props): ReactNode {
  const { token, screen, selected, onPick, onTeeth, onScans, pieces, tones, pieceColor, presets = false, frame } = props;
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [jaw, setJaw] = useState<JawId>("both");
  const [open, setOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [scans, setScans] = useState<Partial<Record<"upper" | "lower", JawScan>>>({});
  const [logged, setLogged] = useState<LogState | null>(null);
  const [reduced, setReduced] = useState(false);
  useEffect((): (() => void) => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const read = (): void => { setReduced(query.matches); };
    read();
    query.addEventListener("change", read);
    return (): void => { query.removeEventListener("change", read); };
  }, []);
  const paint = useSavedPaint(token);
  const set = paint.status === "ready" ? paint.paint.set : null;
  // The saved painted set gives the shade; the line between gum and tooth is the engine's. Without a painting the arch keeps the colour of the scan.
  const simulation = useMemo((): Simulation => (set === null ? defaultSimulation : { ...defaultSimulation, gumColor: set.gumColor, toothColor: set.toothColor }), [set]);
  const rotate = useCallback((dx: number, dy: number): void => {
    setYaw((v): number => draggedAngles({ yaw: v, pitch: 0 }, dx, 0).yaw);
    setPitch((v): number => draggedAngles({ yaw: 0, pitch: v }, 0, dy).pitch);
  }, []);
  const inertia = useViewerInertia(rotate, reduced);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const down = (event: PointerEvent<HTMLDivElement>): void => {
    inertia.stop();
    // A second finger is a pinch: the zoom takes over and the turn stops.
    drag.current = drag.current === null ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  };
  const move = (event: PointerEvent<HTMLDivElement>): void => {
    const last = drag.current;
    if (last === null || last.id !== event.pointerId || event.buttons === 0) { return; }
    inertia.move(event.clientX - last.x, event.clientY - last.y);
    drag.current = { id: last.id, x: event.clientX, y: event.clientY };
  };
  const up = (event: PointerEvent<HTMLDivElement>): void => {
    if (drag.current?.id !== event.pointerId) { return; }
    if (event.type === "pointerup") { inertia.release(); } else { inertia.stop(); }
    drag.current = null;
  };
  const key = (event: KeyboardEvent<HTMLDivElement>): void => {
    const next = arrowAngles({ yaw, pitch }, event.key);
    if (next.yaw === yaw && next.pitch === pitch) { return; }
    event.preventDefault();
    inertia.stop();
    setYaw(next.yaw);
    setPitch(next.pitch);
  };
  const onScan = useCallback((scan: JawScan): void => { setScans((all) => (all[scan.jaw] === scan ? all : { ...all, [scan.jaw]: scan })); }, []);
  const upper = scans.upper;
  const lower = scans.lower;
  useEffect((): void => {
    if (upper === undefined && lower === undefined) { return; }
    onTeeth?.({ upper: teethOf(upper), lower: teethOf(lower) });
  }, [upper, lower, onTeeth]);
  useEffect((): void => { onScans?.(scans); }, [scans, onScans]);
  const found = (teethOf(upper)?.length ?? 0) + (teethOf(lower)?.length ?? 0);
  const filled = (upper?.bodies.size ?? 0) + (lower?.bodies.size ?? 0);
  // The arch is final once the engine separated it again with the saved painting's gum, tooth and cervical marks.
  const painted = found > 0 && [upper, lower].every((scan): boolean => scan === undefined || scan.reviewed === true);

  return (
    <div className="grid gap-2">
      <div className="pax-stage relative h-[62vh] max-h-[46rem] min-h-80 touch-none overflow-hidden rounded-md" data-testid="case-arch" data-arch="exame" tabIndex={0} role="application" aria-label="Arcada do exame: arraste para girar, role para aproximar, setas giram" onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUpCapture={up} onPointerCancelCapture={up} onContextMenu={(event): void => { event.preventDefault(); }}>
        <ClientOnly fallback={null}>
          <Suspense fallback={<p role="status" className="p-3">Abrindo a arcada do exame…</p>}>
            <ScannedArch paint={paint.status === "ready" ? paint.paint : null} pieces={pieces} pieceTones={tones} pieceColor={pieceColor} frame={frame} token={token} screen={screen} onLogged={setLogged} yaw={yaw} pitch={pitch} open={open} resetKey={resetKey} reducedMotion={reduced} jaw={jaw} surface={PLASTER} natural={set !== null} simulation={simulation} onReady={setReady} selected={selected} hovered={hover} onHoverTooth={setHover} onPickTooth={onPick} onScan={onScan} />
          </Suspense>
        </ClientOnly>
        <p role="status" className="pax-well absolute left-2 top-2" data-testid="exam-arch-status">{ready ? (found === 0 ? "Separando e preenchendo os dentes…" : "Arcada do exame · toque num dente") : "Abrindo a arcada do exame…"}</p>
      </div>
      <p className="text-sm" data-testid="exam-teeth" data-painted={painted ? "sim" : "nao"}>{found === 0 ? "Dentes ainda em separação" : `${String(found)} dentes separados · ${String(filled)} preenchidos · em cima ${String(teethOf(upper)?.length ?? 0)} · embaixo ${String(teethOf(lower)?.length ?? 0)} · ${painted ? "gengiva, dente e cervical pela pintura de IA salva" : set === null ? "sem pintura salva: corte só do motor" : "aplicando a pintura de IA salva…"}`}</p>
      <p className="text-sm" data-testid="reconstruction-log">{logged === null ? "Registro datado · aguardando a reconstrução" : logLabels[logged]} · <Link to="/clinica/vistorias" className="underline">Ver histórico por data</Link></p>
      {presets ? archViews.map(({ group, views }) => (
        <div key={group} className="flex flex-wrap items-center gap-2" role="group" aria-label={group}>
          <span className="pax-label w-28">{group}</span>
          {views.map((view) => {
            const on = yaw === view.yaw && pitch === view.pitch && open === view.open && jaw === view.jaw;
            return <button key={view.id} type="button" data-testid={`view-${view.id}`} aria-pressed={on} className={on ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { inertia.stop(); setYaw(view.yaw); setPitch(view.pitch); setOpen(view.open); setJaw(view.jaw); setResetKey((k) => k + 1); }}>{view.label}</button>;
          })}
        </div>
      )) : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Vista da arcada">
        {jaws.map((item) => <button key={item.id} type="button" aria-pressed={jaw === item.id} className={jaw === item.id ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setJaw(item.id); }}>{item.label}</button>)}
        <button type="button" aria-pressed={open} className={open ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setOpen(!open); }}>Abrir a boca</button>
        <button type="button" className="pax-key" onClick={(): void => { inertia.stop(); setYaw(0); setPitch(0); setResetKey((k) => k + 1); }}>Frente</button>
      </div>
      <p className="pax-hint">Arraste para girar · role ou afaste dois dedos para aproximar · é a mesma arcada do Odontograma</p>
    </div>
  );
}
