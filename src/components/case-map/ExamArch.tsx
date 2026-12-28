import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { archViews } from "@/lib/case-arch";
import type { ArchView } from "@/lib/case-arch";
import { startFromExam } from "@/lib/case-map";
import { splitExams } from "@/lib/arch-split";
import type { CaseDraft } from "@/lib/case-map";
import type { ToothVote } from "@/lib/cervical-vote";
import { updateCaseDraft } from "@/lib/case-map-store";
import { scanPair } from "@/lib/exam-catalog";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import type { ArchTone } from "./RealArchScene";
import { useExamMouth } from "../paint/exam-mouth";
import type { MouthJaw } from "../paint/exam-mouth";
import { PaintNotice } from "../paint/PaintNotice";
import { useSavedPaint } from "../paint/painted-mouth";

const RealArchScene = lazy(() => import("./RealArchScene"));
const teethOf = (jaw: MouthJaw | null): Array<number> | null => (jaw === null ? null : jaw.compiled.parts.flatMap((part) => (part.label >= 11 && part.label <= 48 ? [part.label] : [])));
const count = (teeth: ReadonlyArray<number> | null): string => (teeth === null ? "sem arquivo" : String(teeth.length));
const none: ReadonlyArray<string> = [];

type Props = { token: string; draft: CaseDraft; selected: number | null; tone: (fdi: number) => ArchTone; onPick: (fdi: number) => void; model: (reason: string) => ReactNode; onVotes: (votes: ReadonlyMap<number, ToothVote>) => void };

/** The arch of the open exam: both scans, each separated tooth tappable. Falls back to the model arch, with its warning, only when the exam has no scan.
 * @param props Private access, the working copy, the selection, tooth colours and the model arch to fall back to.
 * @returns The exam arch with its view controls.
 */
export function ExamArch(props: Props): ReactNode {
  const { token, draft, selected, tone, onPick, model, onVotes } = props;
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
  const [view, setView] = useState<{ id: ArchView; tick: number }>({ id: "frente", tick: 0 });
  const [numbers, setNumbers] = useState(true);
  const [doubt, setDoubt] = useState(true);
  const ready = mouth.status === "ready" && has ? mouth : null;
  useEffect((): void => {
    if (ready === null) { return; }
    updateCaseDraft((d) => startFromExam(d, exam, { upper: teethOf(ready.upper), lower: teethOf(ready.lower) }));
    onVotes(new Map([...(ready.upper?.votes ?? []), ...(ready.lower?.votes ?? [])].map((vote) => [vote.tooth, vote])));
  }, [ready, exam, onVotes]);

  if (exams.isPending) { return <p role="status" className="pax-stage grid h-[62vh] max-h-[46rem] min-h-80 place-items-center">Abrindo a arcada do exame…</p>; }
  if (exams.isError || mouth.status === "error") { return model("Exame indisponível: arcada de modelo. Reabra o exame pela Central para planejar na arcada real."); }
  if (!has) { return model("Este exame não tem arcada escaneada: arcada de modelo. Envie as arcadas na Central para planejar na arcada real."); }
  if (ready === null) { return <p role="status" className="pax-stage grid h-[62vh] max-h-[46rem] min-h-80 place-items-center" data-testid="exam-arch-status">{mouth.status === "loading" ? mouth.step : "Abrindo a arcada do exame…"}</p>; }
  const votes = [...(ready.upper?.votes ?? []), ...(ready.lower?.votes ?? [])];
  const complete = votes.filter((vote) => vote.complete).length;
  const checked = draft.cervical.length;
  return (
    <div className="grid gap-2">
      <div className="relative h-[62vh] max-h-[46rem] min-h-80 touch-none overflow-hidden rounded-md" data-testid="case-arch" data-arch="exame">
        <Suspense fallback={<p role="status" className="p-3">Abrindo a arcada do exame…</p>}>
          <RealArchScene upper={ready.upper} lower={ready.lower} set={ready.set} view={view.id} tick={view.tick} numbers={numbers} selected={selected} tone={tone} onPick={onPick} doubt={doubt} />
        </Suspense>
        <p role="status" className="pax-well absolute left-2 top-2" data-testid="exam-arch-status">Arcada do exame · toque num dente</p>
      </div>
      <PaintNotice state={paint} mouth={ready} doubt={doubt} onDoubt={setDoubt} />
      <p className="text-sm" data-testid="exam-teeth">Dentes clicáveis · em cima {count(teethOf(ready.upper))} · embaixo {count(teethOf(ready.lower))}</p>
      <p className="text-sm" data-testid="cervical-summary">Cervical por voto · {String(complete)} de {String(votes.length)} dentes completos · {String(checked)} conferidos · aberta em {ready.seconds.toFixed(1).replace(".", ",")} s{ready.cached ? " · do cache deste aparelho" : " · calculada agora"}</p>
      {draft.examStart !== null && draft.examStart !== exam ? <p role="alert" className="pax-well pax-stack border-[#ffb454] p-2 text-sm">Este mapa começou em outro exame · use Novo mapa para partir deste</p> : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Vista da arcada">
        {archViews.map((item) => <button key={item.id} type="button" aria-pressed={view.id === item.id} className={view.id === item.id ? "pax-key pax-primary" : "pax-key"} onClick={() => { setView((v) => ({ id: item.id, tick: v.tick + 1 })); }}>{item.label}</button>)}
        <button type="button" aria-pressed={numbers} className={numbers ? "pax-key pax-primary" : "pax-key"} onClick={() => { setNumbers(!numbers); }}>Números</button>
      </div>
      <p className="pax-hint">Arraste para girar · role ou afaste dois dedos para aproximar</p>
    </div>
  );
}
