import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { simulateScanGingiva } from "@/lib/scan-simulation.functions";
import type { SimulationResult } from "@/lib/smile-simulation.functions";
import { loadArchViews, saveArchViews } from "@/lib/arch-view-store";
import { hexToRgb, recolorArch } from "@/lib/arch-recolor";
import { gumSwatches, toothSwatches } from "@/lib/scan-simulation";

/** Base tones the AI paints once; every colour choice afterwards is applied in the browser. */
export const PAINT_GUM = "#f3b8c4";
const PAINT_TOOTH = "#f7f4ec";
/** Yaw angles, in degrees, of the saved AI views. */
export const ARCH_VIEW_YAWS = [0, 45, 90, 135, 180, 225, 270, 315];

type Views = Array<string | null>;
type Props = { token: string; jaw: string; yaw: number; onYaw: (yaw: number) => void };
type Simulate = (input: { data: FormData }) => Promise<SimulationResult>;

/**
 * Nearest saved view index for a yaw.
 * @param yaw - Current yaw in degrees.
 * @returns Index into ARCH_VIEW_YAWS.
 */
export function nearestArchView(yaw: number): number {
  const a = ((yaw % 360) + 360) % 360;
  return Math.round(a / 45) % 8;
}

function nearestPainted(views: Views | null, view: number): string | null {
  if (views === null) { return null; }
  const order = [0, 1, -1, 2, -2, 3, -3, 4].map((d) => (view + d + 8) % 8);
  for (const k of order) { const v = views[k]; if (v !== null && v !== undefined) { return v; } }
  return null;
}

function captureCanvas(): Promise<Blob | null> {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="arch-stage"] canvas');
  if (canvas === null) { return Promise.resolve(null); }
  return new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, "image/png"); });
}

async function paintView(simulate: Simulate, token: string, angle: number, onYaw: (yaw: number) => void): Promise<string> {
  onYaw(angle);
  await new Promise((resolve) => { window.setTimeout(resolve, 1100); });
  const blob = await captureCanvas();
  if (blob === null) { throw new Error("Não foi possível capturar a arcada."); }
  const form = new FormData();
  form.set("token", token);
  form.set("gumColor", PAINT_GUM);
  form.set("toothColor", PAINT_TOOTH);
  form.set("photo", new File([blob], `arcada-${String(angle)}.png`, { type: "image/png" }));
  const result = await simulate({ data: form });
  if (result.image === null) { throw new Error(result.error); }
  return result.image;
}

async function recolor(src: string, gum: string, tooth: string): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (ctx === null) { return src; }
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  recolorArch(pixels.data, hexToRgb(gum), hexToRgb(tooth));
  ctx.putImageData(pixels, 0, 0);
  return canvas.toDataURL("image/webp", 0.92);
}

/**
 * One AI button: paints the arch around in 8 views, saves them, and lets gum and tooth colours change instantly.
 * @param props - Exam token, jaw, current yaw and its setter.
 * @returns Overlay with its controls.
 */
export function ArchPaint(props: Props): ReactNode {
  const { token, jaw, yaw, onYaw } = props;
  const simulate = useServerFn(simulateScanGingiva);
  const storeKey = `${token.slice(0, 16)}|${jaw}`;
  const [views, setViews] = useState<Views | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const [payer, setPayer] = useState<"Paciente" | "Clínica">("Paciente");
  const [gum, setGum] = useState(gumSwatches[0]?.color ?? PAINT_GUM);
  const [tooth, setTooth] = useState(toothSwatches[0]?.color ?? PAINT_TOOTH);
  const [shown, setShown] = useState<string | null>(null);
  const cache = useRef(new Map<string, string>());
  useEffect(() => {
    let live = true;
    setViews(null);
    void loadArchViews(storeKey).then((saved) => { if (live) { setViews(saved); } return saved; });
    return () => { live = false; };
  }, [storeKey]);
  const view = nearestArchView(yaw);
  const raw = progress === null ? nearestPainted(views, view) : null;
  useEffect(() => {
    let live = true;
    const key = `${String(view)}|${String(raw?.length ?? 0)}|${gum}|${tooth}`;
    const hit = raw === null ? null : cache.current.get(key);
    if (raw === null || hit !== undefined) { setShown(hit ?? null); }
    if (raw !== null && hit === undefined) { void recolor(raw, gum, tooth).then((url) => { cache.current.set(key, url); if (live) { setShown(url); } return url; }); }
    return () => { live = false; };
  }, [raw, view, gum, tooth]);
  async function step(order: ReadonlyArray<number>, i: number, acc: Views): Promise<Views> {
    const index = order[i];
    if (index === undefined) { return acc; }
    setProgress(i + 1);
    const image = await paintView(simulate, token, ARCH_VIEW_YAWS[index] ?? 0, onYaw);
    const next = acc.map((v, k) => (k === index ? image : v));
    setViews(next);
    await saveArchViews(storeKey, next);
    return step(order, i + 1, next);
  }
  async function generate(): Promise<void> {
    if (progress !== null) { return; }
    setError(null);
    setShow3d(false);
    cache.current.clear();
    const first = nearestArchView(yaw);
    const order = ARCH_VIEW_YAWS.map((_, k) => (first + k) % 8);
    try {
      await step(order, 0, ARCH_VIEW_YAWS.map(() => null));
      onYaw(ARCH_VIEW_YAWS[first] ?? 0);
    } catch (error_: unknown) {
      setError(error_ instanceof Error && error_.message !== "" ? error_.message : "Não foi possível pintar agora.");
    } finally {
      setProgress(null);
    }
  }
  const ready = views !== null && views.some((v) => v !== null);
  const image = show3d ? null : shown;
  return <div className="pointer-events-none z-10">
    {image === null ? null : <img src={image} alt="Arcada pintada" className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain" />}
    <div className="pointer-events-auto absolute right-2 top-2 z-20 flex flex-wrap justify-end gap-2" onPointerDown={(e) => { e.stopPropagation(); }}>
      <div className="flex gap-1" role="radiogroup" aria-label="Quem paga">
        {(["Paciente", "Clínica"] as const).map((p) => <button key={p} type="button" role="radio" aria-checked={payer === p} className={payer === p ? "pax-well" : "pax-key"} onClick={() => { setPayer(p); }}>{p}</button>)}
      </div>
      <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" disabled={progress !== null} onClick={() => { void generate(); }}>{progress === null ? (ready ? "Pintar de novo" : "Pintar arcada") : `Pintando ${String(progress)}/8…`}</button>
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver pintada" : "Ver 3D"}</button> : null}
    </div>
    {ready ? <div className="pointer-events-auto absolute inset-x-2 bottom-2 z-20 grid gap-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center" onPointerDown={(e) => { e.stopPropagation(); }}>
      <div className="flex gap-1" role="radiogroup" aria-label="Gengiva">
        {gumSwatches.map((s) => <button key={s.color} type="button" role="radio" aria-checked={gum === s.color} className="pax-swatch" style={{ background: s.color }} onClick={() => { setGum(s.color); }}>{s.label}</button>)}
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Cor dos dentes">
        {toothSwatches.map((s) => <button key={s.color} type="button" role="radio" aria-checked={tooth === s.color} className="pax-swatch" style={{ background: s.color }} onClick={() => { setTooth(s.color); }}>{s.label}</button>)}
      </div>
    </div> : null}
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-14 z-20 text-center text-xs">{error}</p>}
  </div>;
}
