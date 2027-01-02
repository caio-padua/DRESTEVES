import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ResultBar } from "@/components/ResultBar";
import { supabase } from "@/integrations/supabase/client";
import { intercanineOf, measureArch } from "@/lib/arch-measure";
import { pieceKind, toothOf } from "@/lib/case-map";
import type { CaseDraft } from "@/lib/case-map";
import { useCaseMapState } from "@/lib/case-map-store";
import { useExamAccess } from "@/lib/exam-access";
import { finishExamUpload, prepareExamUpload } from "@/lib/exams.functions";
import { anchorLabels, exampleSettings, facialMidline, guideFromUpper, LENS_PROPOSAL_CONTRACT, modelHints, modelLabels, modelOrder, profileHints, profileLabels, profiles, proposalFile, proposeArch, roles, styleHints, styleLabels, styles, withGumCuts } from "@/lib/lens-proposal";
import type { Anchor, ArchProposal, LensProposalRecord, ProposalModel, ProposalProfile, ProposalSettings, ProposalStyle, ToothInput, ToothMeasure, ToothProposal, ToothRole } from "@/lib/lens-proposal";
import { alignArch } from "@/lib/aligned-arch";
import { biteRoom } from "@/lib/bite-room";
import type { AlignedArch } from "@/lib/aligned-arch";
import { GINGIVA } from "@/lib/scan-marking";
import { toothSwatches } from "@/lib/scan-simulation";
import { lensShades } from "@/lib/treatment-catalog";
import { SharedArch } from "../odontogram/SharedArch";
import type { ArchPieces, ArchScans } from "../odontogram/SharedArch";
import { crownsOf } from "./crowns";
import { exampleMeasures } from "./example";
import { MidlinePhoto } from "./MidlinePhoto";
import { ProposalHistory } from "./ProposalHistory";

type Jaw = "upper" | "lower";
const jawLabels: Readonly<Record<Jaw, string>> = { upper: "Arcada de cima", lower: "Arcada de baixo" };
const roleLabels: Readonly<Record<ToothRole, string>> = { lente: "Lente nova", coroa: "Coroa", mantida: "Manter a peça", fora: "Fora da proposta" };
const pieceLabels: Readonly<Record<ToothProposal["piece"], string>> = { lente: "Lente", coroa: "Coroa", mantida: "Mantida" };
const num = (value: number): string => value.toFixed(1).replace(".", ",");
const signed = (value: number): string => (Math.abs(value) < 0.05 ? "—" : `${value > 0 ? "+" : "−"}${num(Math.abs(value))}`);
const order = (fdi: number): number => (Math.floor(fdi / 10) === 1 || Math.floor(fdi / 10) === 4 ? -(fdi % 10) : fdi % 10);
const limits: ReadonlyArray<{ key: "midlineLimit" | "gumLimit" | "lengthLimit" | "maxThickness"; label: string; max: number }> = [
  { key: "midlineLimit", label: "Linha média até", max: 3 }, { key: "gumLimit", label: "Gengiva até", max: 3 }, { key: "lengthLimit", label: "Borda até", max: 3 }, { key: "maxThickness", label: "Lente até", max: 2.5 },
];

// The case map decides each tooth; while it has decided nothing for the arch, the smile zone is suggested and existing pieces are kept.
function roleOf(draft: CaseDraft, fdi: number, decided: boolean): ToothRole {
  const tooth = toothOf(draft, fdi);
  if (tooth === undefined) { return "fora"; }
  const kind = pieceKind(tooth.decisao);
  if (kind === "lens") { return "lente"; }
  if (kind === "crown") { return "coroa"; }
  if (tooth.decisao === "manter") { return "mantida"; }
  if (decided || !draft.smileZone.includes(fdi)) { return "fora"; }
  if (tooth.estadoAtual === "natural") { return "lente"; }
  return tooth.estadoAtual === "lente" || tooth.estadoAtual === "coroa" ? "mantida" : "fora";
}

function download(name: string, record: LensProposalRecord): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout((): void => { URL.revokeObjectURL(url); }, 30_000);
}

/** Lens proposal screen: three proposals for the open exam's arch, the facial midline, the per-tooth numbers and the stored decision.
 * @returns The screen.
 */
export function LensProposal(): ReactNode {
  const access = useExamAccess();
  return <ProposalWorkspace key={access.token ?? "sem-exame"} access={access} />;
}

function ProposalWorkspace({ access }: { access: ReturnType<typeof useExamAccess> }): ReactNode {
  const { draft, choice } = useCaseMapState();
  const [jaw, setJaw] = useState<Jaw>("upper");
  const [style, setStyle] = useState<ProposalStyle>("nivelada");
  const [settings, setSettings] = useState<ProposalSettings>(exampleSettings);
  const [shade, setShade] = useState<string>("BL2");
  const [selected, setSelected] = useState<number | null>(null);
  const [scans, setScans] = useState<ArchScans>({});
  const [scale, setScale] = useState(0);
  const [anchors, setAnchors] = useState<Array<Anchor>>([]);
  const [typed, setTyped] = useState(0);
  const [override, setOverride] = useState<Readonly<Record<number, ToothRole>>>({});
  const [follow, setFollow] = useState(true);
  const [gumCuts, setGumCuts] = useState<Readonly<Record<number, number>>>({});
  const [profile, setProfile] = useState<ProposalProfile>("feminino");
  const [model, setModel] = useState<ProposalModel>("natural");
  const [saved, setSaved] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const prepare = useServerFn(prepareExamUpload);
  const finish = useServerFn(finishExamUpload);
  const client = useQueryClient();
  const token = access.token;
  const onScans = useCallback((next: ArchScans): void => { setScans(next); }, []);
  const onAnchors = useCallback((next: Array<Anchor>): void => { setAnchors(next); setSaved(null); }, []);

  const scan = scans[jaw];
  const real = token !== null;
  const measured = useMemo((): Array<ToothMeasure> => measureArch(crownsOf(scan)), [scan]);
  const measures = useMemo((): Array<ToothMeasure> => (real ? measured : exampleMeasures(jaw)).toSorted((a, b): number => order(a.fdi) - order(b.fdi)), [real, measured, jaw]);
  const intercanine = useMemo((): number | null => intercanineOf(crownsOf(scans.upper)), [scans.upper]);
  const decided = measures.some((m): boolean => { const t = toothOf(draft, m.fdi); return t !== undefined && (pieceKind(t.decisao) !== null || t.decisao === "manter"); });
  const inputs = useMemo((): Array<ToothInput> => measures.map((m): ToothInput => ({ ...m, role: override[m.fdi] ?? roleOf(draft, m.fdi, decided) })), [measures, override, draft, decided]);
  const line = useMemo(() => facialMidline(anchors, settings.midlineLimit), [anchors, settings.midlineLimit]);
  const planned = anchors.length === 0 ? typed : line.target;
  // The lower arch follows the upper one as it is today: the owner keeps the upper pieces and wants the lower in their proportion.
  const upperNow = useMemo((): Array<ToothMeasure> => (real ? measureArch(crownsOf(scans.upper)) : exampleMeasures("upper")), [real, scans.upper]);
  const guide = useMemo(() => (jaw === "lower" && follow && upperNow.length > 0 ? guideFromUpper(upperNow) : undefined), [jaw, follow, upperNow]);
  // The bite as the scan registered it: how far each edge of this arch is from the teeth of the other one. Read only on the open exam.
  const other = scans[jaw === "lower" ? "upper" : "lower"];
  const bite = useMemo((): Map<number, number> | undefined => {
    if (scan === undefined || other?.surfaces === undefined) { return undefined; }
    const room = biteRoom(crownsOf(scan), [...other.surfaces.values()]);
    return room.size === 0 ? undefined : room;
  }, [scan, other]);
  const all = useMemo((): Array<ArchProposal> => styles.map((s): ArchProposal => withGumCuts(proposeArch(inputs, s, settings, planned, false, guide, profile, bite, model), gumCuts, settings.gumLimit)), [inputs, settings, planned, guide, profile, bite, model, gumCuts]);
  const current = all.find((p): boolean => p.style === style);
  const teeth = current?.teeth ?? [];
  // The chosen proposal is shown on the exam's own scanned teeth, brought to the line; the arch of today is one tap away.
  const [onArch, setOnArch] = useState(true);
  const alignedArch = useMemo((): AlignedArch | undefined => {
    if (!onArch || scan === undefined || current === undefined) { return undefined; }
    const soft = new Map([...(scan.surfaces ?? [])].filter(([label]): boolean => label <= GINGIVA));
    const result = alignArch(crownsOf(scan), current.teeth, soft);
    return result.report.pieces === 0 ? undefined : result;
  }, [onArch, scan, current]);
  const pieces = useMemo((): ArchPieces | undefined => (alignedArch === undefined ? undefined : { [jaw]: alignedArch.pieces }), [alignedArch, jaw]);
  const tones = useMemo((): Partial<Record<"upper" | "lower", ReadonlyMap<number, Uint8Array>>> | undefined => (alignedArch === undefined ? undefined : { [jaw]: alignedArch.tones }), [alignedArch, jaw]);
  const shadeColor = toothSwatches.find((swatch): boolean => swatch.label === shade)?.color ?? "#f2ead8";
  const picked = teeth.find((t): boolean => t.fdi === selected);
  const pickedRole = inputs.find((t): boolean => t.fdi === selected)?.role;

  const store = useMutation({
    mutationFn: async (): Promise<string> => {
      if (current === undefined) { throw new Error("Sem proposta."); }
      const now = new Date().toISOString();
      const record: LensProposalRecord = {
        versao: LENS_PROPOSAL_CONTRACT, feitoEm: now, arcada: jaw, estilo: style, cor: shade, origemDasMedidas: real ? "exame" : "exemplo", origemDosNumeros: "estimado",
        linhaMedia: { planejada: planned, usada: current.summary.midlineShift, ancoras: anchors, confianca: anchors.length === 0 ? "informada pelo dentista" : line.confidence },
        padroes: settings, dentes: current.teeth, escolhidaPeloDentista: true, perfil: profile, modelo: model,
      };
      if (guide !== undefined) { record.guia = { origem: "arcada de cima", alturas: [...guide].map(([posicao, altura]) => ({ posicao, altura })) }; }
      const name = proposalFile(now, jaw);
      download(name, record);
      if (token === null) { return `${name} baixado · sem exame aberto, nada gravado no exame`; }
      // The private bucket only takes the file types the exam centre already sends.
      const body = new Blob([JSON.stringify(record, null, 2)], { type: "application/octet-stream" });
      const target = await prepare({ data: { token, name, size: body.size } });
      const sent = await supabase.storage.from("clinical-exams").uploadToSignedUrl(target.path, target.uploadToken, body, { contentType: "application/octet-stream" });
      if (sent.error !== null) { throw new Error("Envio recusado."); }
      await finish({ data: { token, path: target.path, name, size: body.size, category: "report", notes: `Proposta de lentes · ${jawLabels[jaw]} · ${styleLabels[style]} · ${now}`, requestId: null } });
      await client.invalidateQueries({ queryKey: ["exams", token] });
      return `${name} gravado no exame e baixado`;
    },
    onSuccess: (message): void => { setSaved(message); setFailed(false); },
    onError: (): void => { setFailed(true); },
  });

  return (
    <main className="pax-console min-h-screen px-4 pt-4 sm:px-6 sm:pt-6">
      <div className="mx-auto grid max-w-[1500px] gap-4 pb-6">
        <header className="flex flex-wrap items-center gap-3">
          <Link to="/clinica/mapa-do-caso" className="pax-key" aria-label="Voltar ao Mapa do caso"><ArrowLeft size={16} aria-hidden />Mapa do caso</Link>
          <Link to="/clinica/resultado" className="pax-key pax-primary">Ver o resultado</Link>
          <h1 className="pax-title text-2xl sm:text-3xl">Proposição de lentes</h1>
          <span className="pax-hint">A lente propõe o sorriso · o dentista decide na consulta e no ato</span>
        </header>

        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <section className="pax-panel grid min-w-0 content-start gap-3" aria-label="Arcada">
            <div className="pax-head"><h2 className="pax-plate">Arcada</h2><span className="pax-hint">{real ? "Arcada do exame aberto" : "Medidas de exemplo"}</span></div>
            {access.ready ? null : <p role="status" className="pax-hint">Preparando acesso privado…</p>}
            {access.ready && token === null ? (
              <div role="alert" data-testid="model-warning" className="pax-well pax-stack border-2 border-[#ffb454] p-3">
                <p className="text-base font-semibold sm:text-lg">Sem exame aberto: arcada de modelo. Abra o exame para planejar na arcada real.</p>
                <p className="mt-1 text-sm">Os números abaixo são de exemplo · nada aqui vale como teste</p>
                <Link to="/clinica/exames" className="pax-key pax-primary mt-2">Central de exames</Link>
              </div>
            ) : null}
            {token === null ? null : <>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Arcada mostrada" data-testid="arch-pieces" data-pieces={String(current?.summary.pieces ?? 0)} data-shown={pieces === undefined ? "hoje" : "proposta"}>
                <button type="button" data-testid="arch-today" aria-pressed={!onArch} className={onArch ? "pax-key" : "pax-key pax-primary"} onClick={(): void => { setOnArch(false); }}>Hoje</button>
                <button type="button" data-testid="arch-proposal" aria-pressed={onArch} className={onArch ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setOnArch(true); }}>Com a proposta</button>
              </div>
              <SharedArch token={token} screen="Proposição de lentes" selected={selected} onPick={setSelected} onScans={onScans} pieces={pieces} tones={tones} pieceColor={shadeColor} presets />
            </>}
            {real && measures.length === 0 ? <p role="status" className="text-sm">Medindo os dentes assim que a arcada terminar de separar…</p> : null}
          </section>

          <section className="pax-panel grid min-w-0 content-start gap-3" aria-label="Propostas">
            <div className="pax-head"><h2 className="pax-plate">Três propostas</h2></div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Arcada da proposta">
              {(["upper", "lower"] as const).map((id) => <button key={id} type="button" aria-pressed={jaw === id} className={jaw === id ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setJaw(id); setSelected(null); setSaved(null); }}>{jawLabels[id]}</button>)}
            </div>
            {jaw === "lower" && upperNow.length > 0 ? (
              <div className="grid gap-1">
                <button type="button" aria-pressed={follow} data-testid="follow-upper" className={follow ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setFollow(!follow); setSaved(null); }}>Seguir a proporção dos dentes de cima</button>
                <p className="pax-hint">{guide === undefined ? "Desligado · cada dente de baixo segue o próprio par" : `Altura pedida · ${[...guide].map(([p, h]): string => `${String(p)}º ${num(h)}`).join(" · ")} mm · ESTIMADO`}</p>
              </div>
            ) : null}
            <div className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Perfil do sorriso">
                <span className="pax-label">Perfil</span>
                {profiles.map((id) => <button key={id} type="button" aria-pressed={profile === id} data-testid={`profile-${id}`} className={profile === id ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setProfile(id); setSaved(null); }}>{profileLabels[id]}</button>)}
              </div>
              <p className="pax-hint">{profileHints[profile]}</p>
            </div>
            <div className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Modelo da lente">
                <span className="pax-label">Modelo</span>
                {modelOrder[profile].map((id) => <button key={id} type="button" aria-pressed={model === id} data-testid={`model-${id}`} className={model === id ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setModel(id); setSaved(null); }}>{modelLabels[id]}</button>)}
              </div>
              <p className="pax-hint">{modelHints[model]} · muda quinas e degrau do lateral, nunca a medida lida</p>
            </div>
            <div className="grid gap-2" role="radiogroup" aria-label="Proposta">
              {all.map((p) => (
                <button key={p.style} type="button" role="radio" aria-checked={style === p.style} data-testid={`style-${p.style}`} className={`pax-panel grid gap-1 text-left ${style === p.style ? "pax-panel-active" : ""}`} onClick={(): void => { setStyle(p.style); setSaved(null); }}>
                  <span className="text-base font-semibold">{styleLabels[p.style]}</span>
                  <span className="pax-hint">{styleHints[p.style]}</span>
                  <span className="grid grid-cols-4 gap-2 text-xs">
                    <span><span className="pax-label block">Peças</span>{p.summary.pieces}</span>
                    <span><span className="pax-label block">Gengiva</span>{p.summary.gumTeeth} dentes</span>
                    <span><span className="pax-label block">Lente até</span>{num(p.summary.maxThickness)} mm</span>
                    <span><span className="pax-label block">Avisos</span>{p.summary.alerts}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {limits.map((item) => (
                <label key={item.key} className="grid gap-1"><span className="pax-label">{item.label}</span>
                  <input type="number" className="pax-field" min={0} max={item.max} step={0.1} value={settings[item.key]} onChange={(event): void => { const v = Number(event.target.value); if (Number.isFinite(v)) { setSettings({ ...settings, [item.key]: Math.min(item.max, Math.max(0, v)) }); setSaved(null); } }} /></label>
              ))}
              <label className="grid gap-1"><span className="pax-label">Cor</span><select className="pax-field" value={shade} onChange={(event): void => { setShade(event.target.value); setSaved(null); }}>{lensShades.map((s) => <option key={s}>{s}</option>)}</select></label>
            </div>
            <p className="pax-hint">Limites em milímetros · padrão de exemplo da clínica, ajustável · não são medidas</p>
          </section>
        </div>

        <section className="pax-panel grid min-w-0 gap-3" aria-label="Linha média">
          <div className="pax-head"><h2 className="pax-plate">Linha média pelo rosto</h2><span className="pax-hint">Média das âncoras que concordam · dentro do limite</span></div>
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <div><dt className="pax-label">Planejada</dt><dd className="pax-num text-xl" data-testid="midline-planned">{signed(planned)} mm</dd></div>
            <div><dt className="pax-label">Usada na proposta</dt><dd className="pax-num text-xl" data-testid="midline-used">{signed(current?.summary.midlineShift ?? 0)} mm</dd></div>
            <div><dt className="pax-label">Confiança</dt><dd>{anchors.length === 0 ? "informada pelo dentista" : `${line.confidence} · ${String(line.used.length)} âncoras`}</dd></div>
            <div><dt className="pax-label">Sem foto, digite</dt><dd><input type="number" aria-label="Linha média digitada, em milímetros para a esquerda do paciente" className="pax-field w-24" min={-3} max={3} step={0.1} value={typed} disabled={anchors.length > 0} onChange={(event): void => { const v = Number(event.target.value); if (Number.isFinite(v)) { setTyped(Math.min(3, Math.max(-3, v))); setSaved(null); } }} /></dd></div>
          </dl>
          {current?.midlineNote === null || current === undefined ? null : <p role="status" className="pax-well pax-stack border-[#ffb454] p-2 text-sm">{current.midlineNote}</p>}
          {anchors.length === 0 ? null : <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">{anchors.map((a) => <li key={a.id} className={line.dropped.includes(a.id) ? "line-through opacity-60" : ""}>{anchorLabels[a.id]} · {signed(a.x)} mm</li>)}</ul>}
          <p className="pax-hint">Positivo = para a esquerda do paciente · sem escala, pontos da foto não viram milímetros</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1"><span className="pax-label">Distância entre caninos desta foto (mm)</span><input type="number" className="pax-field w-36" min={0} max={60} step={0.1} value={scale} onChange={(event): void => { const v = Number(event.target.value); if (Number.isFinite(v)) { setScale(Math.min(60, Math.max(0, v))); setSaved(null); } }} /></label>
            {intercanine === null ? null : <button type="button" className="pax-key" onClick={(): void => { setScale(intercanine); setSaved(null); }}>Foto do mesmo exame · usar {num(intercanine)} mm</button>}
          </div>
          <p className="pax-hint">Foto e exame devem ser da mesma pessoa · perspectiva, pose e caninos desalinhados deixam a escala estimada</p>
          <MidlinePhoto token={token} intercanine={scale} onAnchors={onAnchors} />
        </section>

        <section className="pax-panel grid min-w-0 gap-3" aria-label="Dente a dente">
          <div className="pax-head"><h2 className="pax-plate">Dente a dente</h2><span className="pax-hint">Milímetros · ESTIMADO pela arcada · confirmar em boca</span></div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Peças da arcada inteira">
            <span className="pax-label">{jawLabels[jaw]}</span>
            <button type="button" className="pax-key" onClick={(): void => { setOverride({ ...override, ...Object.fromEntries(inputs.flatMap((m): Array<[number, ToothRole]> => (m.role === "fora" ? [] : [[m.fdi, "mantida"]]))) }); setSaved(null); }}>Manter todas as peças</button>
            <button type="button" className="pax-key" onClick={(): void => { setOverride({ ...override, ...Object.fromEntries(measures.flatMap((m): Array<[number, ToothRole]> => (draft.smileZone.includes(m.fdi) ? [[m.fdi, "lente"]] : []))) }); setSaved(null); }}>Lente nova em todos</button>
            <button type="button" className="pax-key" disabled={Object.keys(override).length === 0} onClick={(): void => { setOverride({}); setSaved(null); }}>Voltar ao Mapa do caso</button>
          </div>
          {selected === null || pickedRole === undefined ? <p className="pax-hint">Toque num dente para trocar a peça ou tirar da proposta</p> : (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Peça do dente ${String(selected)}`}>
              <span className="pax-label">Dente {selected}</span>
              {roles.map((role) => <button key={role} type="button" aria-pressed={pickedRole === role} className={pickedRole === role ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setOverride({ ...override, [selected]: role }); setSaved(null); }}>{roleLabels[role]}</button>)}
            </div>
          )}
          {picked === undefined || picked.piece === "mantida" ? null : (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Gengiva do dente ${String(picked.fdi)}`} data-testid="gum-control">
              <span className="pax-label">Gengiva do dente {picked.fdi}</span>
              <button type="button" className="pax-key" data-testid="gum-less" disabled={picked.gumCut <= 0} onClick={(): void => { setGumCuts({ ...gumCuts, [picked.fdi]: Math.max(0, Math.round((picked.gumCut - 0.5) * 10) / 10) }); setSaved(null); }}>Recortar menos</button>
              <span className="pax-num tabular-nums" data-testid="gum-value">{num(picked.gumCut)} mm</span>
              <button type="button" className="pax-key" data-testid="gum-more" disabled={picked.gumCut >= settings.gumLimit} onClick={(): void => { setGumCuts({ ...gumCuts, [picked.fdi]: Math.min(settings.gumLimit, Math.round((picked.gumCut + 0.5) * 10) / 10) }); setSaved(null); }}>Recortar mais</button>
              {gumCuts[picked.fdi] === undefined ? null : <button type="button" className="pax-key" onClick={(): void => { setGumCuts(Object.fromEntries(Object.entries(gumCuts).filter(([fdi]): boolean => Number(fdi) !== picked.fdi))); setSaved(null); }}>Voltar à sugestão</button>}
              <span className="pax-hint">Aparece na sua arcada acima · proposta · sondagem e osso se conferem no ato</span>
            </div>
          )}
          {picked === undefined || picked.piece === "mantida" ? null : (
            <ul className="grid gap-1 text-sm sm:grid-cols-2" data-testid="picked-edge">
              <li>Quina mesial {num(picked.edge.chamferMesial)} mm · distal {num(picked.edge.chamferDistal)} mm</li>
              <li>Borda {picked.edge.lobes === 0 ? "lisa" : `com ${String(picked.edge.lobes)} ${picked.edge.lobes === 1 ? "lóbulo" : "lóbulos"} · serrilhado ${picked.edge.serration.toFixed(2).replace(".", ",")} mm`}</li>
              <li>Translucidez na borda {num(picked.edge.translucency)} mm · cor {shade}</li>
              <li>{picked.edge.wrap === "envolve" ? "Borda com gancho por trás" : "Borda reta, sem gancho"} · contato só encosta · fio dental {settings.flossGap.toFixed(2).replace(".", ",")} mm</li>
            </ul>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-sm" data-testid="proposal-table">
              <thead><tr className="pax-label">{["Dente", "Peça", "Hoje larg × alt", "Proposta larg × alt", "Borda", "Gengiva", "Lente", "Desgaste", "Avisos"].map((h) => <th key={h} className="px-2 py-1 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {teeth.map((t) => (
                  <tr key={t.fdi} className={`cursor-pointer border-t border-foreground/10 align-top ${selected === t.fdi ? "bg-primary/15" : ""}`} onClick={(): void => { setSelected(t.fdi); }}>
                    <th scope="row" className="px-2 py-1.5 tabular-nums">{t.fdi}</th>
                    <td className="px-2 py-1.5">{pieceLabels[t.piece]}</td>
                    <td className="px-2 py-1.5 tabular-nums">{num(t.widthNow)} × {num(t.heightNow)}</td>
                    <td className="px-2 py-1.5 tabular-nums">{t.piece === "mantida" ? "—" : `${num(t.width)} × ${num(t.height)}`}</td>
                    <td className="px-2 py-1.5 tabular-nums">{signed(t.incisalAdd - t.incisalCut)}</td>
                    <td className="px-2 py-1.5 tabular-nums">{t.gumCut > 0 ? num(t.gumCut) : "—"}</td>
                    <td className="px-2 py-1.5 tabular-nums">{t.piece === "mantida" ? "—" : num(t.thickness)}</td>
                    <td className="px-2 py-1.5 tabular-nums">{t.prepFacial + t.prepProximal > 0.1 ? num(t.prepFacial + t.prepProximal) : "—"}</td>
                    <td className="px-2 py-1.5 text-xs">{t.notes.length === 0 ? "—" : t.notes.join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="grid gap-1 text-xs sm:grid-cols-3">
            <li>Gengiva lida na borda do recorte do dente · conferir em boca</li>
            <li>{bite === undefined ? "Mordida não medida · sem gancho na borda" : "Mordida lida no escaneamento como foi registrada · só a folga na vertical · ESTIMADO"}</li>
            <li>Osso e raiz só se veem na sondagem e no ato</li>
          </ul>
        </section>
        {token === null ? null : <ProposalHistory token={token} jaw={jaw} ready={measures.length > 0} onOpen={(record): void => {
          setJaw(record.arcada); setStyle(record.estilo); setSettings(record.padroes); setShade(record.cor); setTyped(record.linhaMedia.planejada); setScale(0);
          if (record.arcada === "lower") { setFollow(record.guia !== undefined); }
          setProfile(record.perfil ?? "feminino");
          setModel(record.modelo ?? "natural");
          setOverride({ ...override, ...Object.fromEntries(measures.map((m): [number, ToothRole] => [m.fdi, "fora"])), ...Object.fromEntries(record.dentes.map((t): [number, ToothRole] => [t.fdi, t.piece === "mantida" ? "mantida" : t.piece])) });
          setSaved(`Proposta de ${new Date(record.feitoEm).toLocaleString("pt-BR")} reaberta · escolhas aplicadas à arcada de hoje`);
        }} />}
      </div>
      <ResultBar teeth={current?.summary.pieces ?? 0} value="No Mapa do caso" valueNote={(current?.summary.gumTeeth ?? 0) > 0 ? "Gengivoplastia sem preço · definir" : `Cor ${shade} · ${choice.lensMaterial}`} files={saved === null ? 0 : 1} filesNote={failed ? "Não foi possível gravar · reabra o exame" : saved ?? "Grave para gerar"}
        next={<button type="button" className="pax-key pax-primary" data-testid="store-proposal" disabled={teeth.length === 0 || store.isPending} onClick={(): void => { store.mutate(); }}>{store.isPending ? "Gravando…" : "Gravar proposta"}</button>} />
    </main>
  );
}
