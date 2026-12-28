import { Fragment } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useExamAccess } from "@/lib/exam-access";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { jawTrend, readReconstruction, reconstructionExams, trendLabels } from "@/lib/reconstruction-log";
import type { Reconstruction, Trend } from "@/lib/reconstruction-log";

const SHOWN = 40;
const jawNames = { upper: "De cima", lower: "De baixo" } as const;
const tone: Readonly<Record<Trend, string>> = { primeiro: "pax-hint", igual: "pax-hint", melhorou: "font-semibold text-primary", piorou: "font-semibold text-destructive", misto: "font-semibold" };
const when = (iso: string): string => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

function History({ token }: { token: string }): ReactNode {
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const records = useQuery({
    queryKey: ["reconstructions", token],
    retry: false,
    queryFn: async (): Promise<Array<Reconstruction>> => {
      const { exams } = await list({ data: { token } });
      const read = await Promise.all(reconstructionExams(exams).slice(0, SHOWN).map(async (exam): Promise<Reconstruction | null> => {
        const signed = await fileUrl({ data: { token, examId: exam.id, download: false } });
        const response = await fetch(signed.url);
        return response.ok ? readReconstruction(await response.text()) : null;
      }));
      return read.filter((item): item is Reconstruction => item !== null).toSorted((a, b) => b.feitoEm.localeCompare(a.feitoEm));
    },
  });
  if (records.isPending) { return <p role="status" className="pax-hint mt-3">Lendo os registros do exame…</p>; }
  if (records.isError) { return <p role="alert" className="mt-3">Não foi possível ler os registros. Reabra o exame.</p>; }
  if (records.data.length === 0) { return <p className="pax-hint mt-3">Nenhuma reconstrução gravada ainda · abra o Odontograma ou o Mapa do caso com o exame aberto</p>; }
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[46rem] text-left text-sm" data-testid="reconstruction-history">
        <thead><tr><th scope="col">Data</th><th scope="col">Tela</th><th scope="col">Arcada</th><th scope="col">Dentes</th><th scope="col">Preenchidos</th><th scope="col">Nota</th><th scope="col">Conferência</th><th scope="col">Pendências</th><th scope="col">Contra a anterior</th></tr></thead>
        <tbody>{records.data.map((item, index) => (
          <Fragment key={item.feitoEm}>
            {item.arcadas.map((row) => {
              // The record before this one that has the same arch.
              const before = records.data.slice(index + 1).flatMap((older) => older.arcadas).find((older) => older.arcada === row.arcada);
              const trend = jawTrend(before, row);
              return (
                <tr key={row.arcada}>
                  <th scope="row">{when(item.feitoEm)}</th><td>{item.tela}</td><td>{jawNames[row.arcada]}</td><td>{row.dentes.length}</td><td>{row.preenchidos}</td><td>{row.nota}</td>
                  <td>{row.aprovada ? "Aprovada" : "Revisar"}</td><td title={row.pendencias.join(" · ")}>{row.pendencias.length}</td><td className={tone[trend]}>{trendLabels[trend]}</td>
                </tr>
              );
            })}
          </Fragment>
        ))}</tbody>
      </table>
    </div>
  );
}

/** Dated records of every reconstruction of the open exam's arch, newest first, each compared with the one before.
 * @returns The history panel.
 */
export function ReconstructionHistory(): ReactNode {
  const access = useExamAccess();
  return (
    <section className="pax-panel min-w-0">
      <h2 className="pax-plate">Reconstruções da arcada · por data</h2>
      <ul className="pax-list mt-3">
        <li>Gravado sozinho a cada reconstrução com resultado novo, e uma vez por dia</li>
        <li>Guardado no espaço privado do exame · provisório, até o PaxMed</li>
      </ul>
      {access.ready ? (access.token === null ? <p className="pax-hint mt-3">Abra o exame para ver o histórico da sua arcada</p> : <History token={access.token} />) : <p role="status" className="pax-hint mt-3">Preparando acesso privado…</p>}
    </section>
  );
}
