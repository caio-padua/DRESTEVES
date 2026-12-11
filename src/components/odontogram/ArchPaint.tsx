import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { simulateScanGingiva } from "@/lib/scan-simulation.functions";

/** Light-pink gum used for every realistic paint (one tone only). */
export const PAINT_GUM = "#f3b8c4";

type Props = { token: string; toothColor: string; pose: string };

/**
 * Turns the arch shown above into a realistic painted render, in the same place, for the current pose.
 * @param props - Exam token, tooth colour and current pose key.
 * @returns Overlay with its button.
 */
export function ArchPaint(props: Props): ReactNode {
  const { token, toothColor, pose } = props;
  const simulate = useServerFn(simulateScanGingiva);
  const [shots, setShots] = useState<Map<string, string>>(new Map());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const [payer, setPayer] = useState<"Paciente" | "Clínica">("Paciente");
  const key = `${pose}|${toothColor}`;
  const image = shots.get(key) ?? null;
  const tried = useRef<Set<string>>(new Set());
  useEffect(() => {
    const pending = !shots.has(key) && !tried.current.has(key);
    const timer = window.setTimeout(() => { if (pending) { tried.current.add(key); void paint(); } }, 900);
    return () => { window.clearTimeout(timer); };
  });
  async function paint(): Promise<void> {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="arch-stage"] canvas');
    if (canvas === null || busy) { return; }
    setBusy(true);
    setError(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, "image/png"); });
      if (blob === null) { throw new Error("empty canvas"); }
      const form = new FormData();
      form.set("token", token);
      form.set("gumColor", PAINT_GUM);
      form.set("toothColor", toothColor);
      form.set("photo", new File([blob], "arcada.png", { type: "image/png" }));
      const result = await simulate({ data: form });
      if (result.image === null) { setError(result.error); } else { const url = result.image; setShots((prev) => new Map(prev).set(key, url)); setShow3d(false); }
    } catch {
      setError("Não foi possível pintar agora.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="pointer-events-none z-10">
    {image !== null && !show3d ? <img src={image} alt="Arcada pintada realista" className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain" /> : null}
    <div className="pointer-events-auto absolute right-2 top-2 z-20 flex flex-wrap justify-end gap-2" onPointerDown={(e) => { e.stopPropagation(); }}>
      <div className="flex gap-1" role="radiogroup" aria-label="Quem paga">
        {(["Paciente", "Clínica"] as const).map((p) => <button key={p} type="button" role="radio" aria-checked={payer === p} className={payer === p ? "pax-well" : "pax-key"} onClick={() => { setPayer(p); }}>{p}</button>)}
      </div>
      <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" disabled={busy} onClick={() => { void paint(); }}>{busy ? "Pintando com recursos adicionais…" : image === null ? "Recriar · R$ 4,53" : "Recriar de novo · R$ 4,53"}</button>
      {image === null ? null : <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver pintada" : "Ver 3D"}</button>}
    </div>
    {error === null ? null : <p role="alert" className="absolute inset-x-2 bottom-2 z-20 text-center text-xs">{error}</p>}
  </div>;
}
