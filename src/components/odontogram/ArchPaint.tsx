import { useCountedProgress } from "./processing-activity";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { loadCreditBalance, loadPaintCameras, loadPaintedViews, simulateScanGingiva } from "@/lib/scan-simulation.functions";
import { CREDITS_PER_EXAM } from "@/lib/exam-credits";
import type { ViewCamera } from "@/lib/tissue-projection";
import type { SimulationResult } from "@/lib/smile-simulation.functions";
import { loadArchViews, saveArchViews } from "@/lib/arch-view-store";
import { gumSwatches, toothSwatches } from "@/lib/scan-simulation";
import { CLINICAL_VIEWS, paintKey } from "@/lib/clinical-views";
import type { ClinicalView } from "@/lib/clinical-views";
import { fitBox, PAINT_SIZE } from "@/lib/paint-frame";
import type { ProjectionResult, ScanFrames, ScanMaskCapture, TissueProjector } from "@/lib/scan-capture";

type Payer = "Paciente" | "Clínica";
const payers: ReadonlyArray<Payer> = ["Paciente", "Clínica"];
type Views = Array<string | null>;
type Swatch = { color: string; label: string };
type Pose = { yaw: number; pitch: number; jaw: string };
type Props = { photosOpen: boolean; onPhotosOpen: (open: boolean) => void; hasFixtures: boolean; inspectingTissue?: boolean; comparing: boolean; implantMode: boolean; gumColor: string; onGumColor: (color: string) => void; token: string; pose: Pose; missing: ReadonlyArray<number>; toothColor: string; onToothColor: (color: string) => void; onPose: (pose: Pose) => void; captureMask: ScanMaskCapture; onPlanVeneers: () => void; projector?: () => TissueProjector | null | undefined; onProjected?: (result: ProjectionResult) => void };
type Simulate = (input: { data: FormData }) => Promise<SimulationResult>;

const TOOTH_FALLBACK: Swatch = { color: "#f7f4ec", label: "BL1" };

function frameBlob(source: HTMLCanvasElement | HTMLImageElement): Promise<Blob | null> {
  // A IA trabalha em 3:2: foto e segmentação usam exatamente o mesmo enquadramento.
  const frame = document.createElement("canvas");
  frame.width = PAINT_SIZE.width;
  frame.height = PAINT_SIZE.height;
  const ctx = frame.getContext("2d");
  if (ctx === null) { return Promise.resolve(null); }
  ctx.fillStyle = "#0b1630";
  ctx.fillRect(0, 0, frame.width, frame.height);
  const box = fitBox(source.width, source.height);
  ctx.drawImage(source, box.x, box.y, box.width, box.height);
  return new Promise<Blob | null>((resolve): void => { frame.toBlob(resolve, "image/png"); });
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject): void => {
    const image = new Image();
    image.addEventListener("load", (): void => { resolve(image); }, { once: true });
    image.addEventListener("error", (): void => { reject(new Error("Não foi possível ler a delimitação.")); }, { once: true });
    image.src = url;
  });
}

async function capturePair(frames: ScanFrames | null): Promise<{ photo: Blob; segmentation: Blob; camera: ViewCamera } | null> {
  if (frames === null) { return null; }
  const [photo, segmentation] = await Promise.all([
    loadImage(frames.photo).then(frameBlob), loadImage(frames.segmentation).then(frameBlob),
  ]);
  return photo === null || segmentation === null ? null : { photo, segmentation, camera: frames.camera };
}

type Job = { allowed: () => boolean; simulate: Simulate; token: string; view: ClinicalView; gum: Swatch; tooth: Swatch; missing: string; onPose: (pose: Pose) => void; captureMask: ScanMaskCapture };

async function paintView(job: Job): Promise<string> {
  if (!job.allowed()) { throw new Error("Pintura interrompida."); }
  job.onPose({ yaw: job.view.yaw, pitch: job.view.pitch, jaw: job.view.jaw });
  await new Promise((resolve): void => { window.setTimeout(resolve, 1400); });
  if (!job.allowed()) { throw new Error("Pintura interrompida."); }
  const pair = await capturePair(job.captureMask());
  if (pair === null) { throw new Error("Não foi possível delimitar os dentes antes da pintura."); }
  const form = new FormData();
  form.set("token", job.token);
  form.set("gumColor", job.gum.color);
  form.set("toothColor", job.tooth.color);
  form.set("gumName", job.gum.label);
  form.set("toothName", job.tooth.label);
  form.set("view", job.view.prompt);
  form.set("missing", job.missing);
  form.set("viewId", job.view.id);
  form.set("camera", JSON.stringify(pair.camera));
  form.set("photo", new File([pair.photo], `arcada-${job.view.id}.png`, { type: "image/png" }));
  form.set("segmentation", new File([pair.segmentation], `segmentacao-${job.view.id}.png`, { type: "image/png" }));
  if (!job.allowed()) { throw new Error("Pintura interrompida."); }
  const result = await job.simulate({ data: form });
  if (result.image === null) { throw new Error(result.error); }
  return result.image;
}

export function paintedPhotoVisible(implantMode: boolean, show3d: boolean, progress: number | null): boolean {
  return !implantMode && !show3d && progress === null;
}

/**
 * AI clinical photo set: paints the 7 fixed views in the chosen gum and tooth colours and keeps each set in this browser.
 * @param props - Exam token, current pose, missing teeth and the pose setter.
 * @returns Overlay with its controls.
 */
export function ArchPaint(props: Props): ReactNode {
  const simulate = useServerFn(simulateScanGingiva);
  const loadSaved = useServerFn(loadPaintedViews);
  const loadCameras = useServerFn(loadPaintCameras);
  const loadBalance = useServerFn(loadCreditBalance);
  return <ArchPhotoSeries {...props} simulate={simulate} loadSaved={loadSaved} loadCameras={loadCameras} loadBalance={loadBalance} />;
}

type ViewsQuery = { data: { token: string; gumName: string; toothName: string; missing: string; viewIds: Array<string>; projected?: boolean } };
type PhotoSeriesProps = Props & { simulate: Simulate; loadSaved: (input: ViewsQuery) => Promise<Array<string | null> | null>; loadCameras?: (input: ViewsQuery) => Promise<Array<ViewCamera | null>>; loadBalance?: (input: { data: { token: string } }) => Promise<{ balance: number; perExam: number }> };

/** Renders one exam's stored series and the controls for explicit painting.
 * @param props - Case, selected pose, colour palette and photo services.
 * @returns The arch photograph controls.
 */
export function ArchPhotoSeries(props: PhotoSeriesProps): ReactNode {
  const { token, pose, missing, onPose, onToothColor, simulate, loadSaved } = props;
  const gum = gumSwatches.find((swatch): boolean => swatch.color === props.gumColor) ?? { color: props.gumColor, label: "Rosa da arcada" };
  const tooth = toothSwatches.find((s): boolean => s.color === props.toothColor) ?? toothSwatches[0] ?? TOOTH_FALLBACK;
  const [views, setViews] = useState<Views | null>(null);
  const [current, setCurrent] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>((): Set<string> => new Set());
  const running = useRef(false);
  const active = useRef(false);
  const blocked = props.implantMode || props.hasFixtures || props.inspectingTissue === true || props.comparing;
  const allowed = useRef(false);
  useLayoutEffect((): void => { allowed.current = !blocked; }, [blocked]);
  useEffect((): (() => void) => {
    active.current = true;
    return (): void => { active.current = false; };
  }, []);
  const [payer, setPayer] = useState<Payer>("Paciente");
  const missingText = missing.toSorted((a, b): number => a - b).join(",");
  const storeKey = `${paintKey(token.slice(0, 16), gum.label, tooth.label, missing)}|v3`;
  const [balance, setBalance] = useState<number | null>(null);
  const [projection, setProjection] = useState<ProjectionResult | "running" | null>(null);
  const projectedFor = useRef<string | null>(null);
  const query = (): ViewsQuery => ({ data: { token, gumName: gum.label, toothName: tooth.label, missing: missingText, viewIds: CLINICAL_VIEWS.map((v): string => v.id), projected: true } });
  function refreshBalance(): void {
    if (props.loadBalance === undefined) { return; }
    const load = props.loadBalance;
    void (async (): Promise<void> => {
      try {
        const r = await load({ data: { token } });
        if (active.current) { setBalance(r.balance); }
      } catch {
        setBalance((previous): number | null => previous);
      }
    })();
  }
  async function projectViews(painted: Views, signature: string): Promise<void> {
    const project = props.projector?.();
    if (project === null || project === undefined || props.loadCameras === undefined || projectedFor.current === signature) { return; }
    projectedFor.current = signature;
    setProjection("running");
    try {
      const cameras = await props.loadCameras(query());
      const inputs = await Promise.all(painted.map(async (url, k): Promise<{ image: HTMLImageElement; camera: ViewCamera } | null> => {
        const camera = cameras[k] ?? null;
        return url === null || camera === null ? null : { image: await loadImage(url), camera };
      }));
      const ready = inputs.filter((v): v is { image: HTMLImageElement; camera: ViewCamera } => v !== null);
      const result = ready.length === 0 ? null : project(ready, tooth.color);
      if (!active.current) { return; }
      setProjection(result);
      if (result !== null) { props.onProjected?.(result); }
    } catch {
      if (active.current) { setProjection(null); setError("Não foi possível levar as cores das fotos para o 3D."); }
    }
  }
  useEffect((): () => void => {
    let live = true;
    setViews(null);
    const savedHidden = CLINICAL_VIEWS.filter((view): boolean => {
      try { return localStorage.getItem(`paxmed:oculta:${storeKey}:${view.id}`) === "1"; }
      catch { return false; }
    });
    setHidden(new Set(savedHidden.map((view): string => view.id)));
    async function load(): Promise<void> {
      const local = await loadArchViews(storeKey);
      if (local !== null && local.length === CLINICAL_VIEWS.length && local.every((v): boolean => v !== null)) { if (live) { setViews(local); void projectViews(local, storeKey + ":7"); } return; }
      const remote = await loadSaved(query()).catch((): null => null);
      const merged = CLINICAL_VIEWS.map((_, k): string | null => local?.[k] ?? remote?.[k] ?? null);
      if (!live) { return; }
      setViews(merged.some((v): boolean => v !== null) ? merged : null);
      if (merged.some((v): boolean => v !== null)) {
        await saveArchViews(storeKey, merged).catch((): void => {});
        void projectViews(merged, storeKey + ":" + String(merged.filter((v): boolean => v !== null).length));
      }
    }
    refreshBalance();
    void load();
    return (): void => { live = false; };
  }, [storeKey]);
  async function step(i: number, acc: Views): Promise<Views> {
    const view = CLINICAL_VIEWS[i];
    if (view === undefined) { return acc; }
    if (acc[i] !== null && acc[i] !== undefined) { return step(i + 1, acc); }
    setProgress(i + 1);
    setCurrent(i);
    const image = await paintView({ allowed: (): boolean => active.current && allowed.current, simulate, token, view, gum, tooth, missing: missingText, onPose, captureMask: props.captureMask });
    const next = acc.map((v, k): string | null => (k === i ? image : v));
    if (active.current) { setViews(next); }
    await saveArchViews(storeKey, next).catch((): void => {});
    if (!active.current) { return next; }
    return step(i + 1, next);
  }
  async function generate(): Promise<void> {
    if (running.current || blocked) { return; }
    running.current = true;
    const before = pose;
    setError(null);
    props.onPhotosOpen(false);
    const start = views ?? CLINICAL_VIEWS.map((): null => null);
    try {
      const painted = await step(0, start);
      if (active.current) { setCurrent(0); refreshBalance(); await projectViews(painted, storeKey + ":" + String(painted.filter((v): boolean => v !== null).length)); }
    } catch {
      if (!active.current) { return; }
      setError("Uma foto não foi pintada. Toque em Continuar para terminar as que faltam.");
      refreshBalance();
      const saved = await loadArchViews(storeKey);
      setViews(saved);
      const last = saved === null ? 0 : Math.max(0, saved.findIndex((v): boolean => v !== null));
      setCurrent(last);
    } finally {
      running.current = false;
      if (active.current) { setProgress(null); onPose(before); }
    }
  }
  const done = views === null ? 0 : views.filter((v): boolean => v !== null).length;
  const ready = done > 0;
  const force3d = props.implantMode || props.inspectingTissue === true;
  const photoVisible = paintedPhotoVisible(force3d, !props.photosOpen, progress);
  const view = CLINICAL_VIEWS[current];
  const isHidden = view !== undefined && hidden.has(view.id);
  const image = photoVisible && !isHidden ? views?.[current] ?? null : null;
  function choosePhoto(index: number): void {
    const next = CLINICAL_VIEWS[index];
    if (next === undefined) { return; }
    setCurrent(index);
    onPose({ yaw: next.yaw, pitch: next.pitch, jaw: next.jaw });
  }
  function togglePhoto(): void {
    if (!props.photosOpen && views !== null) {
      const selected = views[current] ?? null;
      const index = selected === null ? views.findIndex((entry): boolean => entry !== null) : current;
      choosePhoto(index);
    }
    props.onPhotosOpen(!props.photosOpen);
  }
  function toggleHidden(): void {
    if (view === undefined) { return; }
    const changed = new Set(hidden);
    const key = `paxmed:oculta:${storeKey}:${view.id}`;
    if (isHidden) { changed.delete(view.id); } else { changed.add(view.id); }
    setHidden(changed);
    try {
      if (isHidden) { localStorage.removeItem(key); } else { localStorage.setItem(key, "1"); }
    } catch { setError("A preferência vale apenas enquanto esta tela estiver aberta."); }
  }
  const total = CLINICAL_VIEWS.length;
  useCountedProgress("paint", progress === null ? null : done, total);
  return <div hidden={props.comparing} className="pointer-events-none z-10" data-photo-controls>
    {image === null ? null : <img src={image} alt={`Arcada pintada · ${CLINICAL_VIEWS[current]?.label ?? ""}`} className="pointer-events-none absolute inset-0 z-10 h-full w-full bg-[#0b1630] object-contain" />}
    <div className="pointer-events-auto absolute inset-x-2 top-2 z-20 grid justify-items-end gap-2" onPointerDown={(e): void => { e.stopPropagation(); }}>
      <div className="flex flex-wrap justify-end gap-2">
      <div className="flex gap-1" role="radiogroup" aria-label="Quem paga">
        {payers.map((p): ReactNode => <button key={p} type="button" role="radio" aria-checked={payer === p} className={payer === p ? "pax-well" : "pax-key"} onClick={(): void => { setPayer(p); }}>{p}</button>)}
      </div>
      <button type="button" className="pax-key" title={blocked ? "A pintura usa apenas as superfícies do escaneamento em vista completa" : "Serviço pago · PaxMed Odonto"} disabled={blocked || progress !== null || done === total} onClick={(): void => { void generate(); }}>{progress === null ? (done === total ? "Fotos prontas" : ready ? `Continuar · faltam ${String(total - done)}` : `Pintar ${String(total)} fotos`) : `Pintando ${String(progress)}/${String(total)}…`}</button>
      {ready ? <button type="button" className="pax-key" aria-pressed={photoVisible} disabled={force3d || progress !== null} title={force3d ? "Feche a inspeção de tecidos ou o modo de implante para abrir as fotos salvas" : undefined} onClick={togglePhoto}>{photoVisible ? "Voltar ao 3D" : "Fotos salvas"}</button> : null}
      {ready ? <button type="button" className="pax-key" onClick={(): void => { props.onPhotosOpen(false); props.onPlanVeneers(); }}>Criar lentes</button> : null}
      </div>
      <p className="m-0 flex flex-wrap justify-end gap-1 text-xs">
        <span className="pax-well pax-mini" data-testid="saldo-creditos">{balance === null ? "Créditos · …" : `Créditos · ${String(balance)}`}</span>
        <span className="pax-well pax-mini">Exame completo · {String(CREDITS_PER_EXAM)} créditos</span>
        {projection === "running" ? <span className="pax-well pax-mini">Levando as cores ao 3D…</span> : projection === null ? null : <span className="pax-well pax-mini" data-testid="projecao-3d">3D pintado pelas fotos · {String(projection.tooth + projection.cervical)} triângulos de dente · {String(projection.cervical)} cervicais</span>}
      </p>
      {error === null ? null : <p role="alert" className="m-0 max-w-full rounded-md bg-[#f7f5f0]/95 px-3 py-2 text-center text-xs">{error}</p>}
    </div>
    <div className="pointer-events-auto absolute inset-x-2 bottom-2 z-20 grid gap-1" onPointerDown={(e): void => { e.stopPropagation(); }}>
      {ready && photoVisible && view !== undefined ? <div className="flex items-center justify-center gap-2">
        <span className="pax-well pax-mini">Foto {isHidden ? "oculta" : "salva"} · {view.label}</span>
        <button type="button" className="pax-key pax-mini" onClick={toggleHidden}>{isHidden ? "Restaurar esta foto" : "Ocultar esta foto"}</button>
      </div> : null}
      {ready && photoVisible ? <div className="flex flex-wrap justify-center gap-1" role="radiogroup" aria-label="Vista clínica">
        {CLINICAL_VIEWS.map((v, k): ReactNode => <button key={v.id} type="button" role="radio" aria-checked={current === k} disabled={views?.[k] === null || views?.[k] === undefined} className={`${current === k ? "pax-well" : "pax-key"} pax-mini`} onClick={(): void => { choosePhoto(k); }}>{v.label}</button>)}
      </div> : null}
      <div className="flex flex-wrap justify-center gap-1">
        <div className="flex gap-1" role="radiogroup" aria-label="Gengiva">
          {gumSwatches.map((s): ReactNode => <button key={s.color} type="button" role="radio" aria-checked={gum.label === s.label} disabled={progress !== null} className="pax-swatch" style={{ background: s.color }} onClick={(): void => { props.onGumColor(s.color); }}>{s.label}</button>)}
        </div>
        <div className="flex gap-1" role="radiogroup" aria-label="Cor dos dentes">
          {toothSwatches.map((s): ReactNode => <button key={s.color} type="button" role="radio" aria-checked={tooth.label === s.label} disabled={progress !== null} className="pax-swatch" style={{ background: s.color }} onClick={(): void => { onToothColor(s.color); }}>{s.label}</button>)}
        </div>
      </div>
      {!ready && progress === null ? <p className="text-center text-xs">Esta combinação ainda não foi pintada</p> : null}
    </div>
  </div>;
}
