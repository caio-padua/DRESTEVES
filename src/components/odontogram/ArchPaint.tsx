import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { simulateScanGingiva } from "@/lib/scan-simulation.functions";
import type { SimulationResult } from "@/lib/smile-simulation.functions";
import { loadArchViews, saveArchViews } from "@/lib/arch-view-store";
import { gumSwatches, toothSwatches } from "@/lib/scan-simulation";
import { CLINICAL_VIEWS, paintKey } from "@/lib/clinical-views";
import type { ClinicalView } from "@/lib/clinical-views";

type Views = Array<string | null>;
type Swatch = { color: string; label: string };
type Pose = { yaw: number; pitch: number; jaw: string };
type Props = { token: string; pose: Pose; missing: ReadonlyArray<number>; onPose: (pose: Pose) => void };
type Simulate = (input: { data: FormData }) => Promise<SimulationResult>;

const FALLBACK: Swatch = { color: "#e0a3a3", label: "Rosa" };

function captureCanvas(): Promise<Blob | null> {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="arch-stage"] canvas');
  if (canvas === null) { return Promise.resolve(null); }
  return new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, "image/png"); });
}

type Job = { simulate: Simulate; token: string; view: ClinicalView; gum: Swatch; tooth: Swatch; missing: string; onPose: (pose: Pose) => void };

async function paintView(job: Job): Promise<string> {
  job.onPose({ yaw: job.view.yaw, pitch: job.view.pitch, jaw: job.view.jaw });
  await new Promise((resolve) => { window.setTimeout(resolve, 1400); });
  const blob = await captureCanvas();
  if (blob === null) { throw new Error("Não foi possível capturar a arcada."); }
  const form = new FormData();
  form.set("token", job.token);
  form.set("gumColor", job.gum.color);
  form.set("toothColor", job.tooth.color);
  form.set("gumName", job.gum.label);
  form.set("toothName", job.tooth.label);
  form.set("view", job.view.prompt);
  form.set("missing", job.missing);
  form.set("photo", new File([blob], `arcada-${job.view.id}.png`, { type: "image/png" }));
  const result = await job.simulate({ data: form });
  if (result.image === null) { throw new Error(result.error); }
  return result.image;
}

/**
 * AI clinical photo set: paints the 7 fixed views in the chosen gum and tooth colours and keeps each set in this browser.
 * @param props - Exam token, current pose, missing teeth and the pose setter.
 * @returns Overlay with its controls.
 */
export function ArchPaint(props: Props): ReactNode {
  const { token, pose, missing, onPose } = props;
  const simulate = useServerFn(simulateScanGingiva);
  const [gum, setGum] = useState<Swatch>(gumSwatches[2] ?? FALLBACK);
  const [tooth, setTooth] = useState<Swatch>(toothSwatches[0] ?? FALLBACK);
  const [views, setViews] = useState<Views | null>(null);
  const [current, setCurrent] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const [payer, setPayer] = useState<"Paciente" | "Clínica">("Paciente");
  const missingText = missing.toSorted((a, b) => a - b).join(",");
  const storeKey = paintKey(token.slice(0, 16), gum.label, tooth.label, missing);
  useEffect(() => {
    let live = true;
    setViews(null);
    void loadArchViews(storeKey).then((saved) => { if (live) { setViews(saved); } return saved; });
    return () => { live = false; };
  }, [storeKey]);
  async function step(i: number, acc: Views): Promise<Views> {
    const view = CLINICAL_VIEWS[i];
    if (view === undefined) { return acc; }
    setProgress(i + 1);
    setCurrent(i);
    const image = await paintView({ simulate, token, view, gum, tooth, missing: missingText, onPose });
    const next = acc.map((v, k) => (k === i ? image : v));
    setViews(next);
    await saveArchViews(storeKey, next);
    return step(i + 1, next);
  }
  async function generate(): Promise<void> {
    if (progress !== null) { return; }
    const before = pose;
    setError(null);
    setShow3d(false);
    try {
      await step(0, CLINICAL_VIEWS.map(() => null));
      setCurrent(0);
    } catch (error_: unknown) {
      setError(error_ instanceof Error && error_.message !== "" ? error_.message : "Não foi possível pintar agora.");
    } finally {
      setProgress(null);
      onPose(before);
    }
  }
  const ready = views !== null && views.some((v) => v !== null);
  const image = show3d || progress !== null ? null : views?.[current] ?? null;
  const total = CLINICAL_VIEWS.length;
  return <div className="pointer-events-none z-10">
    {image === null ? null : <img src={image} alt={`Arcada pintada · ${CLINICAL_VIEWS[current]?.label ?? ""}`} className="pointer-events-none absolute inset-0 z-10 h-full w-full bg-[#0b1630] object-contain" />}
    <div className="pointer-events-auto absolute right-2 top-2 z-20 flex flex-wrap justify-end gap-2" onPointerDown={(e) => { e.stopPropagation(); }}>
      <div className="flex gap-1" role="radiogroup" aria-label="Quem paga">
        {(["Paciente", "Clínica"] as const).map((p) => <button key={p} type="button" role="radio" aria-checked={payer === p} className={payer === p ? "pax-well" : "pax-key"} onClick={() => { setPayer(p); }}>{p}</button>)}
      </div>
      <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" disabled={progress !== null} onClick={() => { void generate(); }}>{progress === null ? (ready ? "Pintar de novo" : `Pintar ${String(total)} fotos`) : `Pintando ${String(progress)}/${String(total)}…`}</button>
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver fotos" : "Ver 3D"}</button> : null}
    </div>
    <div className="pointer-events-auto absolute inset-x-2 bottom-2 z-20 grid gap-1" onPointerDown={(e) => { e.stopPropagation(); }}>
      {ready && !show3d ? <div className="flex flex-wrap justify-center gap-1" role="radiogroup" aria-label="Vista clínica">
        {CLINICAL_VIEWS.map((v, k) => <button key={v.id} type="button" role="radio" aria-checked={current === k} disabled={views?.[k] === null || views?.[k] === undefined} className={`${current === k ? "pax-well" : "pax-key"} pax-mini`} onClick={() => { setCurrent(k); }}>{v.label}</button>)}
      </div> : null}
      <div className="flex flex-wrap justify-center gap-1">
        <div className="flex gap-1" role="radiogroup" aria-label="Gengiva">
          {gumSwatches.map((s) => <button key={s.color} type="button" role="radio" aria-checked={gum.label === s.label} disabled={progress !== null} className="pax-swatch" style={{ background: s.color }} onClick={() => { setGum(s); }}>{s.label}</button>)}
        </div>
        <div className="flex gap-1" role="radiogroup" aria-label="Cor dos dentes">
          {toothSwatches.map((s) => <button key={s.color} type="button" role="radio" aria-checked={tooth.label === s.label} disabled={progress !== null} className="pax-swatch" style={{ background: s.color }} onClick={() => { setTooth(s); }}>{s.label}</button>)}
        </div>
      </div>
      {!ready && progress === null ? <p className="text-center text-xs">Esta combinação ainda não foi pintada</p> : null}
    </div>
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-14 z-20 text-center text-xs">{error}</p>}
  </div>;
}
