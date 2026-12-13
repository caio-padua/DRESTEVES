import { useCountedProgress } from "./processing-activity";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { loadPaintedViews, simulateScanGingiva } from "@/lib/scan-simulation.functions";
import type { SimulationResult } from "@/lib/smile-simulation.functions";
import { loadArchViews, saveArchViews } from "@/lib/arch-view-store";
import { gumSwatches, toothSwatches } from "@/lib/scan-simulation";
import { CLINICAL_VIEWS, paintKey } from "@/lib/clinical-views";
import type { ClinicalView } from "@/lib/clinical-views";
import { fitBox, PAINT_SIZE } from "@/lib/paint-frame";
import type { ScanMaskCapture } from "@/lib/scan-capture";

type Payer = "Paciente" | "Clínica";
const payers: ReadonlyArray<Payer> = ["Paciente", "Clínica"];
type Views = Array<string | null>;
type Swatch = { color: string; label: string };
type Pose = { yaw: number; pitch: number; jaw: string };
type Props = { comparing: boolean; implantMode: boolean; gumColor: string; onGumColor: (color: string) => void; token: string; pose: Pose; missing: ReadonlyArray<number>; toothColor: string; onToothColor: (color: string) => void; onPose: (pose: Pose) => void; captureMask: ScanMaskCapture; onPlanVeneers: () => void };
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

async function capturePair(mask: string | null): Promise<{ photo: Blob; segmentation: Blob } | null> {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="arch-stage"] canvas');
  if (canvas === null || mask === null) { return null; }
  const photo = await frameBlob(canvas);
  const segmentation = await frameBlob(await loadImage(mask));
  return photo === null || segmentation === null ? null : { photo, segmentation };
}

type Job = { simulate: Simulate; token: string; view: ClinicalView; gum: Swatch; tooth: Swatch; missing: string; onPose: (pose: Pose) => void; captureMask: ScanMaskCapture };

async function paintView(job: Job): Promise<string> {
  job.onPose({ yaw: job.view.yaw, pitch: job.view.pitch, jaw: job.view.jaw });
  await new Promise((resolve): void => { window.setTimeout(resolve, 1400); });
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
  form.set("photo", new File([pair.photo], `arcada-${job.view.id}.png`, { type: "image/png" }));
  form.set("segmentation", new File([pair.segmentation], `segmentacao-${job.view.id}.png`, { type: "image/png" }));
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
  const { token, pose, missing, onPose, onToothColor } = props;
  const simulate = useServerFn(simulateScanGingiva);
  const loadSaved = useServerFn(loadPaintedViews);
  const gum = gumSwatches.find((swatch): boolean => swatch.color === props.gumColor) ?? { color: props.gumColor, label: "Rosa da arcada" };
  const tooth = toothSwatches.find((s): boolean => s.color === props.toothColor) ?? toothSwatches[0] ?? TOOTH_FALLBACK;
  const [views, setViews] = useState<Views | null>(null);
  const [current, setCurrent] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const [payer, setPayer] = useState<Payer>("Paciente");
  const missingText = missing.toSorted((a, b): number => a - b).join(",");
  const storeKey = `${paintKey(token.slice(0, 16), gum.label, tooth.label, missing)}|v2`;
  useEffect((): () => void => {
    let live = true;
    setViews(null);
    async function load(): Promise<void> {
      const local = await loadArchViews(storeKey);
      if (local !== null && local.every((v): boolean => v !== null)) { if (live) { setViews(local); } return; }
      const remote = await loadSaved({ data: { token, gumName: gum.label, toothName: tooth.label, missing: missingText, viewIds: CLINICAL_VIEWS.map((v): string => v.id) } }).catch((): null => null);
      const merged = CLINICAL_VIEWS.map((_, k): string | null => local?.[k] ?? remote?.[k] ?? null);
      if (!live) { return; }
      setViews(merged.some((v): boolean => v !== null) ? merged : null);
      if (merged.some((v): boolean => v !== null)) { await saveArchViews(storeKey, merged); }
    }
    void load();
    return (): void => { live = false; };
  }, [storeKey]);
  async function step(i: number, acc: Views): Promise<Views> {
    const view = CLINICAL_VIEWS[i];
    if (view === undefined) { return acc; }
    if (acc[i] !== null && acc[i] !== undefined) { return step(i + 1, acc); }
    setProgress(i + 1);
    setCurrent(i);
    const image = await paintView({ simulate, token, view, gum, tooth, missing: missingText, onPose, captureMask: props.captureMask });
    const next = acc.map((v, k): string | null => (k === i ? image : v));
    setViews(next);
    await saveArchViews(storeKey, next);
    return step(i + 1, next);
  }
  async function generate(): Promise<void> {
    if (progress !== null) { return; }
    const before = pose;
    setError(null);
    setShow3d(false);
    const start = views ?? CLINICAL_VIEWS.map((): null => null);
    try {
      await step(0, start);
      setCurrent(0);
    } catch {
      setError("Uma foto não foi pintada. Toque em Continuar para terminar as que faltam.");
      const saved = await loadArchViews(storeKey);
      setViews(saved);
      const last = saved === null ? 0 : Math.max(0, saved.findIndex((v): boolean => v !== null));
      setCurrent(last);
    } finally {
      setProgress(null);
      onPose(before);
    }
  }
  const done = views === null ? 0 : views.filter((v): boolean => v !== null).length;
  const ready = done > 0;
  const viewing3d = props.implantMode || show3d;
  const photoVisible = paintedPhotoVisible(props.implantMode, show3d, progress);
  const image = photoVisible ? views?.[current] ?? null : null;
  const total = CLINICAL_VIEWS.length;
  useCountedProgress("paint", progress === null ? null : done, total);
  return <div hidden={props.comparing} className="pointer-events-none z-10">
    {image === null ? null : <img src={image} alt={`Arcada pintada · ${CLINICAL_VIEWS[current]?.label ?? ""}`} className="pointer-events-none absolute inset-0 z-10 h-full w-full bg-[#0b1630] object-contain" />}
    <div className="pointer-events-auto absolute inset-x-2 top-2 z-20 grid justify-items-end gap-2" onPointerDown={(e): void => { e.stopPropagation(); }}>
      <div className="flex flex-wrap justify-end gap-2">
      <div className="flex gap-1" role="radiogroup" aria-label="Quem paga">
        {payers.map((p): ReactNode => <button key={p} type="button" role="radio" aria-checked={payer === p} className={payer === p ? "pax-well" : "pax-key"} onClick={(): void => { setPayer(p); }}>{p}</button>)}
      </div>
      <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" disabled={progress !== null || done === total} onClick={(): void => { void generate(); }}>{progress === null ? (done === total ? "Fotos prontas" : ready ? `Continuar · faltam ${String(total - done)}` : `Pintar ${String(total)} fotos`) : `Pintando ${String(progress)}/${String(total)}…`}</button>
      {ready ? <button type="button" className="pax-key" aria-pressed={viewing3d} disabled={props.implantMode} title={props.implantMode ? "Desligue Colocar implante para ver as fotos" : undefined} onClick={(): void => { setShow3d(!show3d); }}>{viewing3d ? "Ver fotos" : "Ver 3D"}</button> : null}
      {ready ? <button type="button" className="pax-key" onClick={(): void => { setShow3d(true); props.onPlanVeneers(); }}>Criar lentes</button> : null}
      </div>
      {error === null ? null : <p role="alert" className="m-0 max-w-full rounded-md bg-[#f7f5f0]/95 px-3 py-2 text-center text-xs">{error}</p>}
    </div>
    <div className="pointer-events-auto absolute inset-x-2 bottom-2 z-20 grid gap-1" onPointerDown={(e): void => { e.stopPropagation(); }}>
      {ready && photoVisible ? <div className="flex flex-wrap justify-center gap-1" role="radiogroup" aria-label="Vista clínica">
        {CLINICAL_VIEWS.map((v, k): ReactNode => <button key={v.id} type="button" role="radio" aria-checked={current === k} disabled={views?.[k] === null || views?.[k] === undefined} className={`${current === k ? "pax-well" : "pax-key"} pax-mini`} onClick={(): void => { setCurrent(k); }}>{v.label}</button>)}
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
