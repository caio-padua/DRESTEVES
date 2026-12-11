import { useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, Sparkles } from "lucide-react";
import { teeth } from "@/lib/odontogram";
import { gumSwatches, toothSwatches } from "@/lib/scan-simulation";
import type { Simulation } from "@/lib/scan-simulation";
import { simulateScanGingiva } from "@/lib/scan-simulation.functions";
import { simulationPriceLabel } from "@/lib/smile-pricing";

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
};

const procedures = [
  { id: "canal", label: "Tratamento de canal" },
  { id: "extracao", label: "Extração dentária" },
  { id: "implante", label: "Implante" },
  { id: "ponte", label: "Ponte" },
  { id: "coroa", label: "Coroa" },
  { id: "lente", label: "Lente" },
];

type Method = "auto" | "ai";
type Payer = "paciente" | "clinica";
type ClinicPay = "pix" | "credito";

/**
 * Nested controls distinguish the patient scan from the anatomical reference.
 * @param props - Scan appearance, simulation state and reference selection callbacks.
 * @returns The expandable structure groups.
 */
export function ScanStructures(props: Props): ReactNode {
  const sim = props.simulation;
  const simulate = useServerFn(simulateScanGingiva);
  const [method, setMethod] = useState<Method>("auto");
  const [payer, setPayer] = useState<Payer>("paciente");
  const [clinicPay, setClinicPay] = useState<ClinicPay>("pix");
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const off = method === "ai" || !sim.enabled;
  const colorsOff = method === "auto" && !sim.enabled;

  function chooseMethod(next: Method): void {
    setMethod(next);
    setError(null);
    props.onSimulation({ ...sim, enabled: next === "auto" });
  }

  async function generate(): Promise<void> {
    if (busy || props.token === null) { return; }
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="arch-stage"] canvas');
    if (canvas === null) {
      setError("Abra o escaneamento antes de gerar.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, "image/png"); });
      if (blob === null) { throw new Error("empty canvas"); }
      const form = new FormData();
      form.set("token", props.token);
      form.set("gumColor", sim.gumColor);
      form.set("toothColor", sim.toothColor);
      form.set("photo", new File([blob], "arcada.png", { type: "image/png" }));
      const result = await simulate({ data: form });
      if (result.image === null) { setError(result.error); } else { setImage(result.image); }
    } catch {
      setError("Não foi possível gerar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="grid gap-2">
    <details open>
      <summary className="pax-key w-full justify-start">Delimitação e cores</summary>
      <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de delimitação">
        <button type="button" role="radio" aria-checked={method === "auto"} className={method === "auto" ? "pax-well" : "pax-key"} onClick={() => { chooseMethod("auto"); }}>Automática · sem IA</button>
        <button type="button" role="radio" aria-checked={method === "ai"} title="Serviço pago" className={method === "ai" ? "pax-well" : "pax-key"} onClick={() => { chooseMethod("ai"); }}>Com IA · serviço pago</button>
      </div>
      {method === "auto" ? <div className="mt-2 grid grid-cols-3 gap-2">
        <button type="button" aria-pressed={sim.enabled} className={sim.enabled ? "pax-well" : "pax-key"} onClick={() => { props.onSimulation({ ...sim, enabled: !sim.enabled }); }}>Contorno</button>
        <button type="button" aria-pressed={sim.roots} disabled={off} className={sim.roots ? "pax-well" : "pax-key"} onClick={() => { props.onSimulation({ ...sim, roots: !sim.roots }); }}>Raízes</button>
        <button type="button" aria-pressed={sim.pulp} disabled={off} className={sim.pulp ? "pax-well" : "pax-key"} onClick={() => { props.onSimulation({ ...sim, roots: true, pulp: !sim.pulp }); }}>Raiz e polpa</button>
      </div> : null}
      {method === "auto" ? <>
        <label htmlFor="sim-linha" className="pax-label mt-3 block">Ajuste do contorno</label>
        <input id="sim-linha" type="range" min={0.15} max={0.85} step={0.01} value={sim.gumLine} disabled={off} onChange={(e) => { props.onSimulation({ ...sim, gumLine: Number(e.target.value) }); }} className="pax-range w-full" />
        <ul className="pax-hints mt-1"><li>Curvatura + sulco cervical</li><li>Sem tokens · 3D giratório</li><li>Clique no dente · ele sai</li></ul>
      </> : null}
      <p className="pax-label mt-3">Gengiva</p>
      <div className="grid grid-cols-4 gap-1">
        {gumSwatches.map((s) => <button key={s.color} type="button" aria-pressed={sim.gumColor === s.color} disabled={colorsOff} className="pax-swatch" style={{ background: s.color }} onClick={() => { props.onSimulation({ ...sim, gumColor: s.color }); }}>{s.label}</button>)}
      </div>
      <p className="pax-label mt-3">Dentes</p>
      <div className="grid grid-cols-5 gap-1">
        {toothSwatches.map((s) => <button key={s.color} type="button" aria-pressed={sim.toothColor === s.color} disabled={colorsOff} className="pax-swatch" style={{ background: s.color }} onClick={() => { props.onSimulation({ ...sim, toothColor: s.color }); }}>{s.label}</button>)}
      </div>
      {method === "ai" ? <div className="mt-3 grid gap-2">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pagamento da imagem">
          <button type="button" role="radio" aria-checked={payer === "paciente"} title="Serviço pago" className={payer === "paciente" ? "pax-well" : "pax-key"} onClick={() => { setPayer("paciente"); }}>Paciente · PIX</button>
          <button type="button" role="radio" aria-checked={payer === "clinica"} title="Serviço pago" className={payer === "clinica" ? "pax-well" : "pax-key"} onClick={() => { setPayer("clinica"); }}>Clínica</button>
        </div>
        {payer === "clinica" ? <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pagamento pela clínica">
          <button type="button" role="radio" aria-checked={clinicPay === "pix"} className={clinicPay === "pix" ? "pax-well" : "pax-key"} onClick={() => { setClinicPay("pix"); }}>PIX</button>
          <button type="button" role="radio" aria-checked={clinicPay === "credito"} className={clinicPay === "credito" ? "pax-well" : "pax-key"} onClick={() => { setClinicPay("credito"); }}>Crédito da mensalidade</button>
        </div> : null}
        <button type="button" title="Serviço pago" disabled={props.token === null} aria-disabled={busy} onClick={() => { void generate(); }} className="pax-key pax-primary w-full">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}{busy ? "Gerando…" : `Pintar com IA · ${simulationPriceLabel}`}
        </button>
        <ul className="pax-hints">
          <li>Recebedor · PaxMed Odonto</li>
          <li>{payer === "paciente" || clinicPay === "pix" ? "PIX na hora" : "Desconta do crédito mensal"}</li>
          <li>Imagem estática · salva em Fotos e exames</li>
          <li>Cobrança real aguarda PaxMed</li>
        </ul>
        {error === null ? null : <p role="alert" className="pax-hint">{error}</p>}
        {image === null ? null : <div className="grid gap-2">
          <img src={image} alt="Arcada com gengiva e dentes pintados pela opção com IA" className="w-full rounded-md" />
          <a href={image} download="arcada-pintada.webp" className="pax-key"><Download size={14} />Baixar imagem</a>
        </div>}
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
      <p className="pax-hint mt-2">Alterar dentes no escaneamento exige delimitação revisada. Estas opções registram condutas, não simulam a cirurgia.</p>
    </details>
    <details>
      <summary className="pax-key w-full justify-start">Gengiva e estruturas internas</summary>
      <ul className="pax-list mt-2">
        <li>Contorno cervical · automático ou com IA</li>
        <li>Raízes · quantidade e comprimento por FDI</li>
        <li>Osso e nervos · apenas em Arcada básica</li>
      </ul>
    </details>
  </div>;
}
