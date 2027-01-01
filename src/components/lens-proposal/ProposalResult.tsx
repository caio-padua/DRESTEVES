import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { ReactNode } from "react";
import { useExamAccess } from "@/lib/exam-access";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { lensProposalSchema, profileHints, profileLabels, styleLabels } from "@/lib/lens-proposal";
import type { LensProposalRecord, ToothProposal } from "@/lib/lens-proposal";
import { SharedArch } from "../odontogram/SharedArch";
import { SmileDrawing } from "./SmileDrawing";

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
            </div>
            <div className="pax-panel grid content-start gap-1">
              <span className="pax-label">Cor</span>
              <span className="pax-num text-xl">{records.map(({ record }): string => record.cor).filter((v, i, all): boolean => all.indexOf(v) === i).join(" · ")}</span>
              <span className="pax-hint">Referência de tela · cor final na escala, em boca</span>
            </div>
          </section>
        )}

        {records.map(({ jaw, record }) => {
          const pieces = fresh(record);
          if (pieces.length === 0) {
            return <section key={jaw.id} className="pax-panel grid gap-1" aria-label={`${jaw.label}: sem troca`}><h2 className="pax-plate w-fit">{jaw.label}</h2><p className="text-base">Nada troca · {list(record.dentes)} ficam como estão e servem de referência</p></section>;
          }
          return (
            <section key={jaw.id} className="pax-panel grid gap-3" aria-label={`${jaw.label}: antes e depois`}>
              <div className="pax-head"><h2 className="pax-plate">{jaw.label} · antes e depois</h2><span className="pax-hint">Desenho feito dos números gravados · ESTIMADO</span></div>
              <div className="grid gap-3 lg:grid-cols-2">
                <figure className="min-w-0"><figcaption className="pax-label">Hoje</figcaption><SmileDrawing jaw={jaw.id} teeth={record.dentes} proposed={false} shade={record.cor} label={`${jaw.label} hoje`} /></figure>
                <figure className="min-w-0"><figcaption className="pax-label">Proposta · {record.cor}</figcaption><SmileDrawing jaw={jaw.id} teeth={record.dentes} proposed shade={record.cor} label={`${jaw.label} com a proposta`} /></figure>
              </div>
              <ul className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3" data-testid={`pieces-${jaw.id}`}>
                {pieces.toSorted((a, b): number => a.fdi - b.fdi).map((t) => <li key={t.fdi} className="tabular-nums"><strong>{t.fdi}</strong> · {t.piece === "coroa" ? "Coroa" : "Lente"} · altura {num(t.heightNow)} → {num(t.height)} mm</li>)}
              </ul>
            </section>
          );
        })}

        {token === null ? null : (
          <section className="pax-panel grid gap-3" aria-label="Arcada em 3D">
            <div className="pax-head"><h2 className="pax-plate">Sua arcada em 3D</h2><span className="pax-hint">É a arcada escaneada de hoje · as peças novas ainda não são desenhadas nela</span></div>
            <SharedArch token={token} screen="Resultado" selected={selected} onPick={setSelected} />
          </section>
        )}

        {first === undefined ? null : (
          <footer className="flex flex-wrap items-center gap-2">
            <Link to="/clinica/proposta-de-lentes" className="pax-key">Mudar a proposta</Link>
            <Link to="/clinica/mapa-do-caso" className="pax-key">Mapa do caso</Link>
            <span className="pax-hint">Alturas estimadas pela arcada · confirmar em boca · mordida e osso não medidos</span>
          </footer>
        )}
      </div>
    </main>
  );
}
