import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { crownFidelity, crownImplant, engineRuns, FIT_LIMIT_MM, lensMargin, lensSeat, runSummary, verdictLabels } from "@/lib/engine-runs";
import type { EngineRun, Verdict } from "@/lib/engine-runs";
import { CEMENT_RANGE_MM, engineComparisons, versionSummary } from "@/lib/engine-comparisons";
import type { EngineComparison } from "@/lib/engine-comparisons";
import { ReconstructionHistory } from "./ReconstructionHistory";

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

const situations = { ENCAIXA: "Encaixa", AJUSTA: "Ajusta", NAO_ENCAIXA: "Não encaixa", SEM_PROVA: "Sem prova" } as const;

function Comparison({ item }: { item: EngineComparison }): ReactNode {
  const file = `comparativo-versoes-${item.executadoEm.slice(0, 10)}.json`;
  const teeth = [...new Set(item.versoes.flatMap((v) => v.lentes.map((row) => row.dente)))];
  return (
    <section className="pax-panel min-w-0" data-testid="version-comparison">
      <h2 className="pax-plate">Versões comparadas · {when(item.executadoEm)}</h2>
      <ul className="pax-list mt-3">
        <li>Origem · escaneamento real do espaço privado</li>
        <li>{item.separacaoUsada}</li>
        <li>Perfil · {item.perfil}</li>
        <li>Espaço do cimento planejado · {mm(item.folgaPlanejadaMm)} mm · aceito de {mm(CEMENT_RANGE_MM[0])} a {mm(CEMENT_RANGE_MM[1])} mm</li>
        <li>Não recebidas · {item.naoRecebidas.join(" · ")}</li>
        <li>Fotos · {item.fotos.length} no espaço privado do exame</li>
      </ul>
      {item.limitacoes === undefined ? null : <ul className="pax-list mt-3">{item.limitacoes.map((note) => <li key={note}>{note}</li>)}</ul>}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead><tr><th scope="col">Versão</th><th scope="col">O que é</th><th scope="col">Construídas</th><th scope="col">Seguem o esmalte até {mm(FIT_LIMIT_MM)} mm</th><th scope="col">Com espaço de cimento</th><th scope="col">Prova de encaixe</th></tr></thead>
          <tbody>{item.versoes.map((v) => {
            const s = versionSummary(v);
            return <tr key={v.id}><th scope="row">{v.id}</th><td>{v.descricao}</td><td>{s.construidas} de {s.lentes}</td><td>{s.seguemEsmalte} de {s.lentes}</td><td>{s.comEspacoDeCimento} de {s.lentes}</td><td>{s.comProva ? `${String(s.encaixam)} de ${String(s.lentes)}` : "Não tem"}</td></tr>;
          })}</tbody>
        </table>
      </div>
      <p className="pax-hint mt-4">Face interna ao esmalte escaneado · valor central, por dente · régua independente da versão</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead><tr><th scope="col">Dente</th>{item.versoes.map((v) => <th key={v.id} scope="col">{v.id}</th>)}</tr></thead>
          <tbody>{teeth.map((tooth) => (
            <tr key={tooth}><th scope="row">{tooth}</th>{item.versoes.map((v) => {
              const row = v.lentes.find((entry) => entry.dente === tooth);
              if (row === undefined) { return <td key={v.id} className="pax-hint">Não se aplica</td>; }
              if (!row.construida || row.internaP50Mm === null) { return <td key={v.id} className="font-semibold text-destructive" title={row.motivo ?? undefined}>Não construída</td>; }
              return <td key={v.id} title={row.motivo ?? undefined}>{mm(row.internaP50Mm)} mm{row.situacao === null ? "" : ` · ${situations[row.situacao]}`}</td>;
            })}</tr>
          ))}</tbody>
        </table>
      </div>
      <p className="pax-hint mt-4">Coroa do R9 copiada do outro lado · distância da parte copiada ao dente real</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead><tr><th scope="col">Dente</th><th scope="col">Origem</th><th scope="col">Copiado</th><th scope="col">Largura mudou</th><th scope="col">Metade</th><th scope="col">95%</th><th scope="col">Situação</th></tr></thead>
          <tbody>{item.coroasR9.map((row) => "erro" in row
            ? <tr key={row.dente}><th scope="row">{row.dente}</th><td colSpan={6}>{row.erro}</td></tr>
            : <tr key={row.dente}><th scope="row">{row.dente}</th><td>{row.deQue}</td><td>{row.copiadoPct}%</td><td>{row.esticouLarguraPct.toLocaleString("pt-BR")}%</td><td>{row.copiadaP50Mm === null ? "—" : `${mm(row.copiadaP50Mm)} mm`}</td><td>{row.copiadaP95Mm === null ? "—" : `${mm(row.copiadaP95Mm)} mm`}</td><td>{row.situacao === "REVER" ? "Rever" : "Para ajuste"}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="pax-hint mt-4">Separação do R7.1 só com um ponto por dente, sem fotos pintadas</p>
      <ul className="pax-list mt-2">{item.separacaoR7.map((row) => <li key={row.arcada}>{jawNames[row.arcada]} · {row.dentesEncontrados} dentes · área de dente {row.areaDenteR7Mm2.toLocaleString("pt-BR")} mm² contra {row.areaDenteLovableMm2.toLocaleString("pt-BR")} mm² · concorda em dente ou gengiva em {row.concordaDenteOuGengivaPct.toLocaleString("pt-BR")}% da superfície</li>)}</ul>
      <a className="pax-key mt-3" download={file} href={`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(item, null, 2))}`}><Download size={14} aria-hidden />Baixar comparação</a>
    </section>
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
        <ReconstructionHistory />
        {engineComparisons.map((item) => <Comparison key={item.executadoEm} item={item} />)}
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
