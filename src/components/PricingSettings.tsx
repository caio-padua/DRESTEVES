import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { resetPricingConfig, savePricingConfig, usePricingConfig } from "@/lib/pricing-config";
import type { PricingConfig } from "@/lib/pricing-config";
import { CatalogPriceSettings } from "@/components/CatalogPriceSettings";
import { veneerMaterials } from "@/lib/veneer-materials";
import { FitDefaultSettings } from "@/components/FitDefaultSettings";
import { DesignLockSettings } from "@/components/DesignLockSettings";

const field = "h-10 w-full rounded-md border border-border bg-background px-3 text-right text-sm";
const panel = "bevel-panel rounded-lg bg-card/70 p-5 sm:p-6";
const title = "font-display text-2xl";

function pct(v: number): number { return Math.round(v * 1000) / 10; }

export function PricingSettings(): ReactNode {
  const stored = usePricingConfig();
  const [draft, setDraft] = useState<PricingConfig>(stored);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setDraft(stored); }, [stored]);

  function edit(next: PricingConfig): void { setDraft(next); setSaved(false); }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="pax-prices mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-12">
        <div className="mb-8 flex items-center gap-3 border-b border-primary/25 pb-6">
          <Button asChild variant="outline" className={`bevel-button ${controlClass} shrink-0 px-3`}><Link to="/clinica/avaliacao" aria-label="Voltar à avaliação"><ArrowLeft size={15} /></Link></Button>
          <div className="min-w-0">
            <p className="text-xs tracking-[0.2em] text-primary uppercase">Área clínica</p>
            <h1 className="font-display text-4xl">Configuração</h1>
          </div>
        </div>

        <div className="grid grid-cols-1 min-w-0 gap-6 lg:grid-cols-3">
          <FitDefaultSettings />
          <section aria-labelledby="cfg-prices" className={panel}>
            <h2 id="cfg-prices" className={title}>Preço por dente (R$)</h2>
            <ul className="mt-4 grid gap-2">
              {veneerMaterials.map((m) => (
                <li key={m.name} className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-2">
                  <label htmlFor={`cfg-${m.name}`} className="min-w-0 truncate text-sm">{m.name}</label>
                  <input id={`cfg-${m.name}`} type="number" min="0" step="50" value={(draft.prices[m.name] ?? 0) / 100} onChange={(e) => { edit({ ...draft, prices: { ...draft.prices, [m.name]: Math.round(Number(e.target.value) * 100) } }); }} className={field} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="cfg-volume" className={panel}>
            <h2 id="cfg-volume" className={title}>Desconto por volume</h2>
            <div className="mt-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem] gap-2 text-xs text-muted-foreground"><span>A partir de (dentes)</span><span>Desconto %</span><span /></div>
            <ul className="mt-1 grid gap-2">
              {draft.tiers.map((t, i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem] gap-2">
                  <input aria-label={`Faixa ${String(i + 1)} dentes`} type="number" min="1" value={t.minTeeth} onChange={(e) => { edit({ ...draft, tiers: draft.tiers.map((x, j) => (j === i ? { ...x, minTeeth: Number(e.target.value) } : x)) }); }} className={field} />
                  <input aria-label={`Faixa ${String(i + 1)} desconto`} type="number" min="0" max="100" step="0.5" value={pct(t.discount)} onChange={(e) => { edit({ ...draft, tiers: draft.tiers.map((x, j) => (j === i ? { ...x, discount: Number(e.target.value) / 100 } : x)) }); }} className={field} />
                  <button type="button" aria-label={`Remover faixa ${String(i + 1)}`} onClick={() => { edit({ ...draft, tiers: draft.tiers.filter((_, j) => j !== i) }); }} className="flex h-10 items-center justify-center rounded-md border border-border"><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => { edit({ ...draft, tiers: [...draft.tiers, { minTeeth: 20, discount: 0.25 }] }); }} className="mt-3 flex h-9 items-center gap-2 rounded-md border border-primary/40 px-3 text-sm text-primary"><Plus size={14} />Faixa</button>
          </section>

          <section aria-labelledby="cfg-pay" className={panel}>
            <h2 id="cfg-pay" className={title}>Desconto por pagamento</h2>
            <div className="mt-4 grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 text-xs text-muted-foreground"><span>Modalidade</span><span>Entrada %</span><span>Desconto %</span></div>
            <ul className="mt-1 grid gap-2">
              {draft.modes.map((m, i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
                  <input aria-label={`Modalidade ${String(i + 1)} nome`} value={m.label} onChange={(e) => { edit({ ...draft, modes: draft.modes.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }); }} className={`${field} text-left`} />
                  <input aria-label={`Modalidade ${String(i + 1)} entrada`} type="number" min="0" max="100" value={pct(m.entry)} onChange={(e) => { edit({ ...draft, modes: draft.modes.map((x, j) => (j === i ? { ...x, entry: Number(e.target.value) / 100 } : x)) }); }} className={field} />
                  <input aria-label={`Modalidade ${String(i + 1)} desconto`} type="number" min="0" max="100" step="0.5" value={pct(m.discount)} onChange={(e) => { edit({ ...draft, modes: draft.modes.map((x, j) => (j === i ? { ...x, discount: Number(e.target.value) / 100 } : x)) }); }} className={field} />
                </li>
              ))}
            </ul>
            <ul className="mt-3 grid gap-1 text-xs text-muted-foreground"><li>Entrada 100% = à vista</li><li>Saldo em 6x iguais, arredondado para cima</li></ul>
          </section>

          <section aria-labelledby="cfg-card" className={`${panel} lg:col-span-3`}>
            <h2 id="cfg-card" className={title}>Maquininha de cartão</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div role="radiogroup" aria-label="Taxa do cartão" className="grid gap-1 text-sm">
                <span className="text-xs text-muted-foreground">Taxa do cartão</span>
                <div className="grid grid-cols-2 gap-1">
                  {([[true, "Repassar ao paciente"], [false, "Não repassar"]] as const).map(([v, t]) => (
                    <button key={t} type="button" role="radio" aria-checked={draft.card.passFee === v} onClick={() => { edit({ ...draft, card: { ...draft.card, passFee: v } }); }} className={`h-10 rounded-md border px-2 text-xs ${draft.card.passFee === v ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>{t}</button>
                  ))}
                </div>
              </div>
              <label className="grid gap-1 text-sm"><span className="text-xs text-muted-foreground">Clínica assume a taxa até (parcelas)</span>
                <input type="number" min="0" max="12" value={draft.card.absorbUpTo} disabled={!draft.card.passFee} onChange={(e) => { edit({ ...draft, card: { ...draft.card, absorbUpTo: Number(e.target.value) } }); }} className={field} /></label>
              <label className="grid gap-1 text-sm"><span className="text-xs text-muted-foreground">Máximo de parcelas</span>
                <input type="number" min="1" max="12" value={draft.card.maxInstallments} onChange={(e) => { edit({ ...draft, card: { ...draft.card, maxInstallments: Number(e.target.value) } }); }} className={field} /></label>
            </div>
            <p className="mt-5 text-xs text-muted-foreground">Taxa por parcela, com antecipação (%)</p>
            <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
              {draft.card.rates.map((r, i) => (
                <li key={i} className="grid gap-1">
                  <label htmlFor={`cfg-rate-${String(i)}`} className="text-center text-xs">{i + 1}x</label>
                  <input id={`cfg-rate-${String(i)}`} type="number" min="0" max="50" step="0.01" value={Math.round(r * 10_000) / 100} onChange={(e) => { edit({ ...draft, card: { ...draft.card, rates: draft.card.rates.map((x, j) => (j === i ? Number(e.target.value) / 100 : x)) } }); }} className={`${field} px-1 text-center`} />
                </li>
              ))}
            </ul>
            <ul className="mt-3 grid gap-1 text-xs text-muted-foreground"><li>Valores iniciais: média de mercado 2025</li><li>Parcelas arredondadas para cima, em reais</li></ul>
          </section>
          <CatalogPriceSettings catalog={draft.catalog} prices={draft.prices} onChange={(catalog): void => { edit({ ...draft, catalog }); }} />
          <DesignLockSettings locks={draft.locks} onChange={(locks): void => { edit({ ...draft, locks }); }} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => { savePricingConfig(draft); setSaved(true); }} className={`bevel-button bevel-gold ${controlClass}`}><Save size={15} />Salvar</Button>
          <Button type="button" variant="outline" onClick={() => { resetPricingConfig(); setSaved(false); }} className={`bevel-button ${controlClass}`}><RotateCcw size={15} />Valores médios</Button>
          <p role="status" className="text-sm text-primary">{saved ? "Salvo neste navegador" : ""}</p>
        </div>
        <ul className="mt-4 grid gap-1 text-xs text-muted-foreground">
          <li>Salvo neste navegador até o PaxMed receber a tabela financeira</li>
        </ul>
      </main>
    </div>
  );
}
