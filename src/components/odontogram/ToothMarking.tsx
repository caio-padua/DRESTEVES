import { lazy, Suspense, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, Eraser, RotateCcw } from "lucide-react";
import { useExamAccess } from "@/lib/exam-access";
import { GINGIVA, MARK_JAWS, UNMARKED, clearLabel, exportMarking, jawLabels, labelColor, labelCounts } from "@/lib/scan-marking";
import type { MarkJaw, MarkStore } from "@/lib/scan-marking";

import type ScannedArchView from "./ScannedArch";

const ScannedArch = lazy((): Promise<{ default: typeof ScannedArchView }> => import("./ScannedArch"));
const radii: ReadonlyArray<number> = [0.6, 1.2, 2.5];
const css = (label: number): string => { const c = labelColor(label); return c === null ? "transparent" : `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)})`; };
const name = (label: number): string => label === GINGIVA ? "Gengiva" : label === UNMARKED ? "Borracha" : label > 100 ? "Cervical " + String(label - 100) : String(label);

/**
 * Clinician tool that delimits gingiva and each FDI tooth on the patient's own scan.
 * @returns The manual marking screen.
 */
export function ToothMarking(): ReactNode {
  const access = useExamAccess();
  const store = useRef<MarkStore>({ upper: null, lower: null });
  const [jaw, setJaw] = useState<MarkJaw>("upper");
  const [label, setLabel] = useState<number>(11);
  const [radius, setRadius] = useState(1.2);
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(60);
  const [version, setVersion] = useState(0);
  const [, setTick] = useState(0);
  const [ready, setReady] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const counts = labelCounts(store.current[jaw]);
  const marked = jawLabels(jaw).filter((l): boolean => l !== GINGIVA && (counts.get(l) ?? 0) > 0).length;

  function down(event: PointerEvent<HTMLDivElement>): void { if (event.button === 2) { drag.current = { x: event.clientX, y: event.clientY }; } }
  function move(event: PointerEvent<HTMLDivElement>): void {
    const last = drag.current;
    if (last === null) { return; }
    setYaw((v): number => v + (event.clientX - last.x) * 0.5);
    setPitch((v): number => Math.max(-90, Math.min(90, v + (event.clientY - last.y) * 0.5)));
    drag.current = { x: event.clientX, y: event.clientY };
  }
  function clearCurrent(): void {
    const labels = store.current[jaw];
    if (labels !== null && label !== UNMARKED) { clearLabel(labels, label); setVersion((v): number => v + 1); }
  }
  function download(): void {
    const blob = new Blob([JSON.stringify(exportMarking(store.current))], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "marcacao-arcada.json"; a.click();
    URL.revokeObjectURL(url);
  }

  const tool = (l: number): ReactNode => <button key={l} type="button" aria-pressed={label === l} onClick={(): void => { setLabel(l); }} className={`${label === l ? "pax-well" : "pax-key"} pax-mini relative`} title={l > GINGIVA ? `Dente ${l}` : name(l)}>
    {l > GINGIVA ? <span aria-hidden="true" className="absolute inset-x-1 bottom-0.5 h-0.5" style={{ background: (counts.get(l) ?? 0) > 0 ? css(l) : "transparent" }} /> : null}{name(l)}
  </button>;
  const labels = jawLabels(jaw).slice(1);

  return <main className="pax-console min-h-screen px-3 py-4 sm:px-6">
    <header className="mx-auto flex max-w-[1500px] items-center gap-3">
      <Link to="/clinica/odontograma" className="pax-key" aria-label="Voltar ao odontograma"><ArrowLeft size={15} /></Link>
      <h1 className="pax-title text-2xl sm:text-3xl">Marcação dos dentes</h1>
    </header>
    <div className="mx-auto mt-4 grid max-w-[1500px] gap-4 lg:grid-cols-[minmax(0,1.6fr)_24rem]">
      <section className="pax-panel" aria-labelledby="mark-scan">
        <div className="pax-head"><h2 id="mark-scan" className="pax-plate">1 · Escaneamento</h2></div>
        <div className="mb-3 grid grid-cols-2 gap-2" role="group" aria-label="Arcada a marcar">
          {MARK_JAWS.map((j): ReactNode => <button key={j} type="button" aria-pressed={jaw === j} onClick={(): void => { setJaw(j); setLabel(j === "upper" ? 11 : 41); setPitch(j === "upper" ? 60 : -60); setYaw(0); }} className={jaw === j ? "pax-well" : "pax-key"}>{j === "upper" ? "Superior" : "Inferior"}</button>)}
        </div>
        <div data-testid="mark-stage" className="pax-stage h-[440px] touch-none lg:h-[620px]" onContextMenu={(e): void => { e.preventDefault(); }} onPointerDown={down} onPointerMove={move} onPointerUp={(): void => { drag.current = null; }} onPointerCancel={(): void => { drag.current = null; }}>
          {access.ready && access.token === null ? <Link to="/clinica/exames" className="pax-key">Abrir central de exames</Link> : null}
          {access.token === null ? null : <ClientOnly fallback={<span className="pax-hint">Preparando 3D…</span>}><Suspense fallback={<span className="pax-hint">Preparando 3D…</span>}>
            <ScannedArch token={access.token} yaw={yaw} pitch={pitch} open={false} resetKey={0} reducedMotion={true} jaw={jaw} surface="#e7ddc8" onReady={setReady} marking={{ store: store.current, label, radius, version, onPaint: (): void => { setTick((t): number => t + 1); } }} />
          </Suspense></ClientOnly>}
        </div>
        <ul className="pax-hint mt-2 grid gap-1 sm:grid-cols-3">
          <li>Botão esquerdo · pintar</li><li>Botão direito · girar</li><li>Roda · aproximar</li>
        </ul>
        <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Vistas">
          <button type="button" className="pax-key" onClick={(): void => { setYaw(0); setPitch(jaw === "upper" ? 60 : -60); }}>Oclusal</button>
          <button type="button" className="pax-key" onClick={(): void => { setYaw(0); setPitch(0); }}>Frontal</button>
          <button type="button" className="pax-key" onClick={(): void => { setYaw(90); setPitch(0); }}><RotateCcw size={14} />Lateral</button>
        </div>
      </section>

      <section className="pax-panel" aria-labelledby="mark-tools">
        <div className="pax-head"><h2 id="mark-tools" className="pax-plate">2 · Região</h2><span className="pax-well pax-num" aria-live="polite">{name(label)}</span></div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={label === GINGIVA} onClick={(): void => { setLabel(GINGIVA); }} className={label === GINGIVA ? "pax-well" : "pax-key"}><span aria-hidden="true" className="pax-led" style={{ background: css(GINGIVA) }} />Gengiva</button>
          <button type="button" aria-pressed={label === UNMARKED} onClick={(): void => { setLabel(UNMARKED); }} className={label === UNMARKED ? "pax-well" : "pax-key"}><Eraser size={14} />Borracha</button>
        </div>
        <p className="pax-hint mt-3">{jaw === "upper" ? "Direito · 18 a 11" : "Direito · 48 a 41"}</p>
        <div className="mt-1 grid grid-cols-8 gap-1" role="group" aria-label="Dentes do lado direito">{labels.slice(0, 8).map((l): ReactNode => tool(l))}</div>
        <p className="pax-hint mt-2">{jaw === "upper" ? "Esquerdo · 21 a 28" : "Esquerdo · 31 a 38"}</p>
        <div className="mt-1 grid grid-cols-8 gap-1" role="group" aria-label="Dentes do lado esquerdo">{labels.slice(8).map((l): ReactNode => tool(l))}</div>

        {label > GINGIVA ? <button type="button" className="pax-key mt-3" aria-pressed={label > 100} onClick={(): void => { setLabel(label > 100 ? label - 100 : label + 100); }}>Cervical exposta · {label % 100}</button> : null}
        <p className="pax-hint mt-4">Pincel</p>
        <div className="mt-1 grid grid-cols-3 gap-2" role="group" aria-label="Tamanho do pincel">
          {radii.map((r, i): ReactNode => <button key={r} type="button" aria-pressed={radius === r} onClick={(): void => { setRadius(r); }} className={radius === r ? "pax-well" : "pax-key"}>{["Fino", "Médio", "Largo"][i]}</button>)}
        </div>

        <dl className="pax-grid mt-4">
          <dt>Dentes marcados</dt><dd className="pax-well pax-num">{marked} / 16</dd>
          <dt>Gengiva</dt><dd className="pax-well pax-num">{(counts.get(GINGIVA) ?? 0) > 0 ? "Sim" : "Não"}</dd>
          <dt>Escaneamento</dt><dd className="pax-well pax-num">{ready ? "Pronto" : "—"}</dd>
        </dl>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="pax-key" disabled={label === UNMARKED} onClick={clearCurrent}>Limpar {name(label)}</button>
          <button type="button" className="pax-key" onClick={download}><Download size={14} />Baixar marcação</button>
        </div>
        <ul className="pax-hint mt-4 grid gap-1">
          <li>· Marcação do dentista · arquivo original intacto</li>
          <li>· Fica nesta aba até a integração PaxMed</li>
          <li>· Volte ao odontograma para aplicar a marcação deste STL na sessão</li>
        </ul>
      </section>
    </div>
  </main>;
}
