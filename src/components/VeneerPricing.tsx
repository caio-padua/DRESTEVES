import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { usePricingConfig } from "@/lib/pricing-config";
import { brl, paymentPlans, quote } from "@/lib/veneer-pricing";
import { veneerMaterials } from "@/lib/veneer-materials";

type Props = {
  teeth: number;
  material: string;
};

const cell = "border-b border-primary/15 px-2 py-2 text-left";

export function VeneerPricing({ teeth, material }: Props): ReactNode {
  const { prices, tiers, modes } = usePricingConfig();
  const volumeTiers = tiers.toSorted((a, b) => a.minTeeth - b.minTeeth);
  const unit = prices[material] ?? 0;
  const q = quote(teeth, unit, volumeTiers);
  const plans = paymentPlans(q.total, modes);
  const avista = plans.toSorted((a, b) => a.total - b.total)[0];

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

      <h3 className="mt-7 text-xs tracking-[0.14em] text-primary uppercase">Forma de pagamento</h3>
      <ul className="mt-3 grid gap-2 sm:hidden">
        {plans.map((p) => (
          <li key={p.label} className="grid gap-1 rounded-md border border-border p-3 text-sm">
            <div className="flex justify-between font-medium"><span>{p.label}</span><span className="text-primary">{Math.round(p.discount * 100)}%</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Entrada</span><span>{brl(p.entry)}</span></div>
            {p.installment === 0 ? null : <div className="flex justify-between gap-2"><span className="text-muted-foreground">Saldo</span><span className="text-right">5x {brl(p.installment)} + 1x {brl(p.last)}</span></div>}
            <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span>{brl(p.total)}</span></div>
            <div className="flex justify-between text-primary"><span>Economia</span><span>{brl(q.list - p.total)}</span></div>
          </li>
        ))}
      </ul>
      <div className="mt-3 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[36rem] text-sm">
          <thead><tr className="text-muted-foreground"><th className={cell}>Modalidade</th><th className={cell}>Desconto</th><th className={cell}>Entrada</th><th className={cell}>Saldo em 6x</th><th className={cell}>Total</th><th className={cell}>Economia</th></tr></thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.label}>
                <td className={cell}>{p.label}</td>
                <td className={cell}>{Math.round(p.discount * 100)}%</td>
                <td className={cell}>{brl(p.entry)}</td>
                <td className={cell}>{p.installment === 0 ? "—" : `5x ${brl(p.installment)} + 1x ${brl(p.last)}`}</td>
                <td className={cell}>{brl(p.total)}</td>
                <td className={`${cell} text-primary`}>{brl(q.list - p.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 grid gap-1 text-xs text-muted-foreground">
        <li>Valores e descontos vêm da Configuração</li>
        <li>Economia comparada ao preço de tabela</li>
      </ul>
    </section>
  );
}
