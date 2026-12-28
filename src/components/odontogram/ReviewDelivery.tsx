import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Matrix4 } from "three";
import { allowsLens } from "@/lib/case-map";
import { useConfirmedCaseMap } from "@/lib/case-map-store";
import { judgeDeviation, meshDeviation } from "@/lib/limit-check";
import type { Deviation, LimitVerdict } from "@/lib/limit-check";
import { solidFromStl, transformSolid } from "@/lib/stl-solid";
import { pendingReview, reviewKey } from "@/lib/review-delivery";
import type { ReviewInput, ReviewRequest, ReviewResponse } from "@/lib/review-delivery";
import type { SolidMesh } from "@/lib/tooth-reconstruction";

type Props = Omit<ReviewInput, "toArch"> & { toArch: Matrix4 };
type RecordState = { mesh: SolidMesh; digest: string | null; confirmed: boolean; message: string };

function download(bytes: Uint8Array<ArrayBuffer>, input: ReviewInput, lab: boolean): void {
  const url = URL.createObjectURL(
    new Blob([bytes], { type: lab ? "application/zip" : "model/stl" }),
  );
  try {
    const link = document.createElement("a");
    link.href = url;
    const version = input.version.replaceAll(/[^A-Za-z0-9_-]/gu, "_").slice(0, 32);
    link.download =
      "lente-" + String(input.tooth) + "-" + version + (lab ? "-protetico.zip" : "-revisao.stl");
    link.click();
  } finally {
    setTimeout((): void => {
      URL.revokeObjectURL(url);
    }, 30_000);
  }
}

type Checked = { file: string; deviation: Deviation; verdict: LimitVerdict; at: string };
const mm3 = (value: number): string => value.toFixed(3).replace(".", ",") + " mm";

function saveRequest(input: ReviewInput, checked: Checked): void {
  const body = { pedido: "liberacao-de-ajuste", dente: input.tooth, versao: input.version, arquivoAjustado: checked.file, desvioMaximoMm: checked.deviation.maxMm, desvioP95Mm: checked.deviation.p95Mm, limiteMm: checked.verdict.limitMm, trava: input.caseLock?.trava ?? null, mapaDoCasoVersao: input.caseLock?.map.versao ?? null, criadoEm: checked.at };
  const url = URL.createObjectURL(new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "pedido-liberacao-" + String(input.tooth) + ".json";
  link.click();
  setTimeout((): void => { URL.revokeObjectURL(url); }, 30_000);
}

// Compares the STL the laboratory returned with the released piece and blocks acceptance outside the dentist's limit.
function AdjustedCheck({ input }: { input: ReviewInput }): ReactNode {
  const [checked, setChecked] = useState<Checked | null>(null);
  const [note, setNote] = useState<string | null>(null);
  async function read(file: File): Promise<void> {
    setChecked(null);
    try {
      const adjusted = solidFromStl(await file.arrayBuffer());
      const deviation = meshDeviation(transformSolid(input.mesh, new Matrix4().fromArray(input.toArch)), adjusted);
      setChecked({ file: file.name, deviation, verdict: judgeDeviation(deviation, input.caseLock ?? null), at: new Date().toISOString() });
      setNote(null);
    } catch {
      setNote("Não foi possível ler o STL ajustado.");
    }
  }
  const status = checked?.verdict.status;
  return (
    <section aria-label="Conferência da peça ajustada" className="grid gap-2 border-t pt-2 text-xs">
      <label className="grid gap-1">
        <span className="font-semibold">Conferir peça ajustada pelo laboratório</span>
        <input type="file" accept=".stl" onChange={(event): void => { const file = event.currentTarget.files?.[0]; if (file !== undefined) { void read(file); } }} />
      </label>
      {input.caseLock === undefined ? <p className="pax-hint">Sem mapa do caso confirmado · sem limite definido</p> : <p className="pax-hint">Trava {input.caseLock.trava}{input.caseLock.limites === null ? "" : " · tolerância " + mm3(input.caseLock.limites.toleranciaMm) + (input.caseLock.limites.trancados.length > 0 ? " · trancado: " + input.caseLock.limites.trancados.join(", ") : "")}</p>}
      {checked === null ? null : (
        <div role="status" data-testid="limit-result" className={status === "fora" ? "font-semibold text-red-800" : status === "dentro" ? "font-semibold text-emerald-800" : "font-semibold"}>
          <p>{status === "fora" ? "Fora do limite" : status === "dentro" ? "Dentro do limite" : "Medido · sem limite para comparar"}</p>
          <p>MEDIDO · desvio máximo {mm3(checked.deviation.maxMm)} · p95 {mm3(checked.deviation.p95Mm)}{checked.verdict.limitMm === null ? "" : " · limite " + mm3(checked.verdict.limitMm)}</p>
          <p className="pax-hint font-normal">Peça inteira · {checked.deviation.samples} pontos · mesma posição da arcada</p>
        </div>
      )}
      {checked === null ? null : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="pax-key grow disabled:cursor-not-allowed disabled:opacity-50" disabled={status === "fora"} onClick={(): void => { setNote("Peça ajustada aceita · " + new Date().toLocaleString("pt-BR") + " · " + checked.file); }}>Aceitar peça ajustada</button>
          {status === "fora" ? <button type="button" className="pax-key grow" onClick={(): void => { saveRequest(input, checked); setNote("Pedido de liberação baixado · aceite bloqueado até o dentista liberar."); }}>Pedir liberação ao dentista</button> : null}
        </div>
      )}
      {note === null ? null : <p role="status">{note}</p>}
    </section>
  );
}

function Actions({ input }: { input: ReviewInput }): ReactNode {
  const { mesh, tooth, version } = input;
  const [job, setJob] = useState<ReviewRequest | null>(null);
  const [state, setState] = useState<RecordState | null>(null);
  const record = state?.mesh === mesh ? state : null;
  const busy = job?.input.mesh === mesh;
  const blocker = pendingReview(input);
  const ready = record?.digest ?? null;

  useEffect((): (() => void) | undefined => {
    if (job === null || job.input.mesh !== mesh) {
      return undefined;
    }
    let active = true;
    let worker: Worker | undefined;
    const fail = (): void => {
      finish({ error: "Verificação interrompida. Tente novamente." });
    };
    const timer = setTimeout(fail, 45_000);
    function stop(): void {
      active = false;
      clearTimeout(timer);
      worker?.terminate();
    }
    function finish(reply: ReviewResponse): void {
      if (!active || job === null) {
        return;
      }
      stop();
      setJob(null);
      let message: string;
      let digest: string | null = null;
      if ("error" in reply) {
        message = reply.error;
      } else {
        digest = reply.digest;
        message = reply.blocker ?? "Malha conferida. Revise o contorno cervical.";
        if (reply.bytes !== null) {
          const lab = job.action.kind === "lab";
          try {
            download(reply.bytes, job.input, lab);
            message = lab
              ? "Download do pacote local solicitado."
              : "STL de revisão solicitado. " + message;
          } catch {
            message = "Falha ao iniciar o download local.";
          }
        }
      }
      setState({ mesh, digest, confirmed: false, message });
    }
    async function start(): Promise<void> {
      if (job === null) {
        return;
      }
      try {
        if (typeof Worker === "undefined") {
          const { prepareReview } = await import("@/lib/review-package");
          if (active) {
            finish(await prepareReview(job));
          }
        } else {
          worker = new Worker(new URL("../../lib/review-delivery.worker.ts", import.meta.url), {
            type: "module",
          });
          worker.addEventListener("error", fail);
          worker.addEventListener("messageerror", fail);
          worker.addEventListener("message", (event: MessageEvent<ReviewResponse>): void => {
            finish(event.data);
          });
          // Structured clone leaves the viewport buffers attached.
          worker.postMessage(job, []);
        }
      } catch {
        fail();
      }
    }
    void start();
    return stop;
  }, [job, mesh]);

  return (
    <section aria-label="Entrega da lente" aria-busy={busy} className="grid gap-2 text-xs">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="pax-key grow"
          disabled={busy}
          onClick={(): void => {
            setJob({ input, action: { kind: "review" } });
          }}
        >
          Baixar para revisão
        </button>
        {blocker === null && ready === null && (
          <button
            type="button"
            className="pax-key grow"
            disabled={busy}
            onClick={(): void => {
              setJob({ input, action: { kind: "check" } });
            }}
          >
            Conferir malha
          </button>
        )}
      </div>
      <p className="pax-hint" role="status">
        {busy
          ? "Conferindo esta versão…"
          : (record?.message ?? blocker ?? "Confira a malha antes de liberar.")}
      </p>
      {blocker === null && ready !== null && record !== null && (
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={record.confirmed}
            disabled={busy}
            onChange={(event): void => {
              setState({ ...record, confirmed: event.currentTarget.checked });
            }}
          />
          Revisei o FDI, o encaixe e a margem estimada da lente {tooth} · {version}.
        </label>
      )}
      <button
        type="button"
        className="pax-key w-full disabled:cursor-not-allowed disabled:opacity-50"
        disabled={busy || blocker !== null || ready === null || record?.confirmed !== true}
        onClick={(): void => {
          if (ready !== null && record?.confirmed === true && blocker === null) {
            setJob({ input, action: { kind: "lab", confirmedDigest: ready } });
          }
        }}
      >
        Liberar ao protético
      </button>
      <p className="pax-hint">
        O pacote ZIP inclui STL, GLB colorido e JSON técnico{input.caseLock === undefined ? "" : ", com o mapa do caso e a trava do design"}. Apenas download local, sem envio.
      </p>
      <AdjustedCheck input={input} />
    </section>
  );
}

export function ReviewDelivery(props: Props): ReactNode {
  const map = useConfirmedCaseMap();
  if (map !== null && !allowsLens(map, props.tooth)) {
    return <p role="status" className="pax-well pax-stack p-2 text-xs">Dente {props.tooth} fora do plano confirmado · versão {map.versao} · sem entrega e sem crédito</p>;
  }
  const planned = map?.dentes.find((t): boolean => t.fdi === props.tooth);
  const input: ReviewInput = { ...props, toArch: props.toArch.toArray() };
  if (map !== null && planned !== undefined && planned.trava !== null) { input.caseLock = { map, trava: planned.trava, limites: planned.limites }; }
  return <Actions key={reviewKey(input)} input={input} />;
}
