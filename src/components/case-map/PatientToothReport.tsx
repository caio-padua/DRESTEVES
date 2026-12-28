import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { parsePatientReport, patientStates } from "@/lib/case-map";
import type { PatientReport, PatientState } from "@/lib/case-map";
import { savePatientReport } from "@/lib/case-map-store";
import { planColors, stateLabels } from "./legend";
import { ToothPad } from "./ToothPad";

const colors: Record<PatientState, string> = { lente: planColors.lens, coroa: planColors.crown, implante: planColors.implant, ausente: planColors.rest };
const names: Record<PatientState, string> = { ...stateLabels, ausente: "Falta o dente" };

/** Question for the patient: which teeth already have a lens, a crown, an implant or are missing. The answer reaches the case map as "informado pelo paciente, confirmar".
 * @returns Question with a simple drawing of the teeth and the named form field `existingDentalWork`.
 */
export function PatientToothReport(): ReactNode {
  const [brush, setBrush] = useState<PatientState>("lente");
  const [marks, setMarks] = useState<Readonly<Record<number, PatientState>>>({});
  const report: PatientReport = Object.entries(marks).map(([fdi, estado]) => ({ fdi: Number(fdi), estado }));
  const value = JSON.stringify(report);
  useEffect(() => { savePatientReport(parsePatientReport(value) ?? []); }, [value]);
  return (
    <fieldset className="grid gap-3 sm:col-span-2">
      <legend className="text-sm text-muted-foreground">Você já tem lente, coroa, implante ou dente faltando? <span className="text-xs">(opcional)</span></legend>
      <div className="flex flex-wrap gap-2" role="group" aria-label="O que marcar">
        {patientStates.map((s) => <button key={s} type="button" aria-pressed={brush === s} onClick={() => { setBrush(s); }} className={`flex h-9 items-center gap-2 rounded-md border px-3 text-sm ${brush === s ? "border-primary text-primary" : "border-border"}`}><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: colors[s] }} />{names[s]}</button>)}
      </div>
      <ToothPad name="Seus dentes" selected={null} onPick={(fdi) => { setMarks((current) => (current[fdi] === brush ? Object.fromEntries(Object.entries(current).filter(([key]) => Number(key) !== fdi)) : { ...current, [fdi]: brush })); }}
        tone={(fdi) => { const mark = marks[fdi]; return { color: mark === undefined ? null : colors[mark], locked: false, label: mark === undefined ? "sem marcação" : names[mark] }; }} />
      <ul className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2"><li>• Escolha o tipo e toque nos dentes</li><li>• Toque de novo para desmarcar</li><li>• Não precisa ser exato: o dentista confirma na consulta</li><li>• {report.length} dente(s) marcado(s)</li></ul>
      <input type="hidden" name="existingDentalWork" value={value} />
    </fieldset>
  );
}
