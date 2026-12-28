import { ClientOnly, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, Lock, LockKeyholeOpen, LockOpen } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type ArchSceneComponent from "@/components/odontogram/ArchScene";
import { ResultBar } from "@/components/ResultBar";
import { supabase } from "@/integrations/supabase/client";
import { allowedDecisions, applyPatientReport, clearCervical, confirmCervical, hasTestCheck, assembleBridges, confirmEstimated, confirmReported, draftIssues, fromCaseMap, keepAndComplete, lockAll, lockItems, lockModes, pieceKind, referenceTeeth, replaceAllLenses, setDecision, setLock, setState, teethInPlan, readCaseMap, toCaseMap, toothOf, toothStates } from "@/lib/case-map";
import type { CaseDraft, CaseMap as CaseMapContract, CaseTooth, LockDefault, LockItem, LockMode, PatientReport } from "@/lib/case-map";
import { caseTotals } from "@/lib/case-map-quote";
import type { CaseTotals } from "@/lib/case-map-quote";
import { clearPatientReport, confirmCaseMap, openCaseMap, readPatientReport, resetCaseMap, setCaseChoice, updateCaseDraft, useCaseMapState } from "@/lib/case-map-store";
import { useExamAccess } from "@/lib/exam-access";
import { examFileUrl, finishExamUpload, listExams, prepareExamUpload } from "@/lib/exams.functions";
import { usePricingConfig } from "@/lib/pricing-config";
import { crownMaterials, lensMaterials, lensShades } from "@/lib/treatment-catalog";
import { brl } from "@/lib/treatment-quote";
import { decisionLabels, lockHints, lockItemLabels, lockLabels, planLegend, stateLabels, toothColor } from "./legend";
import { ExamArch } from "./ExamArch";
import type { ArchTone } from "./RealArchScene";
import type { ToothVote, VoteSource } from "@/lib/cervical-vote";
import { ToothPad } from "./ToothPad";
import type { PadTone } from "./ToothPad";

const ArchScene = lazy((): Promise<{ default: typeof ArchSceneComponent }> => import("@/components/odontogram/ArchScene"));
const mapFile = /^mapa-do-caso-v(\d+)\.json$/u;
const lockIcons: Record<LockMode, ReactNode> = { fechado: <Lock size={14} aria-hidden />, parcial: <LockKeyholeOpen size={14} aria-hidden />, delegado: <LockOpen size={14} aria-hidden /> };
const day = (iso: string): string => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    const update = (): void => { setReduced(q.matches); };
    update();
    q.addEventListener("change", update);
    return (): void => { q.removeEventListener("change", update); };
  }, []);
  return reduced;
}

function sameAsConfirmed(draft: CaseDraft, confirmed: CaseMapContract | null): boolean {
  return confirmed !== null && JSON.stringify(toCaseMap(draft, confirmed).dentes) === JSON.stringify(confirmed.dentes) && JSON.stringify(draft.cervical) === JSON.stringify(confirmed.cervicalConferida ?? []);
}

function saveFile(name: string, map: CaseMapContract): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(map, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => { URL.revokeObjectURL(url); }, 30_000);
}

function Arch({ draft, selected, onPick, reason }: { draft: CaseDraft; selected: number | null; onPick: (fdi: number) => void; reason: string }): ReactNode {
  const [open, setOpen] = useState(false);
  const [yaw, setYaw] = useState(0);
  const reduced = useReducedMotion();
  const [, setLandmark] = useState<string | null>(null);
  const loading = <p role="status" className="pax-hint">Preparando a arcada…</p>;
  return (
    <div>
      <div role="alert" data-testid="model-warning" className="pax-well pax-stack mb-2 border-2 border-[#ffb454] p-3">
        <p className="text-base font-semibold sm:text-lg">{reason}</p>
        <p className="mt-1 text-sm">Nada planejado ou conferido na arcada de modelo vale como teste.</p>
        <Link to="/clinica/exames" className="pax-key pax-primary mt-2">Central de exames</Link>
      </div>
      <div className="pax-stage h-[300px] touch-none sm:h-[380px]" data-testid="case-arch" data-arch="modelo">
        <ClientOnly fallback={loading}><Suspense fallback={loading}>
          <ArchScene open={open} xray={false} selected={null} reducedMotion={reduced} yaw={yaw} pitch={0} resetKey={0} landmarks={false} crownOpen={false} implants={{}}
            structures={{ gingiva: true, bone: false, sinus: false, nerves: false }}
            tint={(fdi) => { if (fdi === selected) { return "#fff3c4"; } const t = toothOf(draft, fdi); return t === undefined ? null : toothColor(t); }}
            dimmed={(fdi) => teethInPlan(draft).includes(fdi) ? false : fdi !== selected}
            extracted={draft.teeth.filter((t) => t.estadoAtual === "ausente" && t.decisao === "deixar_espaco").map((t) => t.fdi)}
            onToggleMouth={() => { setOpen(!open); }} onSelect={(fdi) => { if (fdi !== null) { onPick(fdi); } }} onHoverLandmark={setLandmark} />
        </Suspense></ClientOnly>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="pax-key pax-mini" onClick={() => { setYaw(yaw - 25); }}>Girar à esquerda</button>
        <button type="button" className="pax-key pax-mini" onClick={() => { setYaw(0); }}>Frente</button>
        <button type="button" className="pax-key pax-mini" onClick={() => { setYaw(yaw + 25); }}>Girar à direita</button>
        <button type="button" className="pax-key pax-mini" aria-pressed={open} onClick={() => { setOpen(!open); }}>{open ? "Fechar a boca" : "Abrir a boca"}</button>
      </div>
    </div>
  );
}

function LockEditor({ tooth, change, applyAll }: { tooth: CaseTooth; change: (lock: LockDefault) => void; applyAll: (lock: LockDefault) => void }): ReactNode {
  if (pieceKind(tooth.decisao) === null || tooth.trava === null) { return <p className="pax-hint">Sem peça de laboratório neste dente</p>; }
  const limits = tooth.limites ?? { toleranciaMm: 0.1, trancados: [] };
  const lock: LockDefault = { trava: tooth.trava, limites: limits };
  const toggle = (item: LockItem): void => { change({ ...lock, limites: { ...limits, trancados: limits.trancados.includes(item) ? limits.trancados.filter((x) => x !== item) : [...limits.trancados, item] } }); };
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-3 gap-1" role="group" aria-label="Trava do design">
        {lockModes.map((mode) => <button key={mode} type="button" aria-pressed={tooth.trava === mode} className={tooth.trava === mode ? "pax-key pax-primary px-1" : "pax-key px-1"} onClick={() => { change({ ...lock, trava: mode }); }}>{lockIcons[mode]}{lockLabels[mode]}</button>)}
      </div>
      <p className="pax-hint">{lockHints[tooth.trava]}</p>
      {tooth.trava === "parcial" ? (
        <>
          <label className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-2 text-xs">Tolerância do que fica solto (mm)
            <input type="number" min={0.01} max={2} step={0.01} className="pax-field text-right" value={limits.toleranciaMm} onChange={(e) => { change({ ...lock, limites: { ...limits, toleranciaMm: Number(e.target.value) } }); }} />
          </label>
          <fieldset className="grid grid-cols-2 gap-1 text-xs sm:grid-cols-3"><legend className="pax-label">Trancar</legend>
            {lockItems.map((item) => <label key={item} className="flex items-center gap-1.5"><input type="checkbox" checked={limits.trancados.includes(item)} onChange={() => { toggle(item); }} />{lockItemLabels[item]}</label>)}
          </fieldset>
        </>
      ) : null}
      <button type="button" className="pax-key pax-mini justify-self-start" onClick={() => { applyAll(lock); }}>Aplicar a todas</button>
    </div>
  );
}

const sourceNames: Readonly<Record<VoteSource, string>> = { pintura: "pintura", motor: "geometria", referencia: "referência R12" };
const mm = (value: number): string => value.toFixed(1).replace(".", ",");

// Proposed cervical line of one tooth and the dentist's check of it; only a checked tooth releases a laboratory package.
function CervicalCheckBox({ draft, fdi, vote }: { draft: CaseDraft; fdi: number; vote: ToothVote | undefined }): ReactNode {
  const [test, setTest] = useState(false);
  const check = draft.cervical.find((c) => c.fdi === fdi);
  return (
    <div data-testid="cervical-box">
      <p className="pax-label">Cervical de referência</p>
      {vote === undefined ? <p className="pax-hint">Sem leitura de cervical deste dente no exame aberto</p> : (
        <ul className="m-0 grid list-none gap-0.5 p-0 text-sm" data-testid="cervical-vote">
          <li><span className="pax-well pax-mini">ESTIMADO</span> {mm(vote.referenceMm)} mm por voto · fontes {vote.traced.map((source) => sourceNames[source]).join(", ")}</li>
          {vote.pairs.map((pair) => <li key={`${pair.a}-${pair.b}`} className="text-xs">{sourceNames[pair.a]} × {sourceNames[pair.b]} · distância mediana {pair.medianMm.toFixed(2).replace(".", ",")} mm em {String(pair.sectors)} de 96 setores · limite 0,25 mm</li>)}
          <li>{vote.uncertain.length === 0 ? "Nenhum trecho INCERTO" : <><span className="pax-well pax-mini border-[#ffb454]">INCERTO</span> {mm(vote.uncertainMm)} mm · em âmbar na arcada</>}</li>
        </ul>
      )}
      {check === undefined ? (
        <div className="mt-2 grid gap-1.5">
          <button type="button" className="pax-key pax-primary justify-self-start" disabled={vote === undefined} onClick={() => { updateCaseDraft((d) => confirmCervical(d, { fdi, por: "dentista", em: new Date().toISOString(), teste: test })); }}>Conferi a cervical deste dente</button>
          <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={test} onChange={() => { setTest(!test); }} />Conferência de TESTE · sai escrita no pacote e não é gravada no exame</label>
        </div>
      ) : (
        <div className="mt-2 grid gap-1.5 text-sm">
          <p role="status" data-testid="cervical-checked">{check.teste ? "Conferida · TESTE" : "Conferida"} · {check.por} · {day(check.em)}</p>
          <button type="button" className="pax-key pax-mini justify-self-start" onClick={() => { updateCaseDraft((d) => clearCervical(d, fdi)); }}>Desfazer conferência</button>
        </div>
      )}
      <p className="pax-hint mt-1">Só dente conferido libera pacote · conferir não é validar a peça</p>
    </div>
  );
}

function ToothPanel({ draft, fdi, vote }: { draft: CaseDraft; fdi: number | null; vote: ToothVote | undefined }): ReactNode {
  const { locks } = usePricingConfig();
  const tooth = fdi === null ? undefined : toothOf(draft, fdi);
  if (tooth === undefined) { return <section className="pax-panel min-w-0"><h2 className="pax-plate">Dente</h2><p className="pax-hint mt-3">Toque num dente da arcada</p></section>; }
  const reported = draft.reported.includes(tooth.fdi);
  const estimated = draft.estimated.includes(tooth.fdi);
  return (
    <section className="pax-panel grid min-w-0 content-start gap-3" aria-label={`Dente ${String(tooth.fdi)}`}>
      <div className="pax-head"><h2 className="pax-plate">Dente {tooth.fdi}</h2>{reported ? <span className="pax-well pax-mini">Informado pelo paciente · confirmar</span> : null}{estimated ? <span className="pax-well pax-mini" data-testid="tooth-estimated">ESTIMADO pelo exame · confirmar</span> : null}</div>
      {estimated ? (
        <div className="pax-well pax-stack p-2 text-sm">
          <p>A separação do exame não encontrou este dente. Confirme a ausência ou diga o que existe hoje.</p>
          <button type="button" className="pax-key pax-primary mt-2" onClick={() => { updateCaseDraft((d) => ({ ...d, estimated: d.estimated.filter((t) => t !== tooth.fdi) })); }}>Confirmar ausência</button>
        </div>
      ) : null}
      <div>
        <p className="pax-label">O que existe hoje</p>
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Estado atual">
          {toothStates.map((s) => <button key={s} type="button" aria-pressed={tooth.estadoAtual === s} className={tooth.estadoAtual === s ? "pax-key pax-primary px-1" : "pax-key px-1"} onClick={() => { updateCaseDraft((d) => setState(d, tooth.fdi, s)); }}>{stateLabels[s]}</button>)}
        </div>
      </div>
      <div>
        <p className="pax-label">O que será feito</p>
        <div className="grid grid-cols-2 gap-1" role="group" aria-label="Decisão">
          {allowedDecisions[tooth.estadoAtual].map((d) => <button key={d} type="button" aria-pressed={tooth.decisao === d} className={tooth.decisao === d ? "pax-key pax-primary px-1" : "pax-key px-1"} onClick={() => { updateCaseDraft((x) => setDecision(x, tooth.fdi, d, locks)); }}>{decisionLabels[d]}</button>)}
        </div>
      </div>
      <div>
        <p className="pax-label">Trava do design</p>
        <LockEditor tooth={tooth} change={(lock) => { updateCaseDraft((d) => setLock(d, tooth.fdi, lock)); }} applyAll={(lock) => { updateCaseDraft((d) => lockAll(d, lock)); }} />
      </div>
      <CervicalCheckBox key={tooth.fdi} draft={draft} fdi={tooth.fdi} vote={vote} />
      <label className="grid gap-1"><span className="pax-label">Observação</span>
        <input className="pax-field" maxLength={500} value={tooth.observacao} onChange={(e) => { const value = e.target.value; updateCaseDraft((d) => ({ ...d, teeth: d.teeth.map((t) => (t.fdi === tooth.fdi ? { ...t, observacao: value } : t)) })); }} />
      </label>
    </section>
  );
}

function Money({ totals }: { totals: CaseTotals }): ReactNode {
  if (totals.lines.length === 0) { return <>—</>; }
  return <>{brl(totals.total)}</>;
}

function Quote({ totals }: { totals: CaseTotals }): ReactNode {
  const state = useCaseMapState();
  const choice = state.choice;
  return (
    <section className="pax-panel min-w-0" aria-label="Orçamento do mapa">
      <div className="pax-head"><h2 className="pax-plate">Orçamento</h2><span className="pax-hint">Só dentes do plano geram linha</span></div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="grid gap-1"><span className="pax-label">Material da lente</span><select className="pax-field" value={choice.lensMaterial} onChange={(e) => { setCaseChoice({ ...choice, lensMaterial: e.target.value }); }}>{lensMaterials.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className="grid gap-1"><span className="pax-label">Material da coroa</span><select className="pax-field" value={choice.crownMaterial} onChange={(e) => { setCaseChoice({ ...choice, crownMaterial: e.target.value }); }}>{crownMaterials.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label className="grid gap-1"><span className="pax-label">Cor</span><select className="pax-field" value={choice.shade} onChange={(e) => { setCaseChoice({ ...choice, shade: e.target.value }); }}>{lensShades.map((m) => <option key={m}>{m}</option>)}</select></label>
      </div>
      <ul className="mt-3 grid gap-1" data-testid="case-lines">
        {totals.lines.map((line) => (
          <li key={line.key} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-2 border-b border-foreground/10 py-1 text-sm">
            <span className="pax-num">{line.tooth}</span><span className="min-w-0 truncate">{line.title}</span>
            {line.unpriced ? <Link to="/clinica/configuracao" hash="cfg-bridge-table" className="pax-well pax-mini">Definir preço</Link> : <span className="pax-num">{brl(line.cents)}</span>}
          </li>
        ))}
      </ul>
      {totals.lines.length === 0 ? <p className="pax-hint mt-3">Nenhum dente no plano</p> : null}
      <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 text-sm">
        <dt>Peças de laboratório</dt><dd className="pax-num text-right">{totals.pieces}</dd>
        <dt className="font-semibold">Total</dt><dd className="pax-num text-right font-semibold"><Money totals={totals} /></dd>
      </dl>
      {totals.unpriced > 0 ? <p className="pax-hint mt-2" role="status">{totals.unpriced} linha(s) sem preço · o total ainda não inclui esses itens</p> : null}
    </section>
  );
}

function Compare({ draft, current }: { draft: CaseDraft; current: CaseTotals }): ReactNode {
  const config = usePricingConfig();
  const { choice } = useCaseMapState();
  const plans = useMemo(() => {
    const all = replaceAllLenses(draft, config.locks);
    const complete = keepAndComplete(draft, config.locks);
    return [
      { name: "Trocar todas", totals: caseTotals(all, choice, config.prices, config.catalog), teeth: teethInPlan(all).length },
      { name: "Manter e completar", totals: caseTotals(complete, choice, config.prices, config.catalog), teeth: teethInPlan(complete).length },
      { name: "Plano na tela", totals: current, teeth: teethInPlan(draft).length },
    ];
  }, [draft, config, choice, current]);
  return (
    <section className="pax-panel min-w-0" aria-label="Comparar planos">
      <h2 className="pax-plate">Comparar planos</h2>
      <table className="mt-3 w-full text-sm" data-testid="case-compare">
        <thead><tr className="text-left"><th className="pax-label">Plano</th><th className="pax-label text-right">Dentes</th><th className="pax-label text-right">Peças</th><th className="pax-label text-right">Valor total</th></tr></thead>
        <tbody>{plans.map((p) => <tr key={p.name} className="border-t border-foreground/10"><th scope="row" className="py-1 text-left font-medium">{p.name}</th><td className="pax-num text-right">{p.teeth}</td><td className="pax-num text-right">{p.totals.pieces}</td><td className="pax-num text-right"><Money totals={p.totals} />{p.totals.unpriced > 0 ? " *" : ""}</td></tr>)}</tbody>
      </table>
      <p className="pax-hint mt-2">* há item sem preço definido</p>
    </section>
  );
}

function PrivateCopy({ token, confirmed, inSync }: { token: string; confirmed: CaseMapContract | null; inSync: boolean }): ReactNode {
  const list = useServerFn(listExams);
  const prepare = useServerFn(prepareExamUpload);
  const finish = useServerFn(finishExamUpload);
  const fileUrl = useServerFn(examFileUrl);
  const client = useQueryClient();
  const { draft } = useCaseMapState();
  const exams = useQuery({ queryKey: ["exams", token], queryFn: () => list({ data: { token } }), retry: false });
  const stored = (exams.data?.exams ?? []).flatMap((e) => { const m = mapFile.exec(e.file_name ?? ""); return m === null || e.status !== "received" ? [] : [{ id: e.id, version: Number(m[1]) }]; }).toSorted((a, b) => b.version - a.version);
  const latest = stored[0];
  const save = useMutation({ mutationFn: async (map: CaseMapContract) => {
    const name = `mapa-do-caso-v${String(map.versao)}.json`;
    // The private bucket only takes the file types the exam centre already sends.
    const body = new Blob([JSON.stringify(map, null, 2)], { type: "application/octet-stream" });
    const target = await prepare({ data: { token, name, size: body.size } });
    const result = await supabase.storage.from("clinical-exams").uploadToSignedUrl(target.path, target.uploadToken, body, { contentType: "application/octet-stream" });
    if (result.error !== null) { throw new Error("Não foi possível gravar o mapa no espaço privado."); }
    await finish({ data: { token, path: target.path, name, size: body.size, category: "report", notes: `Mapa do caso · versão ${String(map.versao)} · ${map.criadoEm}`, requestId: null } });
  }, onSuccess: async () => { await client.invalidateQueries({ queryKey: ["exams", token] }); } });
  const open = useMutation({ mutationFn: async (examId: string) => {
    const { url } = await fileUrl({ data: { token, examId, download: false } });
    const response = await fetch(url);
    const check = readCaseMap(await response.text());
    if (!check.ok) { throw new Error(`Arquivo recusado: ${check.errors[0] ?? "formato inválido"}`); }
    openCaseMap(check.map, { ...fromCaseMap(check.map, draft.smileZone), examStart: draft.examStart });
  } });
  const recorded = confirmed !== null && stored.some((s) => s.version === confirmed.versao);
  return (
    <div className="grid gap-2 text-sm" data-testid="case-private">
      <p role="status">{recorded ? `Versão ${String(confirmed.versao)} gravada no espaço privado do exame` : exams.isError ? "Espaço privado indisponível · salvo só neste aparelho" : "Espaço privado do exame aberto"}</p>
      <div className="flex flex-wrap gap-2">
        {confirmed !== null && hasTestCheck(confirmed) ? <p role="status" data-testid="test-not-saved">Mapa com conferência de TESTE · não é gravado no exame</p> : null}
        {confirmed !== null && inSync && !recorded && !hasTestCheck(confirmed) ? <button type="button" className="pax-key pax-primary" disabled={save.isPending} onClick={() => { save.mutate(confirmed); }}>{save.isPending ? "Gravando…" : `Gravar versão ${String(confirmed.versao)} no espaço privado`}</button> : null}
        {latest !== undefined && (confirmed === null || latest.version !== confirmed.versao) ? <button type="button" className="pax-key" disabled={open.isPending} onClick={() => { open.mutate(latest.id); }}>Abrir versão {latest.version} gravada</button> : null}
      </div>
      {save.error === null ? null : <p role="alert">{save.error.message}</p>}
      {open.error === null ? null : <p role="alert">{open.error.message}</p>}
    </div>
  );
}

/** Tooth by tooth: what exists today and what will be done, ending in a price, a file and a recorded decision.
 * @returns The case map screen.
 */
export function CaseMap(): ReactNode {
  const { draft, choice, confirmed } = useCaseMapState();
  const config = usePricingConfig();
  const access = useExamAccess();
  const [selected, setSelected] = useState<number | null>(null);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [report, setReport] = useState<PatientReport | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [votes, setVotes] = useState<ReadonlyMap<number, ToothVote>>(new Map());
  useEffect(() => { setReport(readPatientReport()); }, []);

  const totals = useMemo(() => caseTotals(draft, choice, config.prices, config.catalog), [draft, choice, config]);
  const issues = draftIssues(draft);
  const plan = teethInPlan(draft);
  const inSync = sameAsConfirmed(draft, confirmed);
  const bridges = assembleBridges(draft.teeth).bridges;
  const references = referenceTeeth(draft);
  const tone = (fdi: number): PadTone => {
    const t = toothOf(draft, fdi);
    if (t === undefined) { return { color: null, locked: false, label: "" }; }
    const out = !plan.includes(fdi);
    const guess = draft.estimated.includes(fdi);
    return { color: toothColor(t), locked: out, label: `${stateLabels[t.estadoAtual]} · ${decisionLabels[t.decisao]}${guess ? " · ESTIMADO" : ""}`, flag: draft.reported.includes(fdi) || guess };
  };
  const archTone = (fdi: number): ArchTone => { const t = toothOf(draft, fdi); return { color: t === undefined ? "#8b93a1" : toothColor(t), decided: plan.includes(fdi), locked: !plan.includes(fdi) }; };
  const real = access.ready && access.token !== null;
  const model = (reason: string): ReactNode => <Arch draft={draft} selected={selected} onPick={setSelected} reason={reason} />;
  function confirm(): void {
    const check = confirmCaseMap(new Date());
    setMessage(check.ok ? `Mapa confirmado · versão ${String(check.map.versao)} · ${day(check.map.criadoEm)}` : (check.errors[0] ?? "Há pendências."));
  }
  function download(): void {
    if (confirmed !== null && inSync) { saveFile(`mapa-do-caso-v${String(confirmed.versao)}.json`, confirmed); return; }
    saveFile("mapa-do-caso-rascunho.json", toCaseMap(draft, { versao: (confirmed?.versao ?? 0) + 1, criadoEm: new Date().toISOString(), confirmadoPeloDentista: false, origem: "dentista" }));
  }
  const next = issues.length > 0 || !inSync
    ? <button type="button" className="pax-key pax-primary" disabled={issues.length > 0} onClick={confirm}>Confirmar mapa</button>
    : <Link to="/clinica/odontograma" className="pax-key pax-primary">Abrir estúdio de lentes</Link>;

  return (
    <main className="pax-console min-h-screen px-4 pt-4 sm:px-6 sm:pt-6">
      <div className="mx-auto grid max-w-[1500px] gap-4 pb-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="pax-title text-3xl">Mapa do caso</h1>
          <div className="flex flex-wrap gap-2">
            <Link to="/clinica/exames" className="pax-key"><ArrowLeft size={14} aria-hidden />Central de exames</Link>
            <Link to="/clinica/configuracao" className="pax-key">Preços e travas</Link>
          </div>
        </header>

        {report === null ? null : (
          <section className="pax-panel flex flex-wrap items-center gap-2" aria-label="Informado pelo paciente">
            <p className="text-sm">O paciente marcou {report.length} dente(s) na avaliação</p>
            <button type="button" className="pax-key pax-primary" onClick={() => { updateCaseDraft((d) => applyPatientReport(d, report)); clearPatientReport(); setReport(null); }}>Usar no mapa</button>
            <button type="button" className="pax-key" onClick={() => { clearPatientReport(); setReport(null); }}>Dispensar</button>
          </section>
        )}

        <section className="pax-panel grid gap-3" aria-label="Plano em um toque">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="pax-key" onClick={() => { updateCaseDraft((d) => replaceAllLenses(d, config.locks)); }}>Trocar todas as lentes</button>
            <button type="button" className="pax-key" onClick={() => { updateCaseDraft((d) => keepAndComplete(d, config.locks)); }}>Manter as que tem e completar</button>
            <button type="button" className="pax-key" aria-pressed={selected !== null} onClick={() => { setSelected(selected ?? 11); }}>Escolher dente a dente</button>
            <button type="button" className="pax-key" aria-expanded={zoneOpen} onClick={() => { setZoneOpen(!zoneOpen); }}>Zona do sorriso · {draft.smileZone.length} dentes</button>
            {draft.reported.length > 0 ? <button type="button" className="pax-key pax-primary" onClick={() => { updateCaseDraft(confirmReported); }}>Conferi o que o paciente informou</button> : null}
            {draft.estimated.length > 0 ? <button type="button" className="pax-key pax-primary" onClick={() => { updateCaseDraft(confirmEstimated); }}>Conferi as ausências estimadas · {draft.estimated.length}</button> : null}
          </div>
          {zoneOpen ? (
            <div>
              <p className="pax-label">Toque para pôr ou tirar da zona do sorriso</p>
              <ToothPad name="Zona do sorriso" selected={null} tone={(fdi) => ({ color: draft.smileZone.includes(fdi) ? "#e8c36a" : null, locked: false, label: draft.smileZone.includes(fdi) ? "na zona do sorriso" : "fora da zona do sorriso" })}
                onPick={(fdi) => { updateCaseDraft((d) => ({ ...d, smileZone: d.smileZone.includes(fdi) ? d.smileZone.filter((x) => x !== fdi) : [...d.smileZone, fdi] })); }} />
            </div>
          ) : null}
        </section>

        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <section className="pax-panel grid min-w-0 content-start gap-3" aria-label="Arcada">
            <div className="pax-head"><h2 className="pax-plate">Arcada</h2><span className="pax-hint">{real ? "Arcada do exame aberto" : "Arcada de modelo"}</span></div>
            {access.ready ? null : <p role="status" className="pax-hint">Preparando acesso privado…</p>}
            {access.ready && access.token === null ? model("Sem exame aberto: arcada de modelo. Abra o exame para planejar na arcada real.") : null}
            {access.ready && access.token !== null ? <ExamArch token={access.token} draft={draft} selected={selected} tone={archTone} onPick={setSelected} model={model} onVotes={setVotes} /> : null}
            <ToothPad name="Dentes do mapa" selected={selected} tone={tone} onPick={setSelected} />
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">{planLegend.map(([name, color]) => <li key={name} className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />{name}</li>)}</ul>
          </section>
          <ToothPanel draft={draft} fdi={selected} vote={selected === null ? undefined : votes.get(selected)} />
        </div>

        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <Quote totals={totals} />
          <div className="grid min-w-0 content-start gap-4">
            <Compare draft={draft} current={totals} />
            <section className="pax-panel min-w-0" aria-label="Pendências e pontes">
              <h2 className="pax-plate">Antes de confirmar</h2>
              {issues.length === 0 ? <p className="mt-3 text-sm" role="status">Nada pendente</p> : <ul className="pax-list mt-3" role="alert" data-testid="case-issues">{issues.map((m) => <li key={m}>{m}</li>)}</ul>}
              {bridges.length > 0 ? <ul className="pax-list mt-3" data-testid="case-bridges">{bridges.map((b) => <li key={b.ponticos.join("-")}>Ponte · pilares {b.pilares.join(", ")} · pônticos {b.ponticos.join(", ")}</li>)}</ul> : null}
              {references.length > 0 ? <p className="pax-hint mt-3">Referência de cor e formato para as lentes novas: {references.join(", ")}</p> : null}
            </section>
          </div>
        </div>

        <section className="pax-panel grid gap-3" aria-label="Versão e arquivo">
          <div className="pax-head"><h2 className="pax-plate">Versão</h2>
            <span className="text-sm" data-testid="case-version">{confirmed === null ? "Nenhuma versão confirmada" : `Versão ${String(confirmed.versao)} · ${day(confirmed.criadoEm)}${inSync ? "" : " · há mudanças não confirmadas"}`}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="pax-key" onClick={download}><Download size={14} aria-hidden />Baixar mapa do caso</button>
            <button type="button" className="pax-key pax-danger" onClick={() => { resetCaseMap(); setSelected(null); setMessage(null); }}>Novo mapa</button>
          </div>
          {message === null ? null : <p role="status" className="text-sm">{message}</p>}
          {access.ready && access.token !== null ? <PrivateCopy token={access.token} confirmed={confirmed} inSync={inSync} /> : <p className="pax-well pax-stack p-2 text-sm" role="status">Salvo só neste aparelho · abra o exame pela Central para gravar no espaço privado</p>}
        </section>
      </div>
      <ResultBar teeth={plan.length} value={totals.lines.length === 0 ? "—" : brl(totals.total)} {...(totals.unpriced > 0 ? { valueNote: `${String(totals.unpriced)} item(ns) sem preço` } : {})} files={confirmed !== null && inSync ? 1 : 0} filesNote={confirmed !== null && inSync ? "Mapa do caso (JSON)" : "Confirme para gerar"} next={next} />
    </main>
  );
}
