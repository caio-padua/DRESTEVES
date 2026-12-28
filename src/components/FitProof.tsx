import { ClientOnly, Link } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useMemo } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { teethInPlan } from "@/lib/case-map";
import { useConfirmedCaseMap } from "@/lib/case-map-store";
import { useExamAccess } from "@/lib/exam-access";
import { scanPair } from "@/lib/exam-catalog";
import type { ClinicalExam } from "@/lib/exam-catalog";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { caseExams, fitViews, liftLabel, LIFT_MAX_MM, originLabels, readCase } from "@/lib/fit-case";
import type { FitCase, FitView } from "@/lib/fit-case";
import type { SceneState } from "./fit-proof/FitScene";
import { FitPlanSummary } from "./FitPlanSummary";

import { PaintNotice } from "./paint/PaintNotice";
import { useSavedPaint } from "./paint/painted-mouth";
import type { PaintedMouth } from "./paint/painted-mouth";

const FitScene = lazy(() => import("./fit-proof/FitScene"));
const SEAT_MS = 1500;
const MOUTH_MS = 1200;

function useGlide(set: (value: number) => void): (from: number, to: number, ms: number) => void {
  const frame = useRef(0);
  useEffect((): (() => void) => (): void => { cancelAnimationFrame(frame.current); }, []);
  return useCallback((from: number, to: number, ms: number): void => {
    cancelAnimationFrame(frame.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(to);
      return;
    }
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / ms);
      set(from + (to - from) * (t * t * (3 - 2 * t)));
      if (t < 1) { frame.current = requestAnimationFrame(step); }
    };
    frame.current = requestAnimationFrame(step);
  }, [set]);
}

function Toggle({ on, label, change, disabled = false }: { on: boolean; label: string; change: () => void; disabled?: boolean }): ReactNode {
  return <button type="button" aria-pressed={on} disabled={disabled} className={on ? "pax-key pax-primary" : "pax-key"} onClick={change}>{label}</button>;
}

function CasePanel({ cases, chosen, choose, fitCase, piece, pick }: { cases: ReadonlyArray<ClinicalExam>; chosen: string | null; choose: (id: string | null) => void; fitCase: FitCase | null; piece: number; pick: (index: number) => void }): ReactNode {
  const map = useConfirmedCaseMap();
  const planned = map === null ? null : teethInPlan(map);
  const outside = (teeth: ReadonlyArray<number>): boolean => planned !== null && !teeth.some((t) => planned.includes(t));
  return (
    <aside className="grid min-w-0 content-start gap-4">
      <section className="pax-panel min-w-0">
        <h2 className="pax-plate">Caso</h2>
        <div className="mt-3 grid gap-2">
          <Toggle on={chosen === null} label="Só a boca" change={() => { choose(null); }} />
          {cases.map((item) => <Toggle key={item.id} on={chosen === item.id} label={item.title} change={() => { choose(item.id); }} />)}
        </div>
        {cases.length === 0 ? <p className="pax-hint mt-3">Nenhum caso guardado neste exame</p> : null}
      </section>
      {fitCase === null ? null : (
        <>
          <section className="pax-panel min-w-0" data-testid="case-summary">
            <h2 className="pax-plate">{fitCase.titulo}</h2>
            <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
              <dt className="pax-hint">Peça</dt><dd>{fitCase.subtitulo}</dd>
              <dt className="pax-hint">Origem</dt><dd>{fitCase.origem}</dd>
              <dt className="pax-hint">Data</dt><dd>{fitCase.data.split("-").toReversed().join("/")}</dd>
            </dl>
            {fitCase.pecas.length > 1 ? <div className="mt-3 grid grid-cols-5 gap-1" role="group" aria-label="Peça em foco">{fitCase.pecas.map((item, index) => <button key={item.no} type="button" aria-pressed={index === piece} aria-label={outside(item.dentes) ? `${item.rotulo} · fora do plano` : item.rotulo} className={`${index === piece ? "pax-key pax-primary px-1" : "pax-key px-1"} ${outside(item.dentes) ? "opacity-40" : ""}`} onClick={() => { pick(index); }}>{item.dentes.join("-")}</button>)}</div> : null}
            {map === null ? null : <p className="pax-hint mt-2" data-testid="proof-scope">Mapa do caso versão {map.versao} · {fitCase.pecas.filter((item) => outside(item.dentes)).length} peça(s) fora do plano · não entram em pacote</p>}
          </section>
          <section className="pax-panel min-w-0">
            <h2 className="pax-plate">Medidas</h2>
            <p className="pax-hint mt-3">Medido = resultado geométrico do exame, não validação clínica. Estimado e valor de exemplo não são medidas clínicas confirmadas.</p>
            <ul className="mt-3 grid gap-2 text-sm">
              {fitCase.medidas.map((item) => <li key={item.rotulo} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2"><span className="pax-hint">{item.rotulo}</span><span className="pax-hint">{originLabels[item.origem]}</span><strong className="col-span-2">{item.valor}</strong></li>)}
            </ul>
            <Link to="/clinica/configuracao" className="pax-key mt-3">Padrões de folga e contato</Link>
            <p className="pax-hint mt-2">Os padrões planejam novas peças; não reescrevem estas medidas.</p>
          </section>
          <section className="pax-panel min-w-0">
            <h2 className="pax-plate">Limites</h2>
            <ul className="mt-3 grid gap-1 text-sm">{fitCase.limites.map((item) => <li key={item}>• {item}</li>)}</ul>
          </section>
        </>
      )}
    </aside>
  );
}

function Workspace({ token }: { token: string }): ReactNode {
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const { data } = useSuspenseQuery({ queryKey: ["exams", token], queryFn: (): ReturnType<typeof list> => list({ data: { token } }) });
  const paint = useSavedPaint(token);
  const [doubt, setDoubt] = useState(true);
  const [mouth, setMouth] = useState<PaintedMouth | null>(null);
  const pair = scanPair(data.exams);
  const cases = caseExams(data.exams);
  const [chosen, setChosen] = useState<string | null>(cases[0]?.id ?? null);
  const load = async (id: string | undefined): Promise<ArrayBuffer | null> => {
    if (id === undefined) { return null; }
    const signed = await fileUrl({ data: { token, examId: id, download: false } });
    const response = await fetch(signed.url);
    if (!response.ok) { throw new Error("Não foi possível abrir o arquivo. Reabra o exame."); }
    return response.arrayBuffer();
  };
  const scans = useSuspenseQuery({
    queryKey: ["fit-scans", token, pair.upper?.id, pair.lower?.id],
    queryFn: async (): Promise<{ upper: ArrayBuffer | null; lower: ArrayBuffer | null }> => { const [upper, lower] = await Promise.all([load(pair.upper?.id), load(pair.lower?.id)]); return { upper, lower }; },
    staleTime: Infinity, gcTime: 0,
  });
  const loaded = useQuery({
    queryKey: ["fit-case", token, chosen],
    queryFn: async (): Promise<{ buffer: ArrayBuffer; fitCase: FitCase } | null> => { const buffer = await load(chosen ?? undefined); return buffer === null ? null : { buffer, fitCase: readCase(buffer) }; },
    staleTime: Infinity, gcTime: 0,
  });
  const map = useConfirmedCaseMap();
  const fitCase = useMemo((): FitCase | null => {
    const original = chosen === null ? null : (loaded.data?.fitCase ?? null);
    if (original === null || map === null) { return original; }
    const planned = teethInPlan(map);
    return { ...original, pecas: original.pecas.filter((piece): boolean => piece.dentes.every((fdi): boolean => planned.includes(fdi))) };
  }, [chosen, loaded.data, map]);
  const [lift, setLift] = useState(0);
  const [closed, setClosed] = useState(0);
  const [shut, setShut] = useState(false);
  const [line, setLine] = useState(true);
  const [cut, setCut] = useState(false);
  const [before, setBefore] = useState(false);
  const [view, setView] = useState<{ id: FitView; tick: number }>({ id: "arcada", tick: 0 });
  const [piece, setPiece] = useState(0);
  const [ready, setReady] = useState(false);
  const glideLift = useGlide(setLift);
  const glideMouth = useGlide(setClosed);
  const look = (id: FitView): void => { setView((current) => ({ id, tick: current.tick + 1 })); };
  const choose = (id: string | null): void => { setChosen(id); setPiece(0); setLift(0); setCut(false); setBefore(false); look(id === null ? "arcada" : "lado"); };
  const state: SceneState = { lift, closed, line, cut, before, view: view.id, viewTick: view.tick, piece };
  const hasCase = fitCase !== null && fitCase.pecas.length > 0;
  if (scans.data.upper === null && scans.data.lower === null) {
    return <p className="pax-panel">Envie as arcadas superior e inferior na central de exames.</p>;
  }
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <section className="pax-panel grid min-w-0 gap-3">
        <div className="relative h-[62vh] max-h-[46rem] min-h-80 overflow-hidden rounded-md" data-testid="fit-canvas">
          <Suspense fallback={<p role="status" className="p-3">Abrindo a arcada…</p>}>
            <FitScene upper={scans.data.upper} lower={scans.data.lower} caseBuffer={chosen === null ? null : (loaded.data?.buffer ?? null)} fitCase={fitCase} state={state} onPick={setPiece} onReady={setReady} paint={paint.status === "ready" ? paint.paint : null} doubt={doubt} onPainted={setMouth} />
          </Suspense>
          <p role="status" className="pax-well absolute left-2 top-2">{ready && !loaded.isFetching ? "Dentes separados · pronto" : "Separando dentes e gengiva…"}</p>
        </div>
        <PaintNotice state={paint} mouth={mouth === null ? null : { upper: mouth.upper ?? null, lower: mouth.lower ?? null }} doubt={doubt} onDoubt={setDoubt} />
        {loaded.error === null ? null : <p role="alert">{loaded.error.message}</p>}
        <div className="grid gap-2 sm:grid-cols-[5rem_minmax(0,1fr)] sm:items-center">
          <span className="pax-hint">Peça</span>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="pax-key" disabled={!hasCase || before} onClick={() => { glideLift(lift < 0.01 ? LIFT_MAX_MM : lift, 0, SEAT_MS); }}>Encaixar a peça</button>
            <input type="range" min={0} max={LIFT_MAX_MM} step={0.05} value={lift} disabled={!hasCase || before} aria-label="Altura da peça" className="w-44 accent-[var(--pax-gold)]" onChange={(event) => { setLift(Number(event.target.value)); }} />
            <output className="pax-well min-w-24" data-testid="lift">{hasCase ? liftLabel(lift) : "sem peça"}</output>
          </div>
          <span className="pax-hint">Boca</span>
          <div className="flex flex-wrap gap-2">
            <Toggle on={shut} label="Fechar a boca" change={() => { setShut(!shut); glideMouth(closed, shut ? 0 : 1, MOUTH_MS); }} />
            <Toggle on={line && hasCase && fitCase.linhas.length > 0} label="Linha cervical" disabled={!hasCase || fitCase.linhas.length === 0} change={() => { setLine(!line); }} />
            <Toggle on={cut} label="Ver por dentro" disabled={!hasCase || before} change={() => { setCut(!cut); look(cut ? "lado" : "corte"); }} />
            <Toggle on={before} label="Boca antes" disabled={!hasCase} change={() => { setBefore(!before); }} />
          </div>
          <span className="pax-hint">Vista</span>
          <div className="flex flex-wrap gap-2">
            {fitViews.map((item) => <Toggle key={item.id} on={view.id === item.id} label={item.label} change={() => { look(item.id); }} />)}
          </div>
        </div>
      </section>
      <CasePanel cases={cases} chosen={chosen} choose={choose} fitCase={fitCase} piece={piece} pick={(index) => { setPiece(index); look(view.id); }} />
    </div>
  );
}

function Gate(): ReactNode {
  const access = useExamAccess();
  if (!access.ready) { return <p role="status">Preparando acesso privado…</p>; }
  if (access.token === null) {
    return <section className="pax-panel mx-auto max-w-xl"><h2 className="pax-plate">Exame privado</h2><p className="my-3 text-sm">Abra o exame pela central para ver a boca do paciente.</p><Link to="/clinica/exames" className="pax-key pax-primary">Central de exames</Link></section>;
  }
  return <Suspense fallback={<p role="status">Carregando o exame privado…</p>}><Workspace token={access.token} /></Suspense>;
}

/** Presentation of the patient's own scanned mouth with a proposed piece seated on it.
 * @returns The fit-proof screen.
 */
export function FitProof(): ReactNode {
  return (
    <main className="pax-console min-h-screen p-4 sm:p-6">
      <div className="mx-auto grid max-w-[1500px] gap-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="pax-title">Prova na boca</h1>
          <Link to="/clinica/exames" className="pax-key"><ArrowLeft size={14} aria-hidden />Central de exames</Link>
        </header>
        <ClientOnly fallback={<p>Preparando a prova…</p>}><Gate /></ClientOnly>
        <FitPlanSummary />
      </div>
    </main>
  );
}
