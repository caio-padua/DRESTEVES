import type { ReactNode } from "react";
import { teeth } from "@/lib/odontogram";
import { gumSwatches, toothSwatches } from "@/lib/scan-simulation";
import type { Simulation } from "@/lib/scan-simulation";

type Props = {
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
      <summary className="pax-key w-full justify-start">Simulação de cores</summary>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={sim.enabled} className={sim.enabled ? "pax-well" : "pax-key"} onClick={() => { props.onSimulation({ ...sim, enabled: !sim.enabled }); }}>Pintar gengiva e dentes</button>
        <button type="button" aria-pressed={sim.roots} disabled={off} className={sim.roots ? "pax-well" : "pax-key"} onClick={() => { props.onSimulation({ ...sim, roots: !sim.roots }); }}>Raízes ilustrativas</button>
      </div>
      <label htmlFor="sim-linha" className="pax-label mt-3 block">Linha da gengiva</label>
      <input id="sim-linha" type="range" min={0.15} max={0.85} step={0.01} value={sim.gumLine} disabled={off} onChange={(e) => { props.onSimulation({ ...sim, gumLine: Number(e.target.value) }); }} className="pax-range w-full" />
      <p className="pax-label mt-3">Gengiva</p>
      <div className="grid grid-cols-4 gap-1">
        {gumSwatches.map((s) => <button key={s.color} type="button" aria-pressed={sim.gumColor === s.color} disabled={off} className="pax-swatch" style={{ background: s.color }} onClick={() => { props.onSimulation({ ...sim, gumColor: s.color }); }}>{s.label}</button>)}
      </div>
      <p className="pax-label mt-3">Dentes</p>
      <div className="grid grid-cols-4 gap-1">
        {toothSwatches.map((s) => <button key={s.color} type="button" aria-pressed={sim.toothColor === s.color} disabled={off} className="pax-swatch" style={{ background: s.color }} onClick={() => { props.onSimulation({ ...sim, toothColor: s.color }); }}>{s.label}</button>)}
      </div>
      <p className="pax-hint mt-2">Cor aplicada sobre o seu escaneamento · ilustração para apresentar ao paciente</p>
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
      <p className="pax-hint mt-2">Alterar dentes no escaneamento exige delimitação revisada. Estas opções registram condutas, não simulam a cirurgia.</p>
    </details>
    <details>
      <summary className="pax-key w-full justify-start">Gengiva e estruturas internas</summary>
      <ul className="pax-list mt-2">
        <li>Gengiva e dentes coloridos · simulação acima</li>
        <li>Raízes ilustrativas · forma típica, não a raiz real</li>
        <li>Osso e nervos · apenas em Arcada básica</li>
      </ul>
    </details>
  </div>;
}
