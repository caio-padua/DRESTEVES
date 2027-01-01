import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { lensProposalSchema } from "@/lib/lens-proposal";
import type { LensProposalRecord } from "@/lib/lens-proposal";

type Props = { token: string; jaw: "upper" | "lower"; ready: boolean; onOpen: (record: LensProposalRecord) => void };

/** Dated proposals of the open private exam. Loads one only when the dentist asks for it.
 * @param props Private access, the chosen arch and what to do with the stored proposal.
 * @returns List of stored proposals.
 */
export function ProposalHistory(props: Props): ReactNode {
  const { token, jaw, ready, onOpen } = props;
  const opened = useRef(new Set<string>());
  const list = useServerFn(listExams);
  const url = useServerFn(examFileUrl);
  const exams = useQuery({ queryKey: ["exams", token], queryFn: () => list({ data: { token } }), retry: false });
  const prefix = `proposta-lentes-${jaw === "upper" ? "superior" : "inferior"}-`;
  const records = (exams.data?.exams ?? []).filter((exam): boolean => exam.category === "report" && (exam.file_name?.startsWith(prefix) ?? false)).toSorted((a, b): number => b.created_at.localeCompare(a.created_at));
  const open = useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const signed = await url({ data: { token, examId: id, download: false } });
      const response = await fetch(signed.url);
      if (!response.ok) { throw new Error("Não foi possível abrir o arquivo."); }
      const parsed = lensProposalSchema.safeParse(await response.json());
      if (!parsed.success) { throw new Error("O arquivo não é uma proposta de lentes."); }
      onOpen(parsed.data);
    },
  });
  const latest = records[0]?.id;
  const openNow = open.mutate;
  // The newest stored proposal of each arch opens by itself once, so the screen starts on what was decided last.
  useEffect((): void => {
    if (ready && latest !== undefined && !opened.current.has(jaw)) { opened.current.add(jaw); openNow(latest); }
  }, [ready, latest, jaw, openNow]);
  return (
    <section className="pax-panel grid gap-2" aria-label="Propostas gravadas">
      <div className="pax-head"><h2 className="pax-plate">Propostas gravadas por data</h2><span className="pax-hint">Espaço privado do exame · {jaw === "upper" ? "arcada de cima" : "arcada de baixo"}</span></div>
      {exams.isPending ? <p role="status">Lendo o histórico…</p> : null}
      {exams.isError ? <p role="alert">Não foi possível ler o histórico · reabra o exame</p> : null}
      {records.length === 0 && exams.isSuccess ? <p className="pax-hint">Nenhuma proposta gravada nesta arcada</p> : null}
      {open.isError ? <p role="alert">Não foi possível abrir esta proposta · reabra o exame</p> : null}
      <ul className="grid gap-2">{records.map((exam) => <li key={exam.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-foreground/10 pt-2"><span className="min-w-0 text-sm">{new Date(exam.created_at).toLocaleString("pt-BR")} · {exam.notes}</span><button type="button" className="pax-key" disabled={open.isPending} onClick={(): void => { open.mutate(exam.id); }}>Abrir proposta</button></li>)}</ul>
      <p className="pax-hint">A mais recente abre sozinha · abrir repõe escolhas e limites · os desenhos são recalculados na arcada aberta de hoje</p>
    </section>
  );
}
