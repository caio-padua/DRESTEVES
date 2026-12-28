import { lazy, Suspense, useCallback, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { archViews } from "@/lib/case-arch";
import type { ArchView } from "@/lib/case-arch";
import { startFromExam } from "@/lib/case-map";
import type { CaseDraft, ExamTeeth } from "@/lib/case-map";
import { updateCaseDraft } from "@/lib/case-map-store";
import { scanPair } from "@/lib/exam-catalog";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import type { ArchTone } from "./RealArchScene";
import { PaintNotice } from "../paint/PaintNotice";
import { useSavedPaint } from "../paint/painted-mouth";
import type { PaintedMouth } from "../paint/painted-mouth";

const RealArchScene = lazy(() => import("./RealArchScene"));
type Scans = { upper: ArrayBuffer | null; lower: ArrayBuffer | null };
const count = (teeth: ReadonlyArray<number> | null): string => (teeth === null ? "sem arquivo" : String(teeth.length));

type Props = { token: string; draft: CaseDraft; selected: number | null; tone: (fdi: number) => ArchTone; onPick: (fdi: number) => void; model: (reason: string) => ReactNode };

/** The arch of the open exam: both scans, each separated tooth tappable. Falls back to the model arch, with its warning, only when the exam has no scan.
 * @param props Private access, the working copy, the selection, tooth colours and the model arch to fall back to.
 * @returns The exam arch with its view controls.
 */
export function ExamArch(props: Props): ReactNode {
  const { token, draft, selected, tone, onPick, model } = props;
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const exams = useQuery({ queryKey: ["exams", token], queryFn: () => list({ data: { token } }), retry: false });
  const pair = scanPair(exams.data?.exams ?? []);
  const exam = `${pair.upper?.id ?? "-"}|${pair.lower?.id ?? "-"}`;
  const has = pair.upper !== undefined || pair.lower !== undefined;
  const scans = useQuery({
    queryKey: ["fit-scans", token, pair.upper?.id, pair.lower?.id],
    enabled: has,
    queryFn: async (): Promise<Scans> => {
      const [upper, lower] = await Promise.all([load(pair.upper?.id), load(pair.lower?.id)]);
      return { upper, lower };
    },
    staleTime: Infinity, gcTime: 0, retry: false,
  });
  async function load(id: string | undefined): Promise<ArrayBuffer | null> {
    if (id === undefined) { return null; }
    const signed = await fileUrl({ data: { token, examId: id, download: false } });
    const response = await fetch(signed.url);
    if (!response.ok) { throw new Error("Não foi possível abrir o arquivo. Reabra o exame."); }
    return response.arrayBuffer();
  }
  const [view, setView] = useState<{ id: ArchView; tick: number }>({ id: "frente", tick: 0 });
  const [numbers, setNumbers] = useState(true);
  const [found, setFound] = useState<ExamTeeth | null>(null);
  const paint = useSavedPaint(token);
  const [doubt, setDoubt] = useState(true);
  const [mouth, setMouth] = useState<PaintedMouth | null>(null);
  const receive = useCallback((next: ExamTeeth | null): void => {
    setFound(next);
    if (next !== null) { updateCaseDraft((d) => startFromExam(d, exam, next)); }
  }, [exam]);

  if (exams.isPending || (has && scans.isPending)) { return <p role="status" className="pax-stage grid h-[62vh] max-h-[46rem] min-h-80 place-items-center">Abrindo a arcada do exame…</p>; }
  if (exams.isError || scans.isError) { return model("Exame indisponível: arcada de modelo. Reabra o exame pela Central para planejar na arcada real."); }
  if (!has || scans.data === undefined) { return model("Este exame não tem arcada escaneada: arcada de modelo. Envie as arcadas na Central para planejar na arcada real."); }
  return (
    <div className="grid gap-2">
      <div className="relative h-[62vh] max-h-[46rem] min-h-80 touch-none overflow-hidden rounded-md" data-testid="case-arch" data-arch="exame">
        <Suspense fallback={<p role="status" className="p-3">Abrindo a arcada do exame…</p>}>
          <RealArchScene upper={scans.data.upper} lower={scans.data.lower} view={view.id} tick={view.tick} numbers={numbers} selected={selected} tone={tone} onPick={onPick} onFound={receive} paint={paint.status === "ready" ? paint.paint : null} doubt={doubt} onPainted={setMouth} />
        </Suspense>
        <p role="status" className="pax-well absolute left-2 top-2" data-testid="exam-arch-status">{found === null ? "Separando dentes e gengiva…" : "Arcada do exame · toque num dente"}</p>
      </div>
      <PaintNotice state={paint} mouth={mouth} doubt={doubt} onDoubt={setDoubt} />
      {found === null ? null : <p className="text-sm" data-testid="exam-teeth">Dentes clicáveis · em cima {count(found.upper)} · embaixo {count(found.lower)}</p>}
      {draft.examStart !== null && draft.examStart !== exam ? <p role="alert" className="pax-well pax-stack border-[#ffb454] p-2 text-sm">Este mapa começou em outro exame · use Novo mapa para partir deste</p> : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Vista da arcada">
        {archViews.map((item) => <button key={item.id} type="button" aria-pressed={view.id === item.id} className={view.id === item.id ? "pax-key pax-primary" : "pax-key"} onClick={() => { setView((v) => ({ id: item.id, tick: v.tick + 1 })); }}>{item.label}</button>)}
        <button type="button" aria-pressed={numbers} className={numbers ? "pax-key pax-primary" : "pax-key"} onClick={() => { setNumbers(!numbers); }}>Números</button>
      </div>
      <p className="pax-hint">Arraste para girar · role ou afaste dois dedos para aproximar</p>
    </div>
  );
}
