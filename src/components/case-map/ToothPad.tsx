import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { archRows } from "@/lib/case-map";

export type PadTone = { color: string | null; locked: boolean; label: string; flag?: boolean };
type Props = { name: string; selected: number | null; tone: (fdi: number) => PadTone; onPick: (fdi: number) => void };

/** Simple drawing of the 32 teeth to tap: upper row, lower row, patient's right on the left.
 * @param props Colour and label of each tooth and what a tap does.
 * @returns Tooth pad.
 */
export function ToothPad(props: Props): ReactNode {
  const { name, selected, tone, onPick } = props;
  return (
    <div role="group" aria-label={name} className="grid gap-1.5">
      {archRows.map((row, index) => (
        <div key={index === 0 ? "upper" : "lower"} className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-0.5 sm:gap-1">
          {row.map((fdi) => {
            const t = tone(fdi);
            return (
              <button key={fdi} type="button" aria-pressed={selected === fdi} aria-label={`Dente ${String(fdi)} · ${t.label}`} onClick={() => { onPick(fdi); }}
                className={`relative grid h-11 min-w-0 place-items-center rounded border text-[0.62rem] font-semibold tabular-nums transition-transform ${selected === fdi ? "border-primary ring-2 ring-primary" : "border-foreground/20"} ${fdi === 21 || fdi === 31 ? "ml-1" : ""}`}
                style={t.color === null ? undefined : { backgroundColor: t.color, color: "#0b1629" }}>
                {fdi}
                {t.locked ? <Lock size={9} aria-hidden className="absolute right-0.5 top-0.5" /> : null}
                {t.flag === true ? <span aria-hidden className="absolute left-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-primary" /> : null}
              </button>
            );
          })}
        </div>
      ))}
      <p className="pax-hint flex justify-between"><span>Direita do paciente</span><span>Esquerda do paciente</span></p>
    </div>
  );
}
