import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode, WheelEvent } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, RotateCcw } from "lucide-react";
import { budgetPhases, findingKinds, normalizeAngle, priorities, priorityOf, regionAt, teeth, toothPriority } from "@/lib/odontogram";
import type { Face, Finding, Priority } from "@/lib/odontogram";

const ArchScene = lazy(() => import("./ArchScene"));
const ToothViewer = lazy(() => import("./ToothViewer"));

export const priorityColor: Record<Priority, string> = { 1: "#e5484d", 2: "#f08c2b", 3: "#e7c43a", 4: "#3b82f6", 5: "#a855f7", 6: "#22a06b" };
const faces: ReadonlyArray<Face> = ["vestibular", "mesial", "distal", "palatina", "lingual", "incisal", "oclusal", "apical"];
const steps: ReadonlyArray<5 | 15> = [5, 15];
const loading = <span className="pax-hint">Preparando 3D…</span>;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const update = (): void => { setReduced(q.matches); };
    q.addEventListener("change", update);
    return () => { q.removeEventListener("change", update); };
  }, []);
  return reduced;
}

export function Odontogram(): ReactNode {
  const reducedMotion = usePrefersReducedMotion();
  const [open, setOpen] = useState(false);
  const [xray, setXray] = useState(false);
  const [layers, setLayers] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [filter, setFilter] = useState<Priority | null>(null);
  const [findings, setFindings] = useState<Array<Finding>>([]);
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [step, setStep] = useState<5 | 15>(15);
  const [kind, setKind] = useState<string>("carie");
  const [note, setNote] = useState("");
  const [faceChoice, setFaceChoice] = useState<Face | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const drag = useRef<{ x: number; y: number; button: number } | null>(null);

  const tooth = teeth.find((t) => t.id === selected) ?? null;
  const region = tooth === null ? null : regionAt(tooth, yaw, pitch);
  const face = faceChoice ?? region?.face ?? "vestibular";
  const toothFindings = findings.map((f, index) => ({ f, index })).filter(({ f }) => f.tooth === selected);

  function select(id: number | null): void {
    setSelected(id);
    setYaw(0);
    setPitch(0);
    setFaceChoice(null);
    setConfirming(null);
    if (id !== null) { setOpen(true); }
  }

  function wheel(event: WheelEvent<HTMLDivElement>): void {
    event.preventDefault();
    setYaw((y) => y + (event.deltaY > 0 ? step : -step));
    setFaceChoice(null);
  }

  function down(event: PointerEvent<HTMLDivElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, button: event.button };
  }

  function move(event: PointerEvent<HTMLDivElement>): void {
    const d = drag.current;
    if (d === null) { return; }
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    const vertical = d.button === 2 || (event.pointerType !== "mouse" && Math.abs(dy) > Math.abs(dx));
    if (vertical && Math.abs(dy) >= 22) {
      setPitch((p) => Math.max(-90, Math.min(90, p + (dy < 0 ? step : -step))));
      drag.current = { ...d, y: event.clientY, x: event.clientX };
      setFaceChoice(null);
    } else if (!vertical && Math.abs(dx) >= 22) {
      setYaw((y) => y + (dx > 0 ? -step : step));
      drag.current = { ...d, x: event.clientX, y: event.clientY };
      setFaceChoice(null);
    }
  }

  function mark(): void {
    if (selected === null) { return; }
    setFindings((all) => [...all, { tooth: selected, face, kind, note: note.trim() }]);
    setNote("");
  }

  function remove(index: number): void {
    if (confirming !== index) {
      setConfirming(index);
      return;
    }
    setFindings((all) => all.filter((_, i) => i !== index));
    setConfirming(null);
  }

  const tint = (id: number): string | null => {
    const p = toothPriority(findings, id);
    return p === null ? null : priorityColor[p];
  };
  const dimmed = (id: number): boolean => filter !== null && !findings.some((f) => f.tooth === id && priorityOf(f.kind) === filter);
  const faceOptions = faces.filter((f) => tooth === null || ((tooth.upper ? f !== "lingual" : f !== "palatina") && (tooth.position <= 3 ? f !== "oclusal" : f !== "incisal")));
  const phases = budgetPhases(findings);
  const shown = filter === null ? phases : phases.filter((p) => p.level === filter);

  return (
    <main className="pax-console min-h-screen px-3 py-4 sm:px-6">
      <header className="mx-auto flex max-w-[1500px] items-center gap-3">
        <Link to="/clinica/avaliacao" className="pax-key" aria-label="Voltar à avaliação clínica"><ArrowLeft size={15} /></Link>
        <h1 className="pax-title text-2xl sm:text-3xl">Odontograma 3D</h1>
        <span className="ml-auto hidden sm:block"><span className="pax-well text-xs">Ilustração anatômica · não substitui exame</span></span>
      </header>

      <nav aria-label="Filtro por prioridade" className="mx-auto mt-4 grid max-w-[1500px] grid-cols-2 gap-2 sm:grid-cols-7">
        <button type="button" aria-pressed={filter === null} onClick={() => { setFilter(null); }} className={filter === null ? "pax-well pax-chip" : "pax-key pax-chip"}>Todos</button>
        {priorities.map((p) => (
          <button key={p.level} type="button" aria-pressed={filter === p.level} onClick={() => { setFilter(filter === p.level ? null : p.level); }} className={filter === p.level ? "pax-well pax-chip" : "pax-key pax-chip"} style={{ borderLeftColor: priorityColor[p.level] }}>
            <span className="pax-led" style={{ background: priorityColor[p.level] }} aria-hidden="true" />{p.level} · {p.label}
          </button>
        ))}
      </nav>

      <div className="mx-auto mt-4 grid max-w-[1500px] gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_23rem]">
        <section className="pax-panel" aria-labelledby="col-arcadas">
          <div className="pax-head">
            <h2 id="col-arcadas" className="pax-plate">1 · Arcadas</h2>
            <button type="button" aria-pressed={open} onClick={() => { setOpen(!open); }} className={`${open ? "pax-well" : "pax-key"} pax-fixed`}>{open ? "Boca aberta" : "Boca fechada"}</button>
            <button type="button" aria-pressed={xray} onClick={() => { setXray(!xray); }} className={`${xray ? "pax-well" : "pax-key"} pax-fixed`}>{xray ? <Eye size={14} /> : <EyeOff size={14} />}Raízes</button>
          </div>
          <div className="pax-stage h-[420px] lg:h-[560px]">
            <ClientOnly fallback={loading}><Suspense fallback={loading}>
              <ArchScene open={open} xray={xray} selected={selected} tint={tint} dimmed={dimmed} onToggleMouth={() => { setOpen(!open); }} onSelect={select} reducedMotion={reducedMotion} />
            </Suspense></ClientOnly>
          </div>
          <ul className="pax-hints">
            <li>Clique na gengiva · abre e fecha</li>
            <li>Clique no dente · ele sai do osso</li>
            <li>Arraste · gira a boca</li>
          </ul>
        </section>

        <section className="pax-panel" aria-labelledby="col-dente">
          <div className="pax-head">
            <h2 id="col-dente" className="pax-plate">2 · Dente</h2>
            <span className="pax-well pax-num">{tooth === null ? "—" : tooth.id}</span>
            <div className="ml-auto flex gap-1" role="group" aria-label="Passo do giro">
              {steps.map((s) => <button key={s} type="button" aria-pressed={step === s} onClick={() => { setStep(s); }} className={step === s ? "pax-well pax-mini" : "pax-key pax-mini"}>{s}°</button>)}
            </div>
          </div>
          <div className="pax-stage h-[360px] touch-none lg:h-[460px]" onWheel={wheel} onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onContextMenu={(e) => { e.preventDefault(); }} role="img" aria-label={tooth === null ? "Nenhum dente selecionado" : `${tooth.name}, mostrando ${region?.label ?? ""}`}>
            {tooth === null ? <span className="pax-hint">Escolha um dente na arcada</span> : (
              <ClientOnly fallback={loading}><Suspense fallback={loading}><ToothViewer tooth={tooth} yaw={yaw} pitch={pitch} layers={layers} reducedMotion={reducedMotion} /></Suspense></ClientOnly>
            )}
          </div>
          <dl className="pax-grid">
            <dt>Giro</dt><dd className="pax-well pax-num">{normalizeAngle(yaw)}°</dd>
            <dt>Inclinação</dt><dd className="pax-well pax-num">{pitch}°</dd>
            <dt>Voltada</dt><dd className="pax-well">{region?.label ?? "—"}</dd>
          </dl>
          <ul className="pax-hints">
            <li>Rodinha · gira na horizontal</li>
            <li>Botão direito + arrastar · inclina</li>
            <li>Celular · arraste com o dedo</li>
          </ul>
          <button type="button" className="pax-key pax-fixed mt-2" onClick={() => { setYaw(0); setPitch(0); }} disabled={tooth === null}><RotateCcw size={14} />Frente</button>
          <button type="button" aria-pressed={layers} className={`${layers ? "pax-well" : "pax-key"} pax-fixed mt-2 ml-2`} onClick={() => { setLayers(!layers); }} disabled={tooth === null}>{layers ? <Eye size={14} /> : <EyeOff size={14} />}Polpa e canais</button>
        </section>

        <section className="pax-panel" aria-labelledby="col-ficha">
          <h2 id="col-ficha" className="pax-plate">3 · Ficha do dente</h2>
          <p className="pax-name mt-3">{tooth?.name ?? "Nenhum dente"}</p>
          <h3 className="pax-label mt-3">Anatomia em vista</h3>
          <ul className="pax-list">{(region?.details ?? ["—"]).map((d) => <li key={d}>{d}</li>)}</ul>

          <h3 className="pax-label mt-4">Face</h3>
          <div className="grid grid-cols-4 gap-1">
            {faceOptions.map((f) => (
              <button key={f} type="button" disabled={tooth === null} aria-pressed={face === f} onClick={() => { setFaceChoice(f); }} className={face === f ? "pax-well pax-mini" : "pax-key pax-mini"}>{f}</button>
            ))}
          </div>

          <h3 className="pax-label mt-4">Achado</h3>
          <div className="grid grid-cols-2 gap-1">
            {findingKinds.map((k) => (
              <button key={k.id} type="button" disabled={tooth === null} aria-pressed={kind === k.id} onClick={() => { setKind(k.id); }} className={`${kind === k.id ? "pax-well" : "pax-key"} pax-mini justify-start`} style={{ borderLeftColor: priorityColor[k.priority] }}>
                <span className="pax-led" style={{ background: priorityColor[k.priority] }} aria-hidden="true" />{k.label}
              </button>
            ))}
          </div>
          <label htmlFor="odonto-nota" className="pax-label mt-4 block">Anotação</label>
          <textarea id="odonto-nota" value={note} disabled={tooth === null} onChange={(e) => { setNote(e.target.value); }} rows={2} className="pax-field mt-1 w-full" />
          <button type="button" disabled={tooth === null} onClick={mark} className="pax-key pax-primary mt-2 w-full">Marcar no dente</button>

          <h3 className="pax-label mt-4">Marcações</h3>
          <ul className="space-y-1">
            {toothFindings.length === 0 ? <li className="pax-hint">Nenhuma</li> : toothFindings.map(({ f, index }) => {
              const p = priorityOf(f.kind) ?? 6;
              return (
                <li key={index} className="pax-row" style={{ borderLeftColor: priorityColor[p] }}>
                  <span className="min-w-0 truncate">{f.face} · {findingKinds.find((k) => k.id === f.kind)?.label}{f.note === "" ? "" : ` · ${f.note}`}</span>
                  <button type="button" className="pax-key pax-mini" onClick={() => { remove(index); }}>Remover</button>
                  <button type="button" className={`pax-key pax-mini pax-danger ${confirming === index ? "" : "invisible"}`} onClick={() => { remove(index); }}>Confirmar</button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="pax-panel mx-auto mt-4 max-w-[1500px]" aria-labelledby="orcamento">
        <h2 id="orcamento" className="pax-plate">Orçamento por prioridade</h2>
        {shown.length === 0 ? <p className="pax-hint mt-3">Marque achados nos dentes para montar as fases</p> : (
          <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((phase) => (
              <li key={phase.level} className="pax-well pax-phase" style={{ borderLeft: `4px solid ${priorityColor[phase.level]}` }}>
                <p className="pax-label">Fase {phase.level} · {phase.label}</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {phase.items.map((f, i) => <li key={`${f.tooth}-${f.kind}-${String(i)}`}>Dente <span className="pax-num">{f.tooth}</span> · {f.face} · {findingKinds.find((k) => k.id === f.kind)?.label}</li>)}
                </ul>
              </li>
            ))}
          </ol>
        )}
        <ul className="pax-hints mt-3">
          <li>Marcações ficam só nesta tela</li>
          <li>Salvar no prontuário · aguardando PaxMed</li>
          <li>Anatomia: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan</li>
        </ul>
      </section>
    </main>
  );
}
