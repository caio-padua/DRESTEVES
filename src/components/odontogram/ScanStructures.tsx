import type { ReactNode } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { teeth } from "@/lib/odontogram";
import { gumSwatches, toothSwatches } from "@/lib/scan-simulation";
import type { Simulation } from "@/lib/scan-simulation";
import type { ArchAudit, StageReport } from "@/lib/arch-teeth";

/** Three-stage report for one jaw of the patient scan. */
export type JawReport = { label: string; stages: ReadonlyArray<StageReport>; audit: ArchAudit; missing: ReadonlyArray<number> };

type Props = {
  token: string | null;
  selected: number | null;
  layers: boolean;
  surface: string;
  kind: string;
  simulation: Simulation;
  onSelect: (id: number) => void;
  onLayers: (enabled: boolean) => void;
  onSurface: (color: string) => void;
  onPlan: (kind: string) => void;
  onSimulation: (next: Simulation) => void;
  reports: ReadonlyArray<JawReport>;
};

const procedures = [
  { id: "canal", label: "Tratamento de canal" },
  { id: "extracao", label: "Extração dentária" },
  { id: "implante", label: "Implante" },
  { id: "ponte", label: "Ponte" },
  { id: "coroa", label: "Coroa" },
  { id: "lente", label: "Lente" },
];


/**
 * Nested controls distinguish the patient scan from the anatomical reference.
 * @param props - Scan appearance, simulation state and reference selection callbacks.
 * @returns The expandable structure groups.
 */
export function ScanStructures(props: Props): ReactNode {
  const sim = props.simulation;
  const off = !sim.enabled;
  return <div className="grid gap-2">
    <details open>
      <summary className="pax-key w-full justify-start">Reconstrução e cores</summary>
      <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Vista da arcada">
        <button type="button" role="radio" aria-checked={!sim.enabled} className={sim.enabled ? "pax-key" : "pax-well"} onClick={() => { props.onSimulation({ ...sim, enabled: false }); }}>Original</button>
        <button type="button" role="radio" aria-checked={sim.enabled} className={sim.enabled ? "pax-well" : "pax-key"} onClick={() => { props.onSimulation({ ...sim, enabled: true }); }}>Reconstruída</button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={sim.roots && !sim.pulp} disabled={off} className={sim.roots && !sim.pulp ? "pax-well" : "pax-key"} onClick={() => { props.onSimulation({ ...sim, roots: !(sim.roots && !sim.pulp), pulp: false }); }}>Raízes</button>
        <button type="button" aria-pressed={sim.pulp} disabled={off} className={sim.pulp ? "pax-well" : "pax-key"} onClick={() => { props.onSimulation({ ...sim, roots: !sim.pulp, pulp: !sim.pulp }); }}>Raiz e polpa</button>
      </div>
      <p className="pax-label mt-3">Gengiva</p>
      <div className="grid grid-cols-4 gap-1">
        {gumSwatches.map((s) => <button key={s.color} type="button" aria-pressed={sim.gumColor === s.color} disabled={off} className="pax-swatch" style={{ background: s.color }} onClick={() => { props.onSimulation({ ...sim, gumColor: s.color }); }}>{s.label}</button>)}
      </div>
      <p className="pax-label mt-3">Dentes</p>
      <div className="grid grid-cols-4 gap-1">
        {toothSwatches.map((s) => <button key={s.color} type="button" aria-pressed={sim.toothColor === s.color} disabled={off} className="pax-swatch" style={{ background: s.color }} onClick={() => { props.onSimulation({ ...sim, toothColor: s.color }); }}>{s.label}</button>)}
      </div>
      <label htmlFor="sim-linha" className="pax-label mt-3 block">Ajuste do contorno</label>
      <input id="sim-linha" type="range" min={0.15} max={0.85} step={0.01} value={sim.gumLine} disabled={off} onChange={(e) => { props.onSimulation({ ...sim, gumLine: Number(e.target.value) }); }} className="pax-range w-full" />
      {sim.enabled ? <div className="mt-3 grid gap-2" aria-label="Conferência da reconstrução">
        {props.reports.map((r) => <div key={r.label} className="pax-well block p-2">
          <p className="pax-label flex items-center gap-1">{r.audit.approved ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}{r.label} · {r.audit.approved ? "aprovada" : "revisar"} · nota {r.audit.score}</p>
          <dl className="mt-1 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-2 text-xs">
            {r.stages.map((st, i) => <div key={st.name} className="contents"><dt>{i + 1} · {st.name}</dt><dd className="min-w-0 truncate">{st.detail}</dd></div>)}
          </dl>
          {r.audit.issues.length > 0 ? <ul className="pax-hints mt-1">{r.audit.issues.map((i) => <li key={i}>{i}</li>)}</ul> : null}
        </div>)}
      </div> : null}
    </details>
    <details>
      <summary className="pax-key w-full justify-start">Superfície do exame</summary>
      <div className="grid grid-cols-2 gap-2 py-2">
        {[{ color: "#e7ddc8", label: "Marfim" }, { color: "#f1f0e8", label: "Gesso claro" }].map((item) => <button key={item.color} type="button" aria-pressed={props.surface === item.color} className={props.surface === item.color ? "pax-well" : "pax-key"} onClick={() => { props.onSurface(item.color); }}>{item.label}</button>)}
      </div>
      <p className="pax-hint">Cor da superfície inteira · não é a cor original</p>
    </details>
    <details>
      <summary className="pax-key w-full justify-start">Dente e raiz · referência</summary>
      <p className="pax-hint py-2">Escolha o número para abrir o atlas ao lado. Não é um dente extraído do seu exame.</p>
      {[true, false].map((upper) => <div key={String(upper)}>
        <p className="pax-label mt-2">{upper ? "Superior" : "Inferior"}</p>
        <div className="grid grid-cols-8 gap-1">
          {teeth.filter((tooth) => tooth.upper === upper).map((tooth) => <button key={tooth.id} type="button" aria-label={`Referência do dente ${String(tooth.id)}`} aria-pressed={props.selected === tooth.id} onClick={() => { props.onSelect(tooth.id); }} className={`${props.selected === tooth.id ? "pax-well" : "pax-key"} pax-mini`}>{tooth.id}</button>)}
        </div>
      </div>)}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" disabled={props.selected === null} aria-pressed={!props.layers} className={props.layers ? "pax-key" : "pax-well"} onClick={() => { props.onLayers(false); }}>Dente com raiz</button>
        <button type="button" disabled={props.selected === null} aria-pressed={props.layers} className={props.layers ? "pax-well" : "pax-key"} onClick={() => { props.onLayers(true); }}>Polpa e canais</button>
      </div>
    </details>
    <details>
      <summary className="pax-key w-full justify-start">Planejamento por dente</summary>
      <p className="pax-hint py-2">Escolha o dente de referência e a conduta. Registre em “Marcar no dente”.</p>
      <div className="grid grid-cols-2 gap-2">
        {procedures.map((item) => <button key={item.id} type="button" disabled={props.selected === null} aria-pressed={props.kind === item.id} className={props.kind === item.id ? "pax-well" : "pax-key"} onClick={() => { props.onPlan(item.id); }}>{item.label}</button>)}
      </div>
    </details>
    <details>
      <summary className="pax-key w-full justify-start">Gengiva e estruturas internas</summary>
      <ul className="pax-list mt-2">
        <li>Contorno cervical · automático</li>
        <li>Raízes · quantidade e comprimento por FDI</li>
        <li>Osso e nervos · apenas em Arcada básica</li>
      </ul>
    </details>
  </div>;
}
