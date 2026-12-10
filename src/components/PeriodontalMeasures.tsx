import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { biologicalWidthMm, planTooth } from "@/lib/periodontal-measures";
import type { ToothMeasure } from "@/lib/periodontal-measures";

const teeth = ["13", "12", "11", "21", "22", "23"];
const fields = [
  { key: "probingMm", label: "Profundidade de sondagem" },
  { key: "boneSoundingMm", label: "Sondagem óssea (margem → crista)" },
  { key: "crownLengthMm", label: "Coroa clínica atual" },
  { key: "crownWidthMm", label: "Largura da coroa" },
  { key: "targetLengthMm", label: "Comprimento desejado" },
] as const;
type Field = (typeof fields)[number]["key"];
type Row = Record<Field, string>;

const empty: Row = { probingMm: "", boneSoundingMm: "", crownLengthMm: "", crownWidthMm: "", targetLengthMm: "" };

function toMeasure(tooth: string, row: Row): ToothMeasure | null {
  const values = fields.map((f) => Number(row[f.key].replace(",", ".")));
  if (values.some((v, i) => row[fields[i]?.key ?? "probingMm"] === "" || Number.isNaN(v) || v < 0 || v > 20)) {
    return null;
  }
  const [probingMm = 0, boneSoundingMm = 0, crownLengthMm = 0, crownWidthMm = 0, targetLengthMm = 0] = values;
  return { tooth, probingMm, boneSoundingMm, crownLengthMm, crownWidthMm, targetLengthMm };
}

export function PeriodontalMeasures(): ReactNode {
  const [rows, setRows] = useState<Record<string, Row>>(() => Object.fromEntries(teeth.map((t) => [t, { ...empty }])));
  const update = (tooth: string, key: Field, value: string): void => {
    setRows((prev) => ({ ...prev, [tooth]: { ...(prev[tooth] ?? empty), [key]: value } }));
  };
  const plans = teeth.flatMap((t) => {
    const m = toMeasure(t, rows[t] ?? empty);
    return m === null ? [] : [planTooth(m)];
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Área clínica</p>
      <h1 className="mt-1 font-serif text-3xl">Medidas com sonda periodontal</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        Registre em milímetros as medidas feitas com a sonda milimetrada em cada dente. O cálculo mantém {biologicalWidthMm} mm entre a nova margem gengival e a crista óssea: o que passar disso exige osteotomia.
      </p>

      <div className="glass-table mt-6 overflow-x-auto p-4">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Medidas por dente em milímetros</caption>
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th scope="col" className="pb-2">Dente</th>
              {fields.map((f) => <th key={f.key} scope="col" className="pb-2 pr-2 font-semibold">{f.label} (mm)</th>)}
            </tr>
          </thead>
          <tbody>
            {teeth.map((t) => (
              <tr key={t} className="border-t border-primary/15">
                <th scope="row" className="py-2 font-serif text-base">{t}</th>
                {fields.map((f) => (
                  <td key={f.key} className="py-2 pr-2">
                    <input
                      inputMode="decimal"
                      aria-label={`${f.label} do dente ${t}`}
                      value={rows[t]?.[f.key] ?? ""}
                      onChange={(e) => { update(t, f.key, e.target.value); }}
                      className="h-9 w-full rounded-md border border-primary/30 bg-background px-2"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="glass-table mt-6 p-4" aria-labelledby="medidas-plano">
        <h2 id="medidas-plano" className="font-serif text-xl">Planejamento calculado</h2>
        {plans.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Preencha as cinco medidas de um dente para ver o corte e a lente.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th scope="col">Dente</th><th scope="col">Recorte gengival</th><th scope="col">Remoção óssea</th><th scope="col">Procedimento</th><th scope="col">Lente (C × L)</th><th scope="col">Proporção L/C</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.tooth} className="border-t border-primary/15">
                    <th scope="row" className="py-2 font-serif">{p.tooth}</th>
                    <td>{p.gumCutMm} mm{p.sulcusAlert ? <span className="block text-xs text-destructive">Maior que a sondagem</span> : null}</td>
                    <td>{p.boneRemovalMm} mm</td>
                    <td className="font-semibold text-primary">{p.procedure}</td>
                    <td>{p.veneerLengthMm} × {p.veneerWidthMm} mm</td>
                    <td>{p.widthRatioPercent}%{p.widthRatioPercent < 75 || p.widthRatioPercent > 85 ? <span className="block text-xs text-destructive">Fora de 75–85%</span> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Os valores apoiam a decisão do Dr. Esteves; radiografia ou tomografia confirmam a posição óssea antes da cirurgia. As medidas ficam só nesta página e não são enviadas.</p>
      </section>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild variant="outline" className={`bevel-button ${controlClass}`}><Link to="/clinica/avaliacao">Voltar à avaliação clínica</Link></Button>
      </div>
    </main>
  );
}
