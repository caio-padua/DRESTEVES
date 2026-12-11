import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { simulateScanGingiva } from "@/lib/scan-simulation.functions";
import { loadArchViews, saveArchViews } from "@/lib/arch-view-store";

/** Light-pink gum used for every realistic paint (one tone only). */
export const PAINT_GUM = "#f3b8c4";
/** Yaw angles, in degrees, of the saved AI views. */
export const ARCH_VIEW_YAWS = [0, 45, 90, 135, 180, 225, 270, 315];

function captureCanvas(): Promise<Blob | null> {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="arch-stage"] canvas');
  if (canvas === null) { return Promise.resolve(null); }
  return new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, "image/png"); });
}

async function captureViews(onYaw: (yaw: number) => void, i: number, acc: Array<Blob>): Promise<Array<Blob>> {
  const angle = ARCH_VIEW_YAWS[i];
  if (angle === undefined) { return acc; }
  onYaw(angle);
  await new Promise((resolve) => { window.setTimeout(resolve, 1100); });
  const blob = await captureCanvas();
  if (blob === null) { throw new Error("Não foi possível capturar a arcada."); }
  return captureViews(onYaw, i + 1, [...acc, blob]);
}

type Props = { token: string; jaw: string; toothColor: string; yaw: number; onYaw: (yaw: number) => void };

/**
 * Nearest saved view index for a yaw.
 * @param yaw - Current yaw in degrees.
 * @returns Index into ARCH_VIEW_YAWS.
 */
export function nearestArchView(yaw: number): number {
  const a = ((yaw % 360) + 360) % 360;
  return Math.round(a / 45) % 8;
}

/**
 * One AI button: renders the arch in 8 views, saves them in the browser and shows the nearest while turning.
 * @param props - Exam token, jaw, tooth colour, current yaw and its setter.
 * @returns Overlay with its controls.
 */
export function ArchPaint(props: Props): ReactNode {
  const { token, jaw, toothColor, yaw, onYaw } = props;
  const simulate = useServerFn(simulateScanGingiva);
  const storeKey = `${token.slice(0, 16)}|${jaw}|${toothColor}`;
  const [views, setViews] = useState<Array<string> | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const [payer, setPayer] = useState<"Paciente" | "Clínica">("Paciente");
  useEffect(() => {
    let live = true;
    setViews(null);
    void loadArchViews(storeKey).then((saved) => { if (live) { setViews(saved); } return saved; });
    return () => { live = false; };
  }, [storeKey]);
  async function generate(): Promise<void> {
    if (progress !== null) { return; }
    setError(null);
    setShow3d(true);
    setProgress(0);
    try {
      const blobs = await captureViews(onYaw, 0, []);
      setProgress(1);
      let done = 0;
      const out = await Promise.all(blobs.map(async (blob, i) => {
        const form = new FormData();
        form.set("token", token);
        form.set("gumColor", PAINT_GUM);
        form.set("toothColor", toothColor);
        form.set("photo", new File([blob], `arcada-${String(ARCH_VIEW_YAWS[i] ?? 0)}.png`, { type: "image/png" }));
        const result = await simulate({ data: form });
        done += 1;
        setProgress(done);
        if (result.image === null) { throw new Error(result.error); }
        return result.image;
      }));
      await saveArchViews(storeKey, out);
      setViews(out);
      onYaw(0);
      setShow3d(false);
    } catch (error_: unknown) {
      setError(error_ instanceof Error && error_.message !== "" ? error_.message : "Não foi possível gerar agora.");
    } finally {
      setProgress(null);
    }
  }
  const image = views === null || show3d || progress !== null ? null : views[nearestArchView(yaw)] ?? null;
  return <div className="pointer-events-none z-10">
    {image === null ? null : <img src={image} alt="Arcada renderizada" className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain" />}
    <div className="pointer-events-auto absolute right-2 top-2 z-20 flex flex-wrap justify-end gap-2" onPointerDown={(e) => { e.stopPropagation(); }}>
      <div className="flex gap-1" role="radiogroup" aria-label="Quem paga">
        {(["Paciente", "Clínica"] as const).map((p) => <button key={p} type="button" role="radio" aria-checked={payer === p} className={payer === p ? "pax-well" : "pax-key"} onClick={() => { setPayer(p); }}>{p}</button>)}
      </div>
      <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" disabled={progress !== null} onClick={() => { void generate(); }}>{progress === null ? (views === null ? "Gerar com recursos adicionais" : "Gerar de novo") : progress === 0 ? "Preparando 8 vistas…" : `Gerando ${String(progress)}/8…`}</button>
      {views === null ? null : <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver renderizada" : "Ver 3D"}</button>}
    </div>
    {error === null ? null : <p role="alert" className="absolute inset-x-2 bottom-2 z-20 text-center text-xs">{error}</p>}
  </div>;
}
