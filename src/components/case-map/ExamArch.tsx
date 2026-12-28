import { useCallback, useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { startFromExam } from "@/lib/case-map";
import { splitExams } from "@/lib/arch-split";
import type { CaseDraft } from "@/lib/case-map";
import type { ToothVote } from "@/lib/cervical-vote";
import { updateCaseDraft } from "@/lib/case-map-store";
import { scanPair } from "@/lib/exam-catalog";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { SharedArch } from "../odontogram/SharedArch";
import type { ArchTeeth } from "../odontogram/SharedArch";
import { useExamMouth } from "../paint/exam-mouth";
import { PaintNotice } from "../paint/PaintNotice";
import { useSavedPaint } from "../paint/painted-mouth";

const none: ReadonlyArray<string> = [];

type Props = { token: string; draft: CaseDraft; selected: number | null; onPick: (fdi: number) => void; model: (reason: string) => ReactNode; onVotes: (votes: ReadonlyMap<number, ToothVote>) => void };

/** The arch of the open exam, drawn by the same arch as the Odontograma; the cervical vote is worked out beside it. Falls back to the model arch, with its warning, only when the exam has no scan.
 * @param props Private access, the working copy, the selection and the model arch to fall back to.
 * @returns The exam arch with its view controls.
 */
export function ExamArch(props: Props): ReactNode {
  const { token, draft, selected, onPick, model, onVotes } = props;
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const exams = useQuery({ queryKey: ["exams", token], queryFn: () => list({ data: { token } }), retry: false });
  const pair = scanPair(exams.data?.exams ?? []);
  const exam = `${pair.upper?.id ?? "-"}|${pair.lower?.id ?? "-"}`;
  const has = pair.upper !== undefined || pair.lower !== undefined;
  const referenceIds = (exams.data?.exams === undefined ? [] : splitExams(exams.data.exams)).map((e) => e.id).join(",");
  const references = useMemo((): ReadonlyArray<string> => (referenceIds === "" ? none : referenceIds.split(",")), [referenceIds]);
  const load = useCallback(async (id: string): Promise<ArrayBuffer> => {
    const signed = await fileUrl({ data: { token, examId: id, download: false } });
    const response = await fetch(signed.url);
    if (!response.ok) { throw new Error("Não foi possível abrir o arquivo. Reabra o exame."); }
    return response.arrayBuffer();
  }, [fileUrl, token]);
  const paint = useSavedPaint(token);
  const files = useMemo(() => ({ upper: exams.isSuccess ? pair.upper?.id : undefined, lower: exams.isSuccess ? pair.lower?.id : undefined, references }), [exams.isSuccess, pair.upper?.id, pair.lower?.id, references]);
  const mouth = useExamMouth(files, paint, load);
  const ready = mouth.status === "ready" && has ? mouth : null;
  useEffect((): void => {
    if (ready === null) { return; }
    onVotes(new Map([...(ready.upper?.votes ?? []), ...(ready.lower?.votes ?? [])].map((vote) => [vote.tooth, vote])));
  }, [ready, onVotes]);
  // The map starts from the teeth the shown arch separated, so screen and plan never disagree.
  const onTeeth = useCallback((teeth: ArchTeeth): void => { updateCaseDraft((d) => startFromExam(d, exam, teeth)); }, [exam]);

  if (exams.isPending) { return <p role="status" className="pax-stage grid h-[62vh] max-h-[46rem] min-h-80 place-items-center">Abrindo a arcada do exame…</p>; }
  if (exams.isError) { return model("Exame indisponível: arcada de modelo. Reabra o exame pela Central para planejar na arcada real."); }
  if (!has) { return model("Este exame não tem arcada escaneada: arcada de modelo. Envie as arcadas na Central para planejar na arcada real."); }
  const votes = ready === null ? [] : [...(ready.upper?.votes ?? []), ...(ready.lower?.votes ?? [])];
  const complete = votes.filter((vote) => vote.complete).length;
  return (
    <div className="grid gap-2">
      <SharedArch token={token} screen="Mapa do caso" selected={selected} onPick={onPick} onTeeth={onTeeth} />
      <PaintNotice state={paint} mouth={ready} />
      <p className="text-sm" data-testid="cervical-summary">{mouth.status === "error" ? "Cervical por voto · não foi possível calcular · reabra o exame" : ready === null ? "Cervical por voto · calculando ao lado da arcada…" : `Cervical por voto · ${String(complete)} de ${String(votes.length)} dentes completos · ${String(draft.cervical.length)} conferidos`}</p>
      {draft.examStart !== null && draft.examStart !== exam ? <p role="alert" className="pax-well pax-stack border-[#ffb454] p-2 text-sm">Este mapa começou em outro exame · use Novo mapa para partir deste</p> : null}
    </div>
  );
}
