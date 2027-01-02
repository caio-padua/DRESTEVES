import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useExamAccess } from "@/lib/exam-access";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { lensProposalSchema, modelLabels, profileHints, profileLabels, styleLabels } from "@/lib/lens-proposal";
import type { LensProposalRecord, ToothProposal } from "@/lib/lens-proposal";
import { alignArch } from "@/lib/aligned-arch";
import { biteRoom } from "@/lib/bite-room";
import type { AlignedArch } from "@/lib/aligned-arch";
import { GINGIVA } from "@/lib/scan-marking";
import { toothSwatches } from "@/lib/scan-simulation";
import { SharedArch } from "../odontogram/SharedArch";
import type { ArchPieces, ArchScans } from "../odontogram/SharedArch";
import { crownsOf } from "./crowns";

const jaws = [{ id: "upper", label: "Em cima", file: "superior" }, { id: "lower", label: "Embaixo", file: "inferior" }] as const;
type Stored = Array<{ jaw: (typeof jaws)[number]; record: LensProposalRecord }>;
const num = (value: number): string => value.toFixed(1).replace(".", ",");
const fresh = (record: LensProposalRecord): Array<ToothProposal> => record.dentes.filter((t): boolean => t.piece !== "mantida");
const list = (teeth: ReadonlyArray<ToothProposal>): string => teeth.map((t): string => String(t.fdi)).toSorted().join(", ");

function headline(record: LensProposalRecord): string {
  const pieces = fresh(record);
  const lenses = pieces.filter((t): boolean => t.piece === "lente");
  const crowns = pieces.filter((t): boolean => t.piece === "coroa");
  const kept = record.dentes.length - pieces.length;
  const parts = [
    lenses.length > 0 ? `${String(lenses.length)} ${lenses.length === 1 ? "lente nova" : "lentes novas"}` : "",
    crowns.length > 0 ? `coroa no ${list(crowns)}` : "",
    kept > 0 ? `${String(kept)} ${kept === 1 ? "peça mantida" : "peças mantidas"}` : "",
  ].filter((part): boolean => part !== "");
  return parts.length === 0 ? "Nada no plano" : parts.join(" · ");
}

/** Presentation of what is stored in the open private exam: the newest proposal of each arch, as a smile and on the scanned arch.
 * @returns The screen.
 */
export function ProposalResult(): ReactNode {
  const access = useExamAccess();
  const token = access.token;
  const [selected, setSelected] = useState<number | null>(null);
  const [scans, setScans] = useState<ArchScans>({});
  const [proposed, setProposed] = useState(true);
  const [picked, setPicked] = useState<string | null>(null);
  const onScans = useCallback((next: ArchScans): void => { setScans(next); }, []);
  const listFn = useServerFn(listExams);
  const urlFn = useServerFn(examFileUrl);
  const stored = useQuery({
    queryKey: ["proposal-result", token],
    enabled: token !== null,
    retry: false,
    queryFn: async (): Promise<Stored> => {
      if (token === null) { return []; }
      const listed = await listFn({ data: { token } });
      const found = await Promise.all(jaws.map(async (jaw): Promise<Stored> => {
        const prefix = `proposta-lentes-${jaw.file}-`;
        const latest = listed.exams.filter((exam): boolean => exam.category === "report" && (exam.file_name?.startsWith(prefix) ?? false)).toSorted((x, y): number => y.created_at.localeCompare(x.created_at))[0];
        if (latest === undefined) { return []; }
        const signed = await urlFn({ data: { token, examId: latest.id, download: false } });
        const response = await fetch(signed.url);
        const parsed = response.ok ? lensProposalSchema.safeParse(await response.json()) : null;
        return parsed?.success === true ? [{ jaw, record: parsed.data }] : [];
      }));
      return found.flat();
    },
  });
  const records = stored.data ?? [];
  const first = records[0]?.record;
  // The pieces are the owner's own scanned teeth, brought to the line the stored proposal asks for.
  const aligned = useMemo((): Array<{ jaw: (typeof jaws)[number]; result: AlignedArch }> => records.flatMap(({ jaw, record }) => {
    // The gum and every other surface that is not a tooth follow the teeth they touch.
    const soft = new Map([...(scans[jaw.id]?.surfaces ?? [])].filter(([label]): boolean => label <= GINGIVA));
    const result = alignArch(crownsOf(scans[jaw.id]), record.dentes, soft);
    return result.report.pieces === 0 ? [] : [{ jaw, result }];
  }), [records, scans]);
  const pieces = useMemo((): ArchPieces => Object.fromEntries(aligned.map(({ jaw, result }): [string, ReadonlyMap<number, Float32Array>] => [jaw.id, result.pieces])), [aligned]);
  const tones = useMemo((): Partial<Record<"upper" | "lower", ReadonlyMap<number, Uint8Array>>> => Object.fromEntries(aligned.map(({ jaw, result }): [string, ReadonlyMap<number, Uint8Array>] => [jaw.id, result.tones])), [aligned]);
  // The bite as the scan registered it, against what the stored proposal adds to each edge.
  const bite = useMemo((): Array<string> => records.flatMap(({ jaw, record }): Array<string> => {
    const other = scans[jaw.id === "lower" ? "upper" : "lower"]?.surfaces;
    const mine = scans[jaw.id];
    const planned = fresh(record);
    if (other === undefined || mine === undefined || planned.length === 0) { return []; }
    const room = biteRoom(crownsOf(mine), [...other.values()]);
    const read = planned.flatMap((t): Array<{ fdi: number; left: number }> => { const r = room.get(t.fdi); return r === undefined || !Number.isFinite(r) ? [] : [{ fdi: t.fdi, left: r - t.incisalAdd + t.incisalCut }]; });
    if (read.length === 0) { return [`${jaw.label}: nenhum dente da outra arcada sobre as bordas novas`]; }
    const hit = read.filter((t): boolean => t.left < 0);
    const tight = Math.min(...read.map((t): number => t.left));
    return [`${jaw.label}: mordida lida em ${String(read.length)} de ${String(planned.length)} peças · ${hit.length === 0 ? `nenhuma borda passa do dente oposto · menor folga ${num(Math.max(0, tight))} mm` : `borda passa do dente oposto em ${hit.map((t): string => String(t.fdi)).toSorted().join(", ")} · regrave a proposta`}`];
  }), [records, scans]);
  const recorded = first?.cor;
  const shade = picked ?? toothSwatches.find((swatch): boolean => swatch.label === recorded)?.label ?? "BL2";
  const shadeColor = toothSwatches.find((swatch): boolean => swatch.label === shade)?.color ?? "#f2ead8";

  return (
    <main className="pax-console min-h-screen px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto grid max-w-[1300px] gap-4">
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="pax-title text-2xl sm:text-4xl">Resultado na sua arcada</h1>
          <span className="pax-hint">O que está gravado no exame · abre sozinho</span>
        </header>

        {access.ready ? null : <p role="status" className="pax-hint">Abrindo o exame…</p>}
        {access.ready && token === null ? (
          <section className="pax-panel grid gap-2" role="alert">
            <p className="text-lg font-semibold">Este navegador ainda não abriu o seu exame.</p>
            <p className="text-sm">Abra uma vez pelo link privado · depois é só o botão</p>
            <Link to="/acesso" className="pax-key pax-primary w-fit">Ir para a entrada</Link>
          </section>
        ) : null}
        {stored.isPending && token !== null ? <p role="status">Lendo a proposta gravada…</p> : null}
        {stored.isError ? <p role="alert">Não foi possível ler a proposta gravada · abra de novo pelo link privado</p> : null}
        {stored.isSuccess && records.length === 0 ? (
          <section className="pax-panel grid gap-2">
            <p className="text-lg font-semibold">Nenhuma proposta gravada neste exame.</p>
            <Link to="/clinica/proposta-de-lentes" className="pax-key pax-primary w-fit">Montar a proposta</Link>
          </section>
        ) : null}

        {first === undefined ? null : (
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo">
            {records.map(({ jaw, record }) => (
              <div key={jaw.id} className="pax-panel grid content-start gap-1" data-testid={`summary-${jaw.id}`}>
                <span className="pax-label">{jaw.label}</span>
                <span className="pax-num text-xl">{headline(record)}</span>
                <span className="pax-hint">{styleLabels[record.estilo]} · gravada em {new Date(record.feitoEm).toLocaleString("pt-BR")}</span>
              </div>
            ))}
            <div className="pax-panel grid content-start gap-1" data-testid="summary-profile">
              <span className="pax-label">Perfil do sorriso</span>
              <span className="pax-num text-xl">{records.map(({ record }): string => (record.perfil === undefined ? "Não escolhido" : profileLabels[record.perfil])).filter((v, i, all): boolean => all.indexOf(v) === i).join(" · ")}</span>
              <span className="pax-hint">{first.perfil === undefined ? "Escolha na Proposição de lentes" : profileHints[first.perfil]}</span>
              <span className="pax-hint" data-testid="summary-model">Modelo da lente · {first.modelo === undefined ? "Natural (não escolhido)" : modelLabels[first.modelo]}</span>
            </div>
            <div className="pax-panel grid content-start gap-1">
              <span className="pax-label">Cor</span>
              <span className="pax-num text-xl">{records.map(({ record }): string => record.cor).filter((v, i, all): boolean => all.indexOf(v) === i).join(" · ")}</span>
              <span className="pax-hint">Referência de tela · cor final na escala, em boca</span>
            </div>
          </section>
        )}

        {token === null ? null : (
          <section className="pax-panel grid gap-3" aria-label="Simulação na sua arcada">
            <div className="pax-head"><h2 className="pax-plate">Simulação nos seus dentes</h2><span className="pax-hint">É a sua arcada escaneada · cada peça é desenhada sobre o seu próprio dente</span></div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Antes e depois">
                <button type="button" data-testid="show-today" aria-pressed={!proposed} className={proposed ? "pax-key" : "pax-key pax-primary"} onClick={(): void => { setProposed(false); }}>Hoje</button>
                <button type="button" data-testid="show-proposal" aria-pressed={proposed} className={proposed ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setProposed(true); }}>Com a proposta</button>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Cor das peças novas">
                {toothSwatches.map((swatch) => <button key={swatch.label} type="button" data-testid={`shade-${swatch.label}`} aria-pressed={shade === swatch.label} className={shade === swatch.label ? "pax-key pax-primary" : "pax-key"} onClick={(): void => { setPicked(swatch.label); }}>{swatch.label}</button>)}
              </div>
            </div>
            <SharedArch token={token} screen="Resultado" selected={selected} onPick={setSelected} onScans={onScans} pieces={proposed ? pieces : undefined} tones={proposed ? tones : undefined} pieceColor={shadeColor} presets frame={19} />
            <p className="text-sm" role="status" data-testid="alignment">
              {aligned.length === 0 ? (first === undefined ? "Sem proposta gravada para simular" : "Peças entram quando a arcada terminar de separar os dentes…") : aligned.map(({ jaw, result }): string => `${jaw.label}: ${String(result.report.pieces)} peças nos seus dentes · face fora da curva ${num(result.report.faceBefore)} → ${num(result.report.faceAfter)} mm · degrau das bordas ${num(result.report.edgeBefore)} → ${num(result.report.edgeAfter)} mm`).join(" · ")}
            </p>
            {bite.map((line) => <p key={line} className="text-sm" role="status" data-testid="bite">{line} · folga na vertical, como o escaneamento registrou a mordida · ESTIMADO</p>)}
          </section>
        )}

        {records.map(({ jaw, record }) => {
          const fresher = fresh(record);
          if (fresher.length === 0) {
            return <section key={jaw.id} className="pax-panel grid gap-1" aria-label={`${jaw.label}: sem troca`}><h2 className="pax-plate w-fit">{jaw.label}</h2><p className="text-base">Nada troca · {list(record.dentes)} ficam como estão e servem de referência</p></section>;
          }
          return (
            <section key={jaw.id} className="pax-panel grid gap-3" aria-label={`${jaw.label}: peças`}>
              <div className="pax-head"><h2 className="pax-plate">{jaw.label} · peças</h2><span className="pax-hint">Números gravados · ESTIMADO</span></div>
              <ul className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3" data-testid={`pieces-${jaw.id}`}>
                {fresher.toSorted((a, b): number => a.fdi - b.fdi).map((t) => <li key={t.fdi} className="tabular-nums"><strong>{t.fdi}</strong> · {t.piece === "coroa" ? "Coroa" : "Lente"} · altura {num(t.heightNow)} → {num(t.height)} mm</li>)}
              </ul>
            </section>
          );
        })}

        {first === undefined ? null : (
          <footer className="flex flex-wrap items-center gap-2">
            <Link to="/clinica/proposta-de-lentes" className="pax-key">Mudar a proposta</Link>
            <Link to="/clinica/mapa-do-caso" className="pax-key">Mapa do caso</Link>
            <span className="pax-hint">Simulação de apresentação · alturas estimadas · confirmar em boca · osso não medido · mordida só na vertical</span>
          </footer>
        )}
      </div>
    </main>
  );
}
