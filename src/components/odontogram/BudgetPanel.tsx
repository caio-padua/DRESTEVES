import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { PdfRow } from "@/lib/quote-pdf";
import { usePricingConfig } from "@/lib/pricing-config";
import { complexities, crownMaterials, designContours, designModes, designWraps, implantDiameters, implantLengths, lensMaterials, lensShades, lensThicknesses } from "@/lib/treatment-catalog";
import type { Complexity } from "@/lib/treatment-catalog";
import { implantMaterials, implantTypes } from "@/lib/implants";
import type { PlanInput, QuoteItem } from "@/lib/treatment-quote";
import { brl, conflicts, isFdi, itemPrice, manualKey, planItems, syncItems, totals } from "@/lib/treatment-quote";

type PricedItem = { item: QuoteItem; unit: number; total: number };
type Header = { patient: string; professional: string; date: string; validityDays: number };
type Version = { revision: number; savedAt: string; header: Header; items: Array<QuoteItem>; discount: number; entry: number; count: number };
const KEY = "paxmed-orcamento-versoes";
const today = (): string => new Date().toISOString().slice(0, 10);
const addDays = (iso: string, days: number): string => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const br = (iso: string): string => iso.split("-").toReversed().join("/");
const cents = (value: string): number => Math.max(0, Math.round(Number(value.replace(",", ".")) * 100) || 0);
const sel = "h-8 min-w-0 rounded border border-border bg-background px-1 text-xs";

function readVersions(): Array<Version> {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is Version => typeof v === "object" && v !== null && "revision" in v && "items" in v) : [];
  } catch { return []; }
}

function describe(item: QuoteItem): string {
  if (item.kind === "lens") {
    const l = item.lens;
    const mode = designModes.find(([k]): boolean => k === l.mode)?.[1] ?? "";
    const contour = designContours.find(([k]): boolean => k === l.contour)?.[1] ?? "";
    return `Lente ${l.material} · ${l.shade} · ${String(l.thicknessMm).replace(".", ",")} mm · ${mode} · quina ${contour}${l.wrap === 0 ? "" : ` · abraço ${String(l.wrap).replace(".", ",")} mm`}`;
  }
  const i = item.implant;
  const type = implantTypes.find((t): boolean => t.id === i.type)?.label ?? i.type;
  return `Implante ${type} · Ø ${String(i.diameterMm).replace(".", ",")} × ${String(i.lengthMm).replace(".", ",")} mm${i.connector ? " · conector" : ""}${i.crown ? ` · coroa ${i.crownMaterial} ${i.crownShade}` : " · sem coroa"}`;
}

function ItemEditor({ item, onChange }: { item: QuoteItem; onChange: (next: QuoteItem) => void }): ReactNode {
  if (item.kind === "lens") {
    const l = item.lens;
    const set = (patch: Partial<typeof l>): void => { onChange({ ...item, lens: { ...l, ...patch } }); };
    return <div className="grid grid-cols-3 gap-1">
      <select aria-label={`Material dente ${String(item.tooth)}`} className={sel} value={l.material} onChange={(e): void => { set({ material: e.target.value }); }}>{lensMaterials.map((m): ReactNode => <option key={m}>{m}</option>)}</select>
      <select aria-label={`Cor dente ${String(item.tooth)}`} className={sel} value={l.shade} onChange={(e): void => { set({ shade: e.target.value }); }}>{lensShades.map((m): ReactNode => <option key={m}>{m}</option>)}</select>
      <select aria-label={`Espessura dente ${String(item.tooth)}`} className={sel} value={l.thicknessMm} onChange={(e): void => { set({ thicknessMm: Number(e.target.value) }); }}>{lensThicknesses.map((m): ReactNode => <option key={m} value={m}>{String(m).replace(".", ",")} mm</option>)}</select>
      <select aria-label={`Face dente ${String(item.tooth)}`} className={sel} value={l.mode} onChange={(e): void => { const m = designModes.find(([k]): boolean => k === e.target.value); if (m !== undefined) { set({ mode: m[0] }); } }}>{designModes.map(([k, t]): ReactNode => <option key={k} value={k}>{t}</option>)}</select>
      <select aria-label={`Quina dente ${String(item.tooth)}`} className={sel} value={l.contour} onChange={(e): void => { const m = designContours.find(([k]): boolean => k === e.target.value); if (m !== undefined) { set({ contour: m[0] }); } }}>{designContours.map(([k, t]): ReactNode => <option key={k} value={k}>{t}</option>)}</select>
      <select aria-label={`Abraço dente ${String(item.tooth)}`} className={sel} value={l.wrap} onChange={(e): void => { const w = designWraps.find((k): boolean => k === Number(e.target.value)); if (w !== undefined) { set({ wrap: w }); } }}>{designWraps.map((k): ReactNode => <option key={k} value={k}>{k === 0 ? "Sem abraço" : `${String(k).replace(".", ",")} mm`}</option>)}</select>
    </div>;
  }
  const i = item.implant;
  const set = (patch: Partial<typeof i>): void => { onChange({ ...item, implant: { ...i, ...patch } }); };
  return <div className="grid grid-cols-3 gap-1">
    <select aria-label={`Tipo dente ${String(item.tooth)}`} className={sel} value={i.type} onChange={(e): void => { set({ type: e.target.value }); }}>{implantTypes.map((t): ReactNode => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
    <select aria-label={`Material implante ${String(item.tooth)}`} className={sel} value={i.material} onChange={(e): void => { set({ material: e.target.value }); }}>{implantMaterials.map((t): ReactNode => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
    <select aria-label={`Complexidade ${String(item.tooth)}`} className={sel} value={i.complexity} onChange={(e): void => { const c = complexities.find(([k]): boolean => k === e.target.value); if (c !== undefined) { set({ complexity: c[0] satisfies Complexity }); } }}>{complexities.map(([k, t]): ReactNode => <option key={k} value={k}>{t}</option>)}</select>
    <select aria-label={`Diâmetro ${String(item.tooth)}`} className={sel} value={i.diameterMm} onChange={(e): void => { set({ diameterMm: Number(e.target.value) }); }}>{implantDiameters.map((m): ReactNode => <option key={m} value={m}>Ø {String(m).replace(".", ",")}</option>)}</select>
    <select aria-label={`Comprimento ${String(item.tooth)}`} className={sel} value={i.lengthMm} onChange={(e): void => { set({ lengthMm: Number(e.target.value) }); }}>{implantLengths.map((m): ReactNode => <option key={m} value={m}>{String(m).replace(".", ",")} mm</option>)}</select>
    <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={i.connector} onChange={(e): void => { set({ connector: e.target.checked }); }} />Conector</label>
    <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={i.crown} onChange={(e): void => { set({ crown: e.target.checked }); }} />Coroa</label>
    {i.crown ? <select aria-label={`Coroa ${String(item.tooth)}`} className={sel} value={i.crownMaterial} onChange={(e): void => { set({ crownMaterial: e.target.value }); }}>{crownMaterials.map((m): ReactNode => <option key={m}>{m}</option>)}</select> : null}
    {i.crown ? <select aria-label={`Cor da coroa ${String(item.tooth)}`} className={sel} value={i.crownShade} onChange={(e): void => { set({ crownShade: e.target.value }); }}>{lensShades.map((m): ReactNode => <option key={m}>{m}</option>)}</select> : null}
  </div>;
}

export function BudgetPanel({ plan }: { plan: PlanInput }): ReactNode {
  const config = usePricingConfig();
  const planned = useMemo((): Array<QuoteItem> => planItems(plan), [plan]);
  const [items, setItems] = useState<Array<QuoteItem>>((): Array<QuoteItem> => planned);
  const [header, setHeader] = useState<Header>({ patient: "", professional: "Dr. Bruno Esteves", date: today(), validityDays: 15 });
  const [discount, setDiscount] = useState("0");
  const [entry, setEntry] = useState("0");
  const [count, setCount] = useState(1);
  const [versions, setVersions] = useState<Array<Version>>([]);
  const [addTooth, setAddTooth] = useState("");
  const [addKind, setAddKind] = useState<QuoteItem["kind"]>("lens");
  const [error, setError] = useState<string | null>(null);
  useEffect((): void => { setVersions(readVersions()); }, []);

  const priced = items.map((item): PricedItem => { const p = itemPrice(item, config.prices, config.catalog); return { item, unit: p.unit, total: p.total }; });
  const subtotal = priced.reduce((s, p): number => s + p.total, 0);
  const t = totals(subtotal, cents(discount), cents(entry), count);
  const issues = conflicts(items);
  const plannedKeys = planned.map((p): string => p.key).join();
  const importedKeys = items.filter((i): boolean => i.source === "plan").map((i): string => i.key).join();
  const outOfSync = plannedKeys !== importedKeys;
  const revision = versions.length + 1;

  function add(): void {
    const tooth = Number(addTooth);
    if (!isFdi(tooth)) { setError("Informe um dente FDI válido (11 a 48)."); return; }
    const key = manualKey(tooth, addKind);
    if (items.some((i): boolean => i.key === key)) { setError(`Dente ${String(tooth)} já tem esse tratamento.`); return; }
    const type = implantTypes[0];
    const item: QuoteItem = addKind === "lens"
      ? { key, tooth, source: "manual", kind: "lens", quantity: 1, lens: { material: "Porcelana feldspática", shade: plan.shade, thicknessMm: 0.4, mode: "preserve", contour: "natural", wrap: 0 } }
      : { key, tooth, source: "manual", kind: "implant", quantity: 1, implant: { type: type?.id ?? "conico", material: "ti4", diameterMm: type?.diameter ?? 4.1, lengthMm: type?.length ?? 11.5, complexity: "simples", connector: true, crown: true, crownMaterial: "Zircônia", crownShade: plan.shade } };
    setItems([...items, item].toSorted((a, b): number => a.tooth - b.tooth));
    setAddTooth(""); setError(null);
  }
  function validate(): string | null {
    if (header.patient.trim() === "") { return "Informe o nome do paciente."; }
    if (header.professional.trim() === "") { return "Informe o profissional."; }
    if (items.length === 0) { return "Adicione pelo menos um item."; }
    if (items.some((i): boolean => !Number.isInteger(i.quantity) || i.quantity < 1)) { return "Quantidade mínima é 1."; }
    if (cents(discount) > subtotal) { return "O desconto não pode passar do subtotal."; }
    if (cents(entry) > t.total) { return "A entrada não pode passar do total."; }
    return null;
  }
  function saveVersion(): void {
    const problem = validate();
    setError(problem);
    if (problem !== null) { return; }
    const next = [...versions, { revision, savedAt: new Date().toISOString(), header, items, discount: cents(discount), entry: cents(entry), count }];
    localStorage.setItem(KEY, JSON.stringify(next));
    setVersions(next);
  }
  function restore(v: Version): void {
    setHeader(v.header); setItems(v.items); setDiscount(String(v.discount / 100)); setEntry(String(v.entry / 100)); setCount(v.count);
  }
  async function download(): Promise<void> {
    const problem = validate();
    setError(problem);
    if (problem !== null) { return; }
    const { quotePdf } = await import("@/lib/quote-pdf");
    const doc = quotePdf({ patient: header.patient.trim(), professional: header.professional.trim(), date: br(header.date), validity: br(addDays(header.date, header.validityDays)), revision }, priced.map((p): PdfRow => ({ tooth: p.item.tooth, description: describe(p.item), quantity: p.item.quantity, unit: p.unit, total: p.total })), t);
    doc.save(`orcamento-revisao-${String(revision)}.pdf`);
  }

  return <section id="budget-panel" className="pax-well mt-3 grid gap-3 p-3" aria-label="Orçamento do plano 3D">
    <div className="grid grid-cols-2 gap-2">
      <label className="grid gap-1 text-xs">Paciente<input className={sel} value={header.patient} onChange={(e): void => { setHeader({ ...header, patient: e.target.value }); }} /></label>
      <label className="grid gap-1 text-xs">Profissional<input className={sel} value={header.professional} onChange={(e): void => { setHeader({ ...header, professional: e.target.value }); }} /></label>
      <label className="grid gap-1 text-xs">Data<input type="date" className={sel} value={header.date} onChange={(e): void => { setHeader({ ...header, date: e.target.value === "" ? today() : e.target.value }); }} /></label>
      <label className="grid gap-1 text-xs">Validade (dias)<input type="number" min={1} max={365} className={sel} value={header.validityDays} onChange={(e): void => { setHeader({ ...header, validityDays: Math.min(365, Math.max(1, Math.round(Number(e.target.value)) || 1)) }); }} /></label>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="pax-key pax-mini" onClick={(): void => { setItems(syncItems(items, planned)); }}>Importar plano 3D</button>
      <span className="pax-hint">{outOfSync ? "Plano 3D mudou · reimporte" : "Igual ao plano 3D"} · revisão {revision}</span>
    </div>
    {issues.length > 0 ? <ul className="text-xs text-amber-900" role="alert">{issues.map((m): ReactNode => <li key={m}>{m}</li>)}</ul> : null}
    <ul className="grid gap-2">
      {priced.map(({ item, unit, total }): ReactNode => <li key={item.key} className="grid gap-1 border-b pb-2">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <span className="min-w-0 text-xs font-semibold">Dente {item.tooth} · {item.kind === "lens" ? "Lente" : item.implant.crown ? "Implante com coroa" : "Implante sem coroa"}{item.source === "manual" ? " · manual" : ""}</span>
          <span className="shrink-0 text-xs">{brl(total)}</span>
        </div>
        <ItemEditor item={item} onChange={(next): void => { setItems(items.map((i): QuoteItem => (i.key === item.key ? next : i))); }} />
        <div className="flex items-center gap-2 text-xs">
          <label className="flex items-center gap-1">Qtd<input type="number" min={1} className={`${sel} w-14`} value={item.quantity} onChange={(e): void => { const q = Math.max(1, Math.round(Number(e.target.value)) || 1); setItems(items.map((i): QuoteItem => (i.key === item.key ? { ...i, quantity: q } : i))); }} /></label>
          <span className="pax-hint">Unitário {brl(unit)}</span>
          <button type="button" className="pax-key pax-mini ml-auto" onClick={(): void => { setItems(items.filter((i): boolean => i.key !== item.key)); }}>Remover</button>
        </div>
      </li>)}
    </ul>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-xs">Dente<input aria-label="Dente a adicionar" inputMode="numeric" className={`${sel} w-16`} value={addTooth} onChange={(e): void => { setAddTooth(e.target.value); }} /></label>
      <select aria-label="Tratamento a adicionar" className={sel} value={addKind} onChange={(e): void => { setAddKind(e.target.value === "implant" ? "implant" : "lens"); }}><option value="lens">Lente</option><option value="implant">Implante</option></select>
      <button type="button" className="pax-key pax-mini" onClick={add}>Adicionar</button>
    </div>
    <div className="grid grid-cols-3 gap-2">
      <label className="grid gap-1 text-xs">Desconto R$<input inputMode="decimal" className={sel} value={discount} onChange={(e): void => { setDiscount(e.target.value); }} /></label>
      <label className="grid gap-1 text-xs">Entrada R$<input inputMode="decimal" className={sel} value={entry} onChange={(e): void => { setEntry(e.target.value); }} /></label>
      <label className="grid gap-1 text-xs">Parcelas<select className={sel} value={count} onChange={(e): void => { setCount(Number(e.target.value)); }}>{Array.from({ length: 18 }, (_, i): ReactNode => <option key={i} value={i + 1}>{i + 1}x</option>)}</select></label>
    </div>
    <dl className="grid grid-cols-2 gap-x-2 text-xs" aria-label="Totais do orçamento">
      <dt>Subtotal</dt><dd className="text-right">{brl(t.subtotal)}</dd>
      <dt>Desconto</dt><dd className="text-right">− {brl(t.discount)}</dd>
      <dt className="font-semibold">Total</dt><dd className="text-right font-semibold">{brl(t.total)}</dd>
      <dt>Entrada</dt><dd className="text-right">{brl(t.entry)}</dd>
      <dt>Saldo</dt><dd className="text-right">{brl(t.balance)}</dd>
      <dt>Parcelas</dt><dd className="text-right">{t.installments.length === 0 ? "—" : t.installments.length > 1 && t.installments.at(-1) !== t.installments[0] ? `${String(t.installments.length - 1)}x ${brl(t.installments[0] ?? 0)} + 1x ${brl(t.installments.at(-1) ?? 0)}` : `${String(t.installments.length)}x ${brl(t.installments[0] ?? 0)}`}</dd>
    </dl>
    {error === null ? null : <p className="text-xs text-red-800" role="alert">{error}</p>}
    <div className="grid grid-cols-2 gap-2">
      <button type="button" className="pax-key" onClick={saveVersion}>Salvar revisão {revision}</button>
      <button type="button" className="pax-key" onClick={(): void => { void download(); }}>Baixar PDF</button>
    </div>
    {versions.length > 0 ? <details className="text-xs"><summary>Revisões salvas ({versions.length})</summary><ul>{versions.map((v): ReactNode => <li key={v.revision} className="flex items-center gap-2">Revisão {v.revision} · {br(v.savedAt.slice(0, 10))} · {v.header.patient}<button type="button" className="pax-key pax-mini ml-auto" onClick={(): void => { restore(v); }}>Abrir</button></li>)}</ul></details> : null}
  </section>;
}

