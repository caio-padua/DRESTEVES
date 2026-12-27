import { ClientOnly, Link } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { MATCH_OVERLAP, readSplit, splitExams, splitViews, SPREAD_MAX_MM } from "@/lib/arch-split";
import type { SplitReference, SplitView } from "@/lib/arch-split";
import { useExamAccess } from "@/lib/exam-access";
import { scanPair } from "@/lib/exam-catalog";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import type { SimJaw } from "@/lib/scan-simulation";
import type { SplitInfo, SplitSource, SplitState } from "./arch-split/SplitStage";

const SplitStage = lazy(() => import("./arch-split/SplitStage"));
const jawNames: Readonly<Record<SimJaw, string>> = { upper: "Arcada de cima", lower: "Arcada de baixo" };
const mm2 = (value: number): string => `${Math.round(value).toLocaleString("pt-BR")} mm²`;
const date = (iso: string): string => iso.split("-").toReversed().join("/");

type Loaded = { buffer: ArrayBuffer; reference: SplitReference | null; refused: number };

async function sha256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest), (byte): string => byte.toString(16).padStart(2, "0")).join("");
}

function Toggle({ on, label, change, disabled = false }: { on: boolean; label: string; change: () => void; disabled?: boolean }): ReactNode {
  return <button type="button" aria-pressed={on} disabled={disabled} className={on ? "pax-key pax-primary" : "pax-key"} onClick={change}>{label}</button>;
}

function Result({ jaw, info, source, reference }: { jaw: SimJaw; info: SplitInfo | null; source: SplitSource; reference: SplitReference | null }): ReactNode {
  if (info === null) {
    return <section className="pax-panel min-w-0"><h2 className="pax-plate">Resultado</h2><p role="status" className="pax-hint mt-3">Separando dentes e gengiva…</p></section>;
  }
  const outside = source === "reference" && reference !== null;
  const notes = outside ? reference.avisos : [...info.issues, ...info.review.map((tooth) => `Dente ${String(tooth)} · conferir número e divisa`)];
  const teeth = outside ? new Set(reference.labels).size - 1 : info.teeth.length;
  return (
    <section className="pax-panel min-w-0" data-testid="split-result">
      <h2 className="pax-plate">Resultado</h2>
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        <dt className="pax-hint">Arcada</dt><dd>{jawNames[jaw]}</dd>
        <dt className="pax-hint">Dentes</dt><dd data-testid="tooth-count">{teeth}</dd>
        {outside ? <><dt className="pax-hint">Origem</dt><dd>{reference.origem}</dd><dt className="pax-hint">Data</dt><dd>{date(reference.data)}</dd></> : <><dt className="pax-hint">Nota</dt><dd>{Math.round(info.score)} de 100</dd><dt className="pax-hint">Tempo</dt><dd>{info.seconds.toFixed(0)} s neste aparelho</dd></>}
      </dl>
      <p className={notes.length === 0 ? "pax-well mt-3" : "pax-well mt-3 border-[#ffb454]"} data-testid="split-status">{notes.length === 0 ? "Sem aviso" : "Conferir antes de seguir"}</p>
      {notes.length === 0 ? null : <ul className="mt-2 grid gap-1 text-sm">{notes.map((note) => <li key={note}>• {note}</li>)}</ul>}
      <p className="pax-hint mt-2">Sem aviso não é validação clínica</p>
    </section>
  );
}

function Comparison({ info, reference }: { info: SplitInfo | null; reference: SplitReference }): ReactNode {
  const found = info?.agreement ?? null;
  if (found === null) {
    return null;
  }
  return (
    <section className="pax-panel min-w-0" data-testid="split-comparison">
      <h2 className="pax-plate">Comparação</h2>
      <p className="pax-hint mt-3">Motor do sistema × {reference.titulo}</p>
      <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
        <dt className="pax-hint">Mesmo dente nas duas (≥ {MATCH_OVERLAP * 100}% em comum)</dt><dd data-testid="split-matched"><strong>{found.matched} de {found.teeth.length}</strong></dd>
        <dt className="pax-hint">Dente nas duas</dt><dd>{mm2(found.bothMm2)}</dd>
        <dt className="pax-hint">Dente só no motor</dt><dd>{mm2(found.engineOnlyMm2)}</dd>
        <dt className="pax-hint">Dente só na referência</dt><dd>{mm2(found.referenceOnlyMm2)}</dd>
      </dl>
      <div className="mt-3 grid grid-cols-4 gap-1 text-xs" role="list" aria-label="Área em comum por dente">
        {found.teeth.map((tooth) => <span key={tooth.tooth} role="listitem" className={tooth.overlap >= MATCH_OVERLAP ? "pax-well px-1" : "pax-well border-[#ffb454] px-1"}>{tooth.tooth} · {Math.round(tooth.overlap * 100)}%</span>)}
      </div>
      <p className="pax-hint mt-2">Medido neste escaneamento · não diz qual das duas está certa</p>
    </section>
  );
}

function Workspace({ token }: { token: string }): ReactNode {
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const { data } = useSuspenseQuery({ queryKey: ["exams", token], queryFn: (): ReturnType<typeof list> => list({ data: { token } }) });
  const pair = scanPair(data.exams);
  const stored = splitExams(data.exams);
  const fetchFile = async (id: string): Promise<Response> => {
    const signed = await fileUrl({ data: { token, examId: id, download: false } });
    const response = await fetch(signed.url);
    if (!response.ok) { throw new Error("Não foi possível abrir o arquivo. Reabra o exame."); }
    return response;
  };
  const scans = useSuspenseQuery({
    queryKey: ["split-scans", token, pair.upper?.id, pair.lower?.id, stored.map((e) => e.id).join(",")],
    queryFn: async (): Promise<Record<SimJaw, Loaded | null>> => {
      const references: Array<SplitReference | null> = await Promise.all(stored.map(async (exam) => {
        try { return readSplit(await (await fetchFile(exam.id)).text()); } catch { return null; }
      }));
      const open = async (jaw: SimJaw, id: string | undefined): Promise<Loaded | null> => {
        if (id === undefined) { return null; }
        const buffer = await (await fetchFile(id)).arrayBuffer();
        const hash = await sha256(buffer);
        const own = references.filter((r) => r !== null && r.arcada === jaw);
        // A reference belongs to one exact scan file: another file, even of the same mouth, is refused.
        const reference = own.find((r) => r !== null && r.sha256 === hash) ?? null;
        return { buffer, reference, refused: own.length - (reference === null ? 0 : 1) };
      };
      const [upper, lower] = await Promise.all([open("upper", pair.upper?.id), open("lower", pair.lower?.id)]);
      return { upper, lower };
    },
    staleTime: Infinity, gcTime: 0,
  });
  const [jaw, setJaw] = useState<SimJaw>(scans.data.lower === null ? "upper" : "lower");
  const [source, setSource] = useState<SplitSource>("engine");
  const [numbers, setNumbers] = useState(true);
  const [colours, setColours] = useState(true);
  const [line, setLine] = useState(false);
  const [spread, setSpread] = useState(0);
  const [view, setView] = useState<{ id: SplitView; tick: number }>({ id: "frente", tick: 0 });
  const [info, setInfo] = useState<SplitInfo | null>(null);
  const receive = useCallback((next: SplitInfo | null): void => { setInfo(next); }, []);
  const current = scans.data[jaw];
  if (current === null) {
    return <p className="pax-panel">Envie as arcadas superior e inferior na central de exames.</p>;
  }
  const reference = current.reference;
  const shownSource: SplitSource = reference === null ? "engine" : source;
  const state: SplitState = { numbers, colours, line, spread, view: view.id, tick: view.tick };
  const pick = (next: SimJaw): void => { setJaw(next); setInfo(null); setSpread(0); setView((v) => ({ id: "frente", tick: v.tick + 1 })); };
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="pax-panel grid min-w-0 content-start gap-3">
        <div className="relative h-[62vh] max-h-[46rem] min-h-80 overflow-hidden rounded-md" data-testid="split-canvas">
          <Suspense fallback={<p role="status" className="p-3">Abrindo a arcada…</p>}>
            <SplitStage key={jaw} buffer={current.buffer} jaw={jaw} reference={reference} source={shownSource} state={state} onInfo={receive} />
          </Suspense>
          <p role="status" className="pax-well absolute left-2 top-2">{info === null ? "Separando dentes e gengiva…" : shownSource === "engine" ? "Motor do sistema" : (reference?.titulo ?? "")}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-[5rem_minmax(0,1fr)] sm:items-center">
          <span className="pax-hint">Mostrar</span>
          <div className="flex flex-wrap items-center gap-2">
            <Toggle on={numbers} label="Números" change={() => { setNumbers(!numbers); }} />
            <Toggle on={colours} label="Dentes por cor" change={() => { setColours(!colours); }} />
            <Toggle on={line && spread < 0.05} label="Linha da gengiva" disabled={spread >= 0.05} change={() => { setLine(!line); }} />
          </div>
          <span className="pax-hint">Separar</span>
          <div className="flex flex-wrap items-center gap-2">
            <input type="range" min={0} max={SPREAD_MAX_MM} step={0.1} value={spread} aria-label="Afastar os dentes da gengiva" className="w-44 accent-[var(--pax-gold)]" onChange={(event) => { setSpread(Number(event.target.value)); }} />
            <output className="pax-well min-w-24" data-testid="spread">{spread < 0.05 ? "no lugar" : `${spread.toFixed(1).replace(".", ",")} mm`}</output>
          </div>
          <span className="pax-hint">Vista</span>
          <div className="flex flex-wrap gap-2">
            {splitViews.map((item) => <Toggle key={item.id} on={view.id === item.id} label={item.label} change={() => { setView((v) => ({ id: item.id, tick: v.tick + 1 })); }} />)}
          </div>
        </div>
      </section>
      <aside className="grid min-w-0 content-start gap-4">
        <section className="pax-panel min-w-0">
          <h2 className="pax-plate">Arcada</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Toggle on={jaw === "lower"} label="De baixo" disabled={scans.data.lower === null} change={() => { pick("lower"); }} />
            <Toggle on={jaw === "upper"} label="De cima" disabled={scans.data.upper === null} change={() => { pick("upper"); }} />
          </div>
          <h2 className="pax-plate mt-4">Separação</h2>
          <div className="mt-3 grid gap-2">
            <Toggle on={shownSource === "engine"} label="Motor do sistema" change={() => { setSource("engine"); }} />
            {reference === null ? null : <Toggle on={shownSource === "reference"} label={reference.titulo} change={() => { setSource("reference"); }} />}
          </div>
          {reference === null ? <p className="pax-hint mt-3">{current.refused > 0 ? "Referência guardada é de outro arquivo de escaneamento" : "Nenhuma referência guardada para esta arcada"}</p> : null}
        </section>
        <Result jaw={jaw} info={info} source={shownSource} reference={reference} />
        {reference === null ? null : <Comparison info={info} reference={reference} />}
        <section className="pax-panel min-w-0">
          <h2 className="pax-plate">Limites</h2>
          <ul className="mt-3 grid gap-1 text-sm">
            {(shownSource === "reference" && reference !== null ? reference.limites : ["Separação automática, sem clique nem foto", "Com aviso, uma pessoa confere antes de seguir", "Preparo, implante, aparelho e coroa metálica ainda não foram provados"]).map((item) => <li key={item}>• {item}</li>)}
          </ul>
        </section>
      </aside>
    </div>
  );
}

function Gate(): ReactNode {
  const access = useExamAccess();
  if (!access.ready) { return <p role="status">Preparando acesso privado…</p>; }
  if (access.token === null) {
    return <section className="pax-panel mx-auto max-w-xl"><h2 className="pax-plate">Exame privado</h2><p className="my-3 text-sm">Abra o exame pela central para ver a arcada do paciente.</p><Link to="/clinica/exames" className="pax-key pax-primary">Central de exames</Link></section>;
  }
  return <Suspense fallback={<p role="status">Carregando o exame privado…</p>}><Workspace token={access.token} /></Suspense>;
}

/** The patient's scanned arch with gum and each tooth separated, numbered and compared with a stored reference.
 * @returns The separated-arch screen.
 */
export function ArchSplit(): ReactNode {
  return (
    <main className="pax-console min-h-screen p-4 sm:p-6">
      <div className="mx-auto grid max-w-[1500px] gap-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="pax-title">Gengiva e dentes separados</h1>
          <Link to="/clinica/exames" className="pax-key"><ArrowLeft size={14} aria-hidden />Central de exames</Link>
        </header>
        <ClientOnly fallback={<p>Preparando a arcada…</p>}><Gate /></ClientOnly>
      </div>
    </main>
  );
}
