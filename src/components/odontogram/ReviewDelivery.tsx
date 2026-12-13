import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Matrix4 } from "three";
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
        O pacote ZIP inclui STL, GLB colorido e JSON técnico. Apenas download local, sem envio.
      </p>
    </section>
  );
}

export function ReviewDelivery(props: Props): ReactNode {
  const input: ReviewInput = { ...props, toArch: props.toArch.toArray() };
  return <Actions key={reviewKey(input)} input={input} />;
}
