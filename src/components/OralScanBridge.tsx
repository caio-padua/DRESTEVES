import { ClientOnly, Link } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeft, FileUp, Radio, Scan, Trash2 } from "lucide-react";
import { accessLabels, defaultAccess, featureAccess } from "@/lib/device-access";
import { coverage, originLabels, originOf, parsePacket, resolveReading, sensors, simulatedPacket } from "@/lib/oral-scan-capture";
import type { CapturePacket, Coverage, Origin, Reading } from "@/lib/oral-scan-capture";
import { storeCapture, useCapture } from "@/lib/oral-scan-store";

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const MAX_BYTES = 5_000_000;
const quantities: Readonly<Record<Reading["quantity"], string>> = { contour: "Contorno", roughness: "Textura", reflectance: "Refletância", thickness: "Espessura", depth: "Profundidade" };
type DotStyle = { background: string; opacity: number; outline: string };

function dotStyle(color: string, origin: Origin): DotStyle {
  return { background: origin === "unmeasured" ? "transparent" : color, opacity: origin === "estimated" ? 0.55 : 1, outline: `1px solid ${origin === "unmeasured" ? "currentColor" : color}` };
}

function ToothCell({ tooth, cover, selected, pick }: { tooth: number; cover: Coverage; selected: boolean; pick: (tooth: number) => void }): ReactNode {
  const summary = sensors.map((s): string => `${s.label} ${originLabels[originOf(cover, tooth, s.id)].toLowerCase()}`).join(", ");
  return (
    <button type="button" aria-pressed={selected} aria-label={`Dente ${String(tooth)} · ${summary}`} className={`${selected ? "pax-well" : "pax-key"} grid min-w-0 justify-items-center gap-1 px-1 py-2`} onClick={() => { pick(tooth); }}>
      <span className="text-xs font-semibold">{tooth}</span>
      <span className="grid grid-cols-2 gap-1" aria-hidden>
        {sensors.map((s) => <span key={s.id} className="size-2 rounded-full" style={dotStyle(s.color, originOf(cover, tooth, s.id))} />)}
      </span>
    </button>
  );
}

function Detail({ tooth, packet, cover }: { tooth: number; packet: CapturePacket; cover: Coverage }): ReactNode {
  const list = cover.readings.get(tooth) ?? [];
  return (
    <section className="pax-panel min-w-0" aria-live="polite">
      <h2 className="pax-plate">Dente {tooth}</h2>
      <ul className="mt-3 grid gap-2">
        {sensors.map((s) => {
          const mine = list.filter((r) => r.sensor === s.id);
          return (
            <li key={s.id} className="pax-well pax-stack min-w-0 gap-1 p-2 text-sm">
              <p className="flex items-center gap-2 font-semibold"><span className="size-2 rounded-full" style={dotStyle(s.color, "measured")} aria-hidden />{s.label}<span className="pax-hint">{s.detail}</span></p>
              {mine.length === 0 ? <p className="pax-hint">Não medida · nenhuma leitura chegou</p> : mine.map((r) => {
                const resolved = resolveReading(r, packet);
                return <p key={r.id}>{quantities[r.quantity]}{r.face === null ? "" : ` ${r.face}`} · {r.value === null ? "sem valor" : `${String(r.value)} ${r.unit}`.trimEnd()}{r.uncertainty === null ? "" : ` ± ${String(r.uncertainty)}`} · <strong>{originLabels[resolved.origin]}</strong>{resolved.reason === null ? "" : ` · ${resolved.reason}`}</p>;
              })}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AccessTable(): ReactNode {
  return (
    <section className="pax-panel min-w-0">
      <h2 className="pax-plate">Celular e computador</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[30rem] text-left text-sm">
          <thead><tr className="pax-label"><th className="py-1 pr-3">Função</th><th className="py-1 pr-3">Celular</th><th className="py-1 pr-3">Computador</th><th className="py-1">Plano</th></tr></thead>
          <tbody>
            {defaultAccess.features.map((f) => (
              <tr key={f.id} className="border-t border-current/15">
                <td className="py-1.5 pr-3">{f.label}</td>
                <td className="py-1.5 pr-3">{accessLabels[featureAccess(defaultAccess, f.id, "phone") ?? "system"]}</td>
                <td className="py-1.5 pr-3">{accessLabels[featureAccess(defaultAccess, f.id, "computer") ?? "system"]}</td>
                <td className="py-1.5">{f.plan}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="pax-list mt-3"><li>Pelo sistema · o arquivo é gerado no computador da clínica</li><li>Geração direta no celular · ainda não oferecida</li></ul>
    </section>
  );
}

function Bridge(): ReactNode {
  const packet = useCapture();
  const [errors, setErrors] = useState<Array<string>>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const load = (file: File | undefined): void => {
    if (file === undefined) { return; }
    if (file.size > MAX_BYTES) { setErrors(["O arquivo passa de 5 MB."]); return; }
    void file.text().then((text): boolean => {
      const parsed = parsePacket(text);
      setErrors(parsed.errors);
      if (parsed.packet !== null) { storeCapture(parsed.packet); setSelected(null); }
      return true;
    });
  };
  const cover = packet === null ? null : coverage(packet);
  return (
    <div className="grid gap-4">
      <section className="pax-panel min-w-0">
        <h2 className="pax-plate">Leitura do aparelho</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="pax-key pax-primary cursor-pointer"><FileUp size={14} aria-hidden />Abrir arquivo de captura
            <input type="file" accept=".json,application/json" aria-label="Abrir arquivo de captura do Oral Scan" className="sr-only" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <button type="button" className="pax-key" onClick={() => { storeCapture(simulatedPacket()); setErrors([]); setSelected(11); }}><Radio size={14} aria-hidden />Usar leitura simulada</button>
          {packet === null ? null : <button type="button" className="pax-key" onClick={() => { storeCapture(null); setSelected(null); }}><Trash2 size={14} aria-hidden />Limpar</button>}
          {packet === null ? null : <Link to="/clinica/odontograma" className="pax-key"><Scan size={14} aria-hidden />Ver na arcada 3D</Link>}
        </div>
        {errors.length === 0 ? null : <div role="alert" className="mt-3 text-sm"><p className="font-semibold">Arquivo recusado</p><ul className="pax-list">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul></div>}
        {packet === null ? <ul className="pax-list mt-3"><li>Formato · JSON no contrato pax-oralscan/1</li><li>A leitura fica só nesta aba do navegador</li><li>Nada é enviado a servidor</li></ul> : (
          <dl className="pax-grid">
            <dt>Aparelho</dt><dd>{packet.device.model}</dd>
            <dt>Captura</dt><dd>{packet.capturedAt}</dd>
            <dt>Calibração</dt><dd>{packet.calibration === null ? "Não informada" : `${packet.calibration.id} · ${packet.calibration.date}`}</dd>
            <dt>Posição</dt><dd>{packet.frame === "arch" ? "Já no mapa da arcada" : "No eixo do aparelho · falta alinhar à arcada"}</dd>
          </dl>
        )}
        {packet?.simulated === true ? <p role="note" className="pax-well mt-3 p-2 text-sm font-semibold">[SANDBOX / DADOS SIMULADOS DE PROTÓTIPO] · nenhum valor veio de aparelho ou de paciente</p> : null}
      </section>

      {packet === null || cover === null ? null : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="pax-panel min-w-0">
            <h2 className="pax-plate">Mapa por dente</h2>
            <p className="mt-3 text-sm" data-testid="capture-totals">{cover.totals.measured} medidas · {cover.totals.estimated} estimadas · {cover.totals.unmeasured} não medidas{cover.unplaced.length === 0 ? "" : ` · ${String(cover.unplaced.length)} sem dente`}</p>
            <div className="mt-3 grid gap-2">
              {[UPPER, LOWER].map((row, i) => <div key={i} className="grid grid-cols-8 gap-1 sm:grid-cols-16">{row.map((t) => <ToothCell key={t} tooth={t} cover={cover} selected={selected === t} pick={setSelected} />)}</div>)}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {sensors.map((s) => <li key={s.id} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={dotStyle(s.color, "measured")} aria-hidden />{s.label}</li>)}
              <li>Cheio · medida</li><li>Fraco · estimada</li><li>Vazio · não medida</li>
            </ul>
          </section>
          {selected === null ? <section className="pax-panel min-w-0"><h2 className="pax-plate">Dente</h2><p className="mt-3 text-sm">Toque em um dente do mapa.</p></section> : <Detail tooth={selected} packet={packet} cover={cover} />}
        </div>
      )}
      <AccessTable />
    </div>
  );
}

/** Bridge between the Oral Scan device and the arch: opens a capture file, shows each reading by tooth and sensor,
 * and keeps measured, estimated and not measured apart.
 * @returns The capture bridge page.
 */
export function OralScanBridge(): ReactNode {
  return (
    <main className="pax-console min-h-screen px-3 py-5 sm:px-6">
      <header className="mx-auto mb-5 flex max-w-[1500px] items-center gap-3">
        <Link to="/clinica/exames" className="pax-key" aria-label="Voltar à central de exames"><ArrowLeft size={15} /></Link>
        <h1 className="pax-title min-w-0 text-2xl sm:text-3xl"><Radio className="mr-2 inline" aria-hidden />Oral Scan · ponte de captura</h1>
      </header>
      <div className="mx-auto max-w-[1500px]"><ClientOnly fallback={<p role="status">Preparando a ponte…</p>}><Bridge /></ClientOnly></div>
    </main>
  );
}
