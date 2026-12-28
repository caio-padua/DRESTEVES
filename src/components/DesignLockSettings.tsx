import type { ReactNode } from "react";
import { lockItems, lockModes } from "@/lib/case-map";
import type { LockDefaults, PieceKind } from "@/lib/case-map";
import { lockHints, lockItemLabels, lockLabels } from "@/components/case-map/legend";

const pieces: ReadonlyArray<[PieceKind, string]> = [["lens", "Lente"], ["crown", "Coroa"], ["bridge", "Ponte"]];
const field = "h-10 w-full rounded-md border border-border bg-background px-3 text-sm";

/** Dentist's starting design lock per piece type; each new piece of a case map starts with it.
 * @param props Current defaults and the change handler of the settings draft.
 * @returns Settings section.
 */
export function DesignLockSettings(props: { locks: LockDefaults; onChange: (next: LockDefaults) => void }): ReactNode {
  const { locks, onChange } = props;
  return (
    <section aria-labelledby="cfg-locks" className="bevel-panel rounded-lg bg-card/70 p-5 sm:p-6 lg:col-span-3">
      <h2 id="cfg-locks" className="font-display text-2xl">Trava do design · padrão por peça</h2>
      <ul className="mt-1 grid gap-1 text-xs text-muted-foreground sm:grid-cols-3">{lockModes.map((m) => <li key={m}>{lockLabels[m]}: {lockHints[m]}</li>)}</ul>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {pieces.map(([kind, name]) => {
          const d = locks[kind];
          const set = (patch: Partial<typeof d>): void => { onChange({ ...locks, [kind]: { ...d, ...patch } }); };
          return (
            <fieldset key={kind} className="grid content-start gap-2"><legend className="text-sm font-semibold">{name}</legend>
              <label className="grid gap-1 text-xs">Trava<select aria-label={`Trava padrão · ${name}`} className={field} value={d.trava} onChange={(e) => { const mode = lockModes.find((m) => m === e.target.value); if (mode !== undefined) { set({ trava: mode }); } }}>{lockModes.map((m) => <option key={m} value={m}>{lockLabels[m]}</option>)}</select></label>
              <label className="grid gap-1 text-xs">Tolerância (mm) · trava parcial<input aria-label={`Tolerância padrão · ${name}`} type="number" min={0.01} max={2} step={0.01} className={`${field} text-right`} value={d.limites.toleranciaMm} onChange={(e) => { set({ limites: { ...d.limites, toleranciaMm: Math.min(2, Math.max(0.01, Number(e.target.value) || 0.01)) } }); }} /></label>
              <div className="grid grid-cols-2 gap-1 text-xs">{lockItems.map((item) => <label key={item} className="flex items-center gap-1.5"><input type="checkbox" checked={d.limites.trancados.includes(item)} onChange={() => { set({ limites: { ...d.limites, trancados: d.limites.trancados.includes(item) ? d.limites.trancados.filter((x) => x !== item) : [...d.limites.trancados, item] } }); }} />{lockItemLabels[item]}</label>)}</div>
            </fieldset>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Valores iniciais de exemplo · ajuste ao padrão do dentista</p>
    </section>
  );
}
