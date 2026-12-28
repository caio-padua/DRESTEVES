import { useState } from "react";
import type { ReactNode } from "react";
import type { CatalogPrices, Complexity, Filter, ImplantChoice, LensChoice, PriceLine } from "@/lib/treatment-catalog";
import { complexities, crownMaterials, designContours, designModes, designWraps, implantDiameters, implantLengths, extraLabel, implantMatrix, lensMaterials, lensMatrix, lensShades, lensThicknesses } from "@/lib/treatment-catalog";
import { implantMaterials, implantTypes } from "@/lib/implants";

function Breakdown({ lines }: { lines: ReadonlyArray<PriceLine> }): ReactNode {
  return <span className="text-[11px] text-muted-foreground">{lines.map((l, i): string => `${l.label}: ${i === 0 ? brl(l.cents) : extraLabel(l.cents)}`).join(" · ")}</span>;
}
import { brl } from "@/lib/treatment-quote";

type Table = Exclude<keyof CatalogPrices, "connector" | "lensRemoval">;
const field = "h-9 w-full rounded-md border border-border bg-background px-2 text-right text-sm";
const sel = "h-9 rounded-md border border-border bg-background px-2 text-sm";
const panel = "bevel-panel rounded-lg bg-card/70 p-5 sm:p-6 lg:col-span-3";
const mmLabel = (v: number): string => `${String(v).replace(".", ",")} mm`;
const LIMIT = 400;

type Props = { catalog: CatalogPrices; prices: Record<string, number>; onChange: (next: CatalogPrices) => void };

function Group({ name, table, entries, catalog, onChange }: { name: string; table: Table; entries: ReadonlyArray<[string, string]>; catalog: CatalogPrices; onChange: (next: CatalogPrices) => void }): ReactNode {
  return <fieldset className="grid gap-1"><legend className="text-xs text-muted-foreground">{name}</legend>
    <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map(([key, label]): ReactNode => <li key={key} className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-1">
        <label htmlFor={`cat-${table}-${key}`} className="min-w-0 truncate text-xs">{label}</label>
        <input id={`cat-${table}-${key}`} type="number" min="0" step="50" value={(catalog[table][key] ?? 0) / 100} onChange={(e): void => { onChange({ ...catalog, [table]: { ...catalog[table], [key]: Math.max(0, Math.round(Number(e.target.value) * 100) || 0) } }); }} className={field} />
      </li>)}
    </ul></fieldset>;
}

function Pick<T extends string | number>({ label, value, options, onPick }: { label: string; value: T | undefined; options: ReadonlyArray<[T, string]>; onPick: (v: T | undefined) => void }): ReactNode {
  return <label className="grid gap-1 text-xs">{label}<select className={sel} value={value === undefined ? "" : String(value)} onChange={(e): void => { onPick(options.find(([k]): boolean => String(k) === e.target.value)?.[0]); }}><option value="">Todos</option>{options.map(([k, t]): ReactNode => <option key={String(k)} value={String(k)}>{t}</option>)}</select></label>;
}

export function CatalogPriceSettings({ catalog, prices, onChange }: Props): ReactNode {
  const [lf, setLf] = useState<Filter<LensChoice>>({ shade: "BL1", mode: "preserve", contour: "natural", wrap: 0 });
  const [imf, setImf] = useState<Filter<ImplantChoice>>({ material: "ti4", crown: true, crownShade: "BL1", connector: true });
  const lensRows = lensMatrix(prices, catalog, lf);
  const implantRows = implantMatrix(catalog, imf);
  const g = { catalog, onChange };
  return <>
    <section aria-labelledby="cfg-lens-table" className={panel}>
      <h2 id="cfg-lens-table" className="font-display text-2xl">Lentes · diferenciais (R$)</h2>
      <p className="mt-1 text-xs text-muted-foreground">Base por material vem de “Preço por dente”. Cada diferencial soma à base. Valores comerciais de partida, sem indicação clínica.</p>
      <div className="mt-4 grid gap-4">
        <Group name="Cor" table="lensShade" entries={lensShades.map((s): [string, string] => [s, s])} {...g} />
        <Group name="Espessura" table="lensThickness" entries={lensThicknesses.map((t): [string, string] => [String(t), mmLabel(t)])} {...g} />
        <Group name="Face externa" table="lensMode" entries={designModes} {...g} />
        <Group name="Quina" table="lensContour" entries={designContours} {...g} />
        <Group name="Abraço incisal" table="lensWrap" entries={designWraps.map((w): [string, string] => [String(w), w === 0 ? "Sem abraço" : mmLabel(w)])} {...g} />
      </div>
    </section>
    <section aria-labelledby="cfg-implant-table" className={panel}>
      <h2 id="cfg-implant-table" className="font-display text-2xl">Implantes e coroas (R$)</h2>
      <div className="mt-4 grid gap-4">
        <Group name="Implantação unitária por tipo" table="implantType" entries={implantTypes.map((t): [string, string] => [t.id, t.label])} {...g} />
        <Group name="Material do implante (diferencial)" table="implantMaterial" entries={implantMaterials.map((m): [string, string] => [m.id, m.label])} {...g} />
        <Group name="Diâmetro (diferencial)" table="implantDiameter" entries={implantDiameters.map((d): [string, string] => [String(d), `Ø ${mmLabel(d)}`])} {...g} />
        <Group name="Comprimento (diferencial)" table="implantLength" entries={implantLengths.map((d): [string, string] => [String(d), mmLabel(d)])} {...g} />
        <Group name="Complexidade (diferencial)" table="complexity" entries={complexities.map(([k, t]): [string, string] => [k, t])} {...g} />
        <label className="grid max-w-xs grid-cols-[minmax(0,1fr)_6rem] items-center gap-1 text-xs">Conector<input type="number" min="0" step="50" value={catalog.connector / 100} onChange={(e): void => { onChange({ ...catalog, connector: Math.max(0, Math.round(Number(e.target.value) * 100) || 0) }); }} className={field} /></label>
        <Group name="Coroa por material" table="crownMaterial" entries={crownMaterials.map((m): [string, string] => [m, m])} {...g} />
        <Group name="Cor da coroa (diferencial)" table="crownShade" entries={lensShades.map((s): [string, string] => [s, s])} {...g} />
      </div>
    </section>
    <section aria-labelledby="cfg-bridge-table" className={panel}>
      <h2 id="cfg-bridge-table" className="font-display text-2xl">Ponte e remoção de lente (R$)</h2>
      <ul className="mt-1 grid gap-1 text-xs text-muted-foreground"><li>Ponte: preço por elemento</li><li>Valor 0 aparece no orçamento como “definir preço”</li></ul>
      {catalog.lensRemoval === 0 || Object.values(catalog.bridge).includes(0) ? <p role="status" className="mt-2 text-sm font-semibold text-primary">Definir preço</p> : null}
      <div className="mt-4 grid gap-4">
        <Group name="Ponte por elemento" table="bridge" entries={[["abutment", "Pilar"], ["pontic", "Pôntico"]]} {...g} />
        <label className="grid max-w-xs grid-cols-[minmax(0,1fr)_6rem] items-center gap-1 text-xs">Remoção de lente existente<input type="number" min="0" step="50" value={catalog.lensRemoval / 100} onChange={(e): void => { onChange({ ...catalog, lensRemoval: Math.max(0, Math.round(Number(e.target.value) * 100) || 0) }); }} className={field} /></label>
      </div>
    </section>
    <section aria-labelledby="cfg-matrix" className={panel}>
      <h2 id="cfg-matrix" className="font-display text-2xl">Consulta de preços finais</h2>
      <h3 className="mt-4 text-sm font-semibold">Lentes</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-6">
        <Pick label="Material" value={lf.material} options={lensMaterials.map((m): [string, string] => [m, m])} onPick={(v): void => { setLf({ ...lf, material: v }); }} />
        <Pick label="Cor" value={lf.shade} options={lensShades.map((m): [string, string] => [m, m])} onPick={(v): void => { setLf({ ...lf, shade: v }); }} />
        <Pick label="Espessura" value={lf.thicknessMm} options={lensThicknesses.map((m): [number, string] => [m, mmLabel(m)])} onPick={(v): void => { setLf({ ...lf, thicknessMm: v }); }} />
        <Pick label="Face" value={lf.mode} options={designModes} onPick={(v): void => { setLf({ ...lf, mode: v }); }} />
        <Pick label="Quina" value={lf.contour} options={designContours} onPick={(v): void => { setLf({ ...lf, contour: v }); }} />
        <Pick label="Abraço" value={lf.wrap} options={designWraps.map((w): [typeof w, string] => [w, w === 0 ? "Sem" : mmLabel(w)])} onPick={(v): void => { setLf({ ...lf, wrap: v }); }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{lensRows.length} combinações{lensRows.length > LIMIT ? ` · mostrando ${String(LIMIT)}; filtre para ver as demais` : ""}</p>
      <div className="mt-1 max-h-80 overflow-auto"><table className="w-full min-w-[56rem] text-xs [&_td]:px-1.5 [&_td]:align-top [&_th]:px-1.5"><thead><tr className="text-left"><th>Material</th><th>Cor</th><th>Espessura</th><th>Face</th><th>Quina</th><th>Abraço</th><th>Base e diferenciais</th><th className="text-right">Preço final</th></tr></thead>
        <tbody>{lensRows.slice(0, LIMIT).map((r): ReactNode => <tr key={[r.material, r.shade, r.thicknessMm, r.mode, r.contour, r.wrap].join("|")} className="border-t"><td>{r.material}</td><td>{r.shade}</td><td>{mmLabel(r.thicknessMm)}</td><td>{designModes.find(([k]): boolean => k === r.mode)?.[1]}</td><td>{designContours.find(([k]): boolean => k === r.contour)?.[1]}</td><td>{r.wrap === 0 ? "—" : mmLabel(r.wrap)}</td><td><Breakdown lines={r.lines} /></td><td className="text-right font-semibold">{brl(r.total)}</td></tr>)}</tbody></table></div>
      <h3 className="mt-6 text-sm font-semibold">Implantes</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-6">
        <Pick label="Tipo" value={imf.type} options={implantTypes.map((t): [string, string] => [t.id, t.label])} onPick={(v): void => { setImf({ ...imf, type: v }); }} />
        <Pick label="Material" value={imf.material} options={implantMaterials.map((t): [string, string] => [t.id, t.label])} onPick={(v): void => { setImf({ ...imf, material: v }); }} />
        <Pick label="Complexidade" value={imf.complexity} options={complexities.map(([k, t]): [Complexity, string] => [k, t])} onPick={(v): void => { setImf({ ...imf, complexity: v }); }} />
        <Pick label="Coroa" value={imf.crown === undefined ? undefined : imf.crown ? "sim" : "nao"} options={[["sim", "Com coroa"], ["nao", "Sem coroa"]]} onPick={(v): void => { setImf({ ...imf, crown: v === undefined ? undefined : v === "sim" }); }} />
        <Pick label="Material da coroa" value={imf.crownMaterial} options={crownMaterials.map((m): [string, string] => [m, m])} onPick={(v): void => { setImf({ ...imf, crownMaterial: v }); }} />
        <Pick label="Diâmetro" value={imf.diameterMm} options={implantDiameters.map((m): [number, string] => [m, `Ø ${mmLabel(m)}`])} onPick={(v): void => { setImf({ ...imf, diameterMm: v }); }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{implantRows.length} combinações · diâmetro e comprimento típicos do tipo quando não filtrados · conector incluído</p>
      <div className="mt-1 max-h-80 overflow-auto"><table className="w-full min-w-[56rem] text-xs [&_td]:px-1.5 [&_td]:align-top [&_th]:px-1.5"><thead><tr className="text-left"><th>Tipo</th><th>Material</th><th>Ø × mm</th><th>Complexidade</th><th>Coroa</th><th>Base e diferenciais</th><th className="text-right">Preço final</th></tr></thead>
        <tbody>{implantRows.slice(0, LIMIT).map((r): ReactNode => <tr key={[r.type, r.material, r.complexity, r.crown, r.crownMaterial].join("|")} className="border-t"><td>{implantTypes.find((t): boolean => t.id === r.type)?.label}</td><td>{implantMaterials.find((m): boolean => m.id === r.material)?.label}</td><td>{String(r.diameterMm).replace(".", ",")} × {String(r.lengthMm).replace(".", ",")}</td><td>{complexities.find(([k]): boolean => k === r.complexity)?.[1]}</td><td>{r.crown ? r.crownMaterial : "Sem coroa"}</td><td><Breakdown lines={r.lines} /></td><td className="text-right font-semibold">{brl(r.total)}</td></tr>)}</tbody></table></div>
    </section>
  </>;
}
