import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { usePricingConfig } from "@/lib/pricing-config";
import { brl, cardPlans, ceilReal, paymentPlans, quote } from "@/lib/veneer-pricing";
import { veneerMaterials } from "@/lib/veneer-materials";

type Props = {
  teeth: number;
  material: string;
};

const payGrid = "grid gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1.2fr)_4.5rem_repeat(3,minmax(0,1fr))] sm:items-center";
const cardGrid = "grid gap-x-3 gap-y-1 sm:grid-cols-[4.5rem_repeat(5,minmax(0,1fr))] sm:items-center";

function Cell({ label, value, strong = false }: { label: string; value: string; strong?: boolean }): ReactNode {
  return (
    <span role="cell" className={`flex justify-between gap-2 sm:block sm:text-right ${strong ? "text-primary" : ""}`}>
      <span className="text-xs text-muted-foreground sm:hidden">{label}</span>{value}
    </span>
  );
}

function Sum({ label, value, strong = false }: { label: string; value: string; strong?: boolean }): ReactNode {
  return (
    <span className="flex justify-between gap-2 sm:grid sm:justify-items-start">
      <span className="text-xs text-muted-foreground">{label}</span><span className={`text-base ${strong ? "text-gold" : ""}`}>{value}</span>
    </span>
  );
}

const cell = "border-b border-primary/15 px-2 py-2 text-left";

export function VeneerPricing({ teeth, material }: Props): ReactNode {
  const { prices, tiers, modes, card } = usePricingConfig();
  const volumeTiers = tiers.toSorted((a, b) => a.minTeeth - b.minTeeth);
  const unit = prices[material] ?? 0;
  const q = quote(teeth, unit, volumeTiers);
  const plans = paymentPlans(q.total, modes);
  const avista = plans.toSorted((a, b) => a.total - b.total)[0];
  const [modeLabel, setModeLabel] = useState(modes[0]?.label ?? "");
  const [installments, setInstallments] = useState(Math.max(card.absorbUpTo, 1));
  const options = modes.map((m) => {
    const discounted = Math.round(q.total * (1 - m.discount));
    const entry = Math.min(ceilReal(discounted * m.entry), discounted);
    return { label: m.label, discount: m.discount, discounted, entry, balance: discounted - entry };
  });
  const chosen = options.find((o) => o.label === modeLabel) ?? options[0] ?? { label: "", discount: 0, discounted: q.total, entry: q.total, balance: 0 };
  const cards = chosen.balance === 0 ? [] : cardPlans(chosen.balance, card);
  const pick = cards.find((c) => c.installments === installments) ?? cards.at(-1);
  const grand = chosen.entry + (pick?.total ?? 0);

  return (
    <section aria-labelledby="pricing-title" className="bevel-panel mt-6 rounded-lg bg-card/70 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="pricing-title" className="font-display text-3xl">Precificação</h2>
        <Link to="/clinica/configuracao" className="flex h-9 items-center gap-2 rounded-md border border-primary/40 px-3 text-sm text-primary"><Settings size={15} />Configuração</Link>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        <div>
          <h3 className="text-xs tracking-[0.14em] text-primary uppercase">Preço por dente</h3>
          <ul className="mt-3 grid gap-2">
            {veneerMaterials.map((m) => (
              <li key={m.name} className={`flex items-center justify-between gap-2 rounded-md border p-2 text-sm ${m.name === material ? "border-primary text-primary" : "border-primary/20"}`}>
                <span className="min-w-0 truncate">{m.name}</span><span>{brl(prices[m.name] ?? 0)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs tracking-[0.14em] text-primary uppercase">Desconto por quantidade</h3>
          <table className="mt-3 w-full text-sm">
            <thead><tr className="text-muted-foreground"><th className={cell}>Dentes</th><th className={cell}>Desconto</th><th className={cell}>Por dente</th></tr></thead>
            <tbody>
              {volumeTiers.map((t, i) => {
                const next = volumeTiers[i + 1]?.minTeeth;
                const active = teeth >= t.minTeeth && (next === undefined || teeth < next);
                return (
                  <tr key={t.minTeeth} className={active ? "text-primary" : ""}>
                    <td className={cell}>{t.minTeeth >= 14 ? `Arcada (${String(t.minTeeth)}+)` : `${String(t.minTeeth)}+`}</td>
                    <td className={cell}>{Math.round(t.discount * 100)}%</td>
                    <td className={cell}>{brl(Math.round(unit * (1 - t.discount)))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <dl className="grid content-start gap-2 text-sm">
          <h3 className="text-xs tracking-[0.14em] text-primary uppercase">Orçamento · {teeth} dentes</h3>
          <div className="flex justify-between"><dt className="text-muted-foreground">Preço de tabela</dt><dd className="line-through">{brl(q.list)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Desconto quantidade</dt><dd>{Math.round(q.discount * 100)}%</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Valor do plano</dt><dd>{brl(q.total)}</dd></div>
          <div className="flex justify-between text-lg text-gold"><dt>À vista</dt><dd>{brl(avista?.total ?? 0)}</dd></div>
          <div className="flex justify-between rounded-md border border-primary/40 p-2 text-primary"><dt>Economia total</dt><dd>{brl(q.list - (avista?.total ?? 0))}</dd></div>
        </dl>
      </div>

      <div className="mt-8 grid gap-1 rounded-lg border border-primary/50 bg-primary/10 p-4 text-center sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:text-left">
        <p className="text-xs tracking-[0.14em] text-primary uppercase">Maior economia · {avista?.label ?? "À vista"}</p>
        <p className="font-display text-3xl text-gold sm:row-span-2">{brl(q.list - (avista?.total ?? q.list))}</p>
        <p className="text-sm text-muted-foreground">De {brl(q.list)} por {brl(avista?.total ?? q.list)}</p>
      </div>

      <h3 className="mt-7 text-xs tracking-[0.14em] text-primary uppercase">1 · Forma de pagamento</h3>
      <div role="radiogroup" aria-label="Forma de pagamento" className="mt-3 grid gap-2">
        <div className={`${payGrid} hidden px-3 text-xs text-muted-foreground sm:grid`}>
          <span>Modalidade</span><span className="text-right">Desconto</span><span className="text-right">Entrada</span><span className="text-right">Saldo no cartão</span><span className="text-right">Economia</span>
        </div>
        {options.map((o) => {
          const on = o.label === chosen.label;
          return (
            <button key={o.label} type="button" role="radio" aria-checked={on} onClick={() => { setModeLabel(o.label); }} className={`${payGrid} grid-cols-1 rounded-md border p-3 text-left text-sm tabular-nums transition-colors ${on ? "border-primary bg-primary/10 ring-2 ring-primary/60" : "border-primary/20 hover:border-primary/50"}`}>
              <span className="font-medium">{o.label}</span>
              <Cell label="Desconto" value={`${String(Math.round(o.discount * 100))}%`} strong />
              <Cell label="Entrada" value={brl(o.entry)} />
              <Cell label="Saldo no cartão" value={o.balance === 0 ? "—" : brl(o.balance)} />
              <Cell label="Economia" value={brl(q.list - o.discounted)} strong />
            </button>
          );
        })}
      </div>

      <h3 className="mt-8 text-xs tracking-[0.14em] text-primary uppercase">2 · Saldo no cartão · {card.passFee ? `sem juros até ${String(card.absorbUpTo)}x` : "sem juros em todas as parcelas"}</h3>
      {chosen.balance === 0 ? (
        <p className="mt-3 rounded-md border border-primary/20 p-3 text-sm text-muted-foreground">Pagamento à vista · sem parcelas</p>
      ) : (
        <div role="radiogroup" aria-label="Parcelas no cartão" className="mt-3 grid gap-1.5">
          <div className={`${cardGrid} hidden px-3 text-xs text-muted-foreground sm:grid`}>
            <span>Parcelas</span><span className="text-right">Por mês</span><span className="text-right">Por semana</span><span className="text-right">Por dia</span><span className="text-right">Total no cartão</span><span className="text-right">Condição</span>
          </div>
          {cards.map((c) => {
            const on = c.installments === pick?.installments;
            return (
              <button key={c.installments} type="button" role="radio" aria-checked={on} onClick={() => { setInstallments(c.installments); }} className={`${cardGrid} grid-cols-1 rounded-md border px-3 py-2 text-left text-sm tabular-nums transition-colors ${on ? "border-primary bg-primary/10 ring-2 ring-primary/60" : "border-primary/15 hover:border-primary/50"}`}>
                <span className="font-medium">{c.installments}x</span>
                <Cell label="Por mês" value={brl(c.installment)} strong />
                <Cell label="Por semana" value={brl(c.perWeek)} />
                <Cell label="Por dia" value={brl(c.perDay)} />
                <Cell label="Total no cartão" value={brl(c.total)} />
                <span className={`text-right text-xs ${c.feeFree ? "text-primary" : "text-muted-foreground"}`}>{c.feeFree ? "Sem juros" : "Com taxa do cartão"}</span>
              </button>
            );
          })}
        </div>
      )}

      <div aria-live="polite" className="mt-6 grid gap-2 rounded-lg border-2 border-primary bg-primary/10 p-4 text-sm tabular-nums sm:grid-cols-4">
        <p className="text-xs tracking-[0.14em] text-primary uppercase sm:col-span-4">Condição escolhida · {chosen.label}{pick === undefined ? "" : ` + ${String(pick.installments)}x no cartão`}</p>
        <Sum label="Entrada" value={brl(chosen.entry)} />
        <Sum label="Parcela" value={pick === undefined ? "—" : `${String(pick.installments)}x ${brl(pick.installment)}`} />
        <Sum label="Total" value={brl(grand)} />
        <Sum label="Economia" value={brl(q.list - grand)} strong />
      </div>
      <ul className="mt-3 grid gap-1 text-xs text-muted-foreground">
        <li>Valores e descontos vêm da Configuração</li>
        <li>Economia comparada ao preço de tabela</li>
      </ul>
    </section>
  );
}
