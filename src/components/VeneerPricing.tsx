import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { usePricingConfig } from "@/lib/pricing-config";
import { brl, cardPlans, installmentCount, paymentPlans, quote } from "@/lib/veneer-pricing";
import { veneerMaterials } from "@/lib/veneer-materials";

type Props = {
  teeth: number;
  material: string;
};

const payGrid = "grid gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1.2fr)_4.5rem_repeat(6,minmax(0,1fr))] sm:items-center";
const cardGrid = "grid gap-x-3 gap-y-1 sm:grid-cols-[4.5rem_repeat(5,minmax(0,1fr))] sm:items-center";

function Cell({ label, value, strong = false }: { label: string; value: string; strong?: boolean }): ReactNode {
  return (
    <span role="cell" className={`flex justify-between gap-2 sm:block sm:text-right ${strong ? "text-primary" : ""}`}>
      <span className="text-xs text-muted-foreground sm:hidden">{label}</span>{value}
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
  const cards = cardPlans(q.total, card);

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

      <h3 className="mt-7 text-xs tracking-[0.14em] text-primary uppercase">Forma de pagamento · entrada + {installmentCount}x</h3>
      <div role="table" aria-label="Formas de pagamento" className="mt-3 grid gap-2">
        <div role="row" className={`${payGrid} hidden px-3 text-xs text-muted-foreground sm:grid`}>
          <span role="columnheader">Modalidade</span><span role="columnheader" className="text-right">Desconto</span><span role="columnheader" className="text-right">Entrada</span><span role="columnheader" className="text-right">Por mês</span><span role="columnheader" className="text-right">Por semana</span><span role="columnheader" className="text-right">Por dia</span><span role="columnheader" className="text-right">Total</span><span role="columnheader" className="text-right">Economia</span>
        </div>
        {plans.map((p) => (
          <div role="row" key={p.label} className={`${payGrid} grid-cols-1 rounded-md border p-3 text-sm tabular-nums ${p === avista ? "border-primary bg-primary/10" : "border-primary/20"}`}>
            <span role="cell" className="font-medium">{p.label}</span>
            <Cell label="Desconto" value={`${String(Math.round(p.discount * 100))}%`} strong />
            <Cell label="Entrada" value={brl(p.entry)} />
            <Cell label="Por mês" value={p.installment === 0 ? "—" : `${String(installmentCount)}x ${brl(p.installment)}`} />
            <Cell label="Por semana" value={p.perWeek === 0 ? "—" : brl(p.perWeek)} />
            <Cell label="Por dia" value={p.perDay === 0 ? "—" : brl(p.perDay)} />
            <Cell label="Total" value={brl(p.total)} />
            <Cell label="Economia" value={brl(q.list - p.total)} strong />
          </div>
        ))}
      </div>

      <h3 className="mt-8 text-xs tracking-[0.14em] text-primary uppercase">Cartão de crédito · {card.passFee ? `sem juros até ${String(card.absorbUpTo)}x` : "sem juros em todas as parcelas"}</h3>
      <div role="table" aria-label="Cartão de crédito" className="mt-3 grid gap-1.5">
        <div role="row" className={`${cardGrid} hidden px-3 text-xs text-muted-foreground sm:grid`}>
          <span role="columnheader">Parcelas</span><span role="columnheader" className="text-right">Por mês</span><span role="columnheader" className="text-right">Por semana</span><span role="columnheader" className="text-right">Por dia</span><span role="columnheader" className="text-right">Total</span><span role="columnheader" className="text-right">Condição</span>
        </div>
        {cards.map((c) => (
          <div role="row" key={c.installments} className={`${cardGrid} grid-cols-1 rounded-md border border-primary/15 px-3 py-2 text-sm tabular-nums`}>
            <span role="cell" className="font-medium">{c.installments}x</span>
            <Cell label="Por mês" value={brl(c.installment)} strong />
            <Cell label="Por semana" value={brl(c.perWeek)} />
            <Cell label="Por dia" value={brl(c.perDay)} />
            <Cell label="Total" value={brl(c.total)} />
            <span role="cell" className={`text-right text-xs ${c.feeFree ? "text-primary" : "text-muted-foreground"}`}>{c.feeFree ? "Sem juros" : "Com taxa do cartão"}</span>
          </div>
        ))}
      </div>
      <ul className="mt-3 grid gap-1 text-xs text-muted-foreground">
        <li>Valores e descontos vêm da Configuração</li>
        <li>Economia comparada ao preço de tabela</li>
      </ul>
    </section>
  );
}
