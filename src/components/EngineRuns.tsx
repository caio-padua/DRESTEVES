import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { crownFidelity, crownImplant, engineRuns, FIT_LIMIT_MM, lensMargin, lensSeat, runSummary, verdictLabels } from "@/lib/engine-runs";
import type { EngineRun, Verdict } from "@/lib/engine-runs";

const mm = (value: number): string => value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const jawNames: Readonly<Record<EngineRun["arcadas"][number]["arcada"], string>> = { upper: "Superior", lower: "Inferior" };

function when(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
}

function Mark({ verdict }: { verdict: Verdict }): ReactNode {
  return <span className={verdict === "ok" ? "font-semibold text-primary" : verdict === "fora" ? "font-semibold text-destructive" : "pax-hint"}>{verdictLabels[verdict]}</span>;
}

function Totals({ run }: { run: EngineRun }): ReactNode {
  const s = runSummary(run);
  const rows: ReadonlyArray<readonly [string, string]> = [
    ["Dentes separados", `${String(s.dentes)} · ${String(s.solidosFechados)} sólidos fechados`],
    ["Arcadas aprovadas pela conferência", `${String(s.arcadasAprovadas)} de ${String(run.arcadas.length)}`],
    ["Lentes fechadas", `${String(s.lentesFechadas)} de ${String(s.lentes)} dentes`],
    [`Lentes assentadas até ${mm(FIT_LIMIT_MM)} mm`, `${String(s.lentesAssentadas)} de ${String(s.lentes)}`],
    ["Lentes na margem cervical", `${String(s.lentesNaMargem)} de ${String(s.lentes)}`],
    ["Coroas fechadas", `${String(s.coroasFechadas)} de ${String(s.coroas)}`],
    [`Coroas fiéis ao escaneamento até ${mm(FIT_LIMIT_MM)} mm`, `${String(s.coroasFieis)} de ${String(s.coroas)}`],
    ["Coroas com corte de implante", `${String(s.coroasComImplante)} de ${String(s.coroas)}`],
  ];
  return <dl className="mt-3 grid grid-cols-[minmax(0,20rem)_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm" data-testid="run-totals">{rows.map(([label, value]) => <div key={label} className="contents"><dt className="pax-hint">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>;
}

function RunDetail({ run }: { run: EngineRun }): ReactNode {
  const file = `vistoria-${run.executadoEm.slice(0, 10)}.json`;
  return (
    <div className="grid min-w-0 gap-4">
      <section className="pax-panel min-w-0">
        <h2 className="pax-plate">Resultado · {when(run.executadoEm)}</h2>
        <Totals run={run} />
        <ul className="pax-list mt-3">
          <li>Código · revisão {run.revisao}</li>
          <li>Origem · escaneamento real do espaço privado</li>
          <li>Coroa sobre implante · peça de encaixe genérica de 2,4 mm</li>
          <li>Lente · gerada da coroa preenchida, sem ajuste do dentista</li>
        </ul>
        <a className="pax-key mt-3" download={file} href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(run, null, 2))}`}><Download size={14} aria-hidden />Baixar registro</a>
      </section>

      <section className="pax-panel min-w-0">
        <h2 className="pax-plate">Separação</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead><tr><th scope="col">Arcada</th><th scope="col">Triângulos</th><th scope="col">Dentes</th><th scope="col">Nota</th><th scope="col">Conferência</th><th scope="col">Pendência</th></tr></thead>
            <tbody>{run.arcadas.map((row) => (
              <tr key={row.arcada}><th scope="row">{jawNames[row.arcada]}</th><td>{row.triangulos.toLocaleString("pt-BR")}</td><td>{row.dentes.length}</td><td>{row.nota}</td><td><Mark verdict={row.aprovada ? "ok" : "fora"} /></td><td>{row.pendencias.length === 0 ? "Nenhuma" : row.pendencias.join(" · ")}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className="pax-panel min-w-0">
        <h2 className="pax-plate">Lente por dente</h2>
        <p className="pax-hint mt-3">Distância da face interna ao esmalte escaneado · metade dos pontos e 95% dos pontos</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[38rem] text-left text-sm">
            <thead><tr><th scope="col">Dente</th><th scope="col">Fechada</th><th scope="col">Metade</th><th scope="col">95%</th><th scope="col">Assentamento</th><th scope="col">Pior ponto da margem</th><th scope="col">Margem</th></tr></thead>
            <tbody>{run.lentes.map((row) => (
              <tr key={row.dente}><th scope="row">{row.dente}</th><td>{row.perfis.filter((p) => p.fechada).length} de {row.perfis.length}</td><td>{row.assentamento === null ? "—" : `${mm(row.assentamento.medianaMm)} mm`}</td><td>{row.assentamento === null ? "—" : `${mm(row.assentamento.p95Mm)} mm`}</td><td><Mark verdict={lensSeat(row)} /></td><td>{row.margem === null ? "—" : `${mm(row.margem.piorMm)} mm`}</td><td><Mark verdict={lensMargin(row)} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className="pax-panel min-w-0">
        <h2 className="pax-plate">Coroa por dente</h2>
        <p className="pax-hint mt-3">Distância do esmalte escaneado à coroa preenchida · acima da linha cervical</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[38rem] text-left text-sm">
            <thead><tr><th scope="col">Dente</th><th scope="col">Fechada</th><th scope="col">Volume</th><th scope="col">Metade</th><th scope="col">95%</th><th scope="col">Fidelidade</th><th scope="col">Corte de implante</th></tr></thead>
            <tbody>{run.coroas.map((row) => (
              <tr key={row.dente}><th scope="row">{row.dente}</th><td>{row.fechada ? "Sim" : "Não"}</td><td>{row.volumeMm3.toLocaleString("pt-BR")} mm³</td><td>{row.fidelidade === null ? "—" : `${mm(row.fidelidade.medianaMm)} mm`}</td><td>{row.fidelidade === null ? "—" : `${mm(row.fidelidade.p95Mm)} mm`}</td><td><Mark verdict={crownFidelity(row)} /></td><td><Mark verdict={crownImplant(row)} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** Dated record of every engine run on a real scan: separation, lens and crown, with what was and was not measured.
 * @returns The record screen.
 */
export function EngineRuns(): ReactNode {
  const [index, setIndex] = useState(0);
  const run = engineRuns[index];
  return (
    <main className="pax-console min-h-screen p-4 sm:p-6">
      <div className="mx-auto grid max-w-5xl gap-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="pax-title">Vistorias do motor</h1>
          <Link to="/clinica/exames" className="pax-key"><ArrowLeft size={14} aria-hidden />Central de exames</Link>
        </header>
        {run === undefined ? <p className="pax-panel">Nenhuma vistoria gravada.</p> : (
          <>
            <section className="pax-panel min-w-0">
              <h2 className="pax-plate">Registros</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {engineRuns.map((item, i) => <button key={item.executadoEm} type="button" aria-pressed={i === index} className={i === index ? "pax-key pax-primary" : "pax-key"} onClick={() => { setIndex(i); }}>{when(item.executadoEm)}</button>)}
              </div>
            </section>
            <RunDetail run={run} />
          </>
        )}
      </div>
    </main>
  );
}
