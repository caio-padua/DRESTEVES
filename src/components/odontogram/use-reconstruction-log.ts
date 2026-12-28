import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isFdi } from "@/lib/arch-split";
import type { ClinicalExam } from "@/lib/exam-catalog";
import { examFileUrl, finishExamUpload, prepareExamUpload } from "@/lib/exams.functions";
import { ENGINE_STAMP, readReconstruction, reconstructionExams, reconstructionFile, shouldStore } from "@/lib/reconstruction-log";
import type { Reconstruction, ReconstructionJaw } from "@/lib/reconstruction-log";
import type { JawScan } from "./real-tooth";

/** What happened to the record of the reconstruction on screen. */
export type LogState = "gravado" | "igual" | "falhou";
type Scans = Partial<Record<"upper" | "lower", JawScan>>;
type Files = { upper: string | undefined; lower: string | undefined };
type Log = { onScan: (scan: JawScan) => void; onRelease: (scan: JawScan) => void };

function describe(scan: JawScan, file: string): ReconstructionJaw {
  const position = scan.geometry.getAttribute("position");
  return {
    arcada: scan.jaw,
    arquivo: file,
    triangulos: position.count / 3,
    dentes: [...(scan.surfaces?.keys() ?? [])].filter((label) => isFdi(label)).toSorted((a, b) => a - b),
    ausentes: [...scan.seg.missing].toSorted((a, b) => a - b),
    preenchidos: scan.bodies.size,
    nota: scan.seg.audit.score,
    aprovada: scan.seg.audit.approved,
    revisada: scan.reviewed === true,
    pendencias: [...scan.seg.audit.issues],
  };
}

/**
 * Stores a dated record in the private exam every time the open arch is reconstructed with a new result, so one date can be compared with another.
 * @param token Private access.
 * @param exams Files of the exam.
 * @param files Scan file of each arch.
 * @param screen Screen that reconstructed the arch.
 * @param onState Told whether the record was stored, was the same as the last one, or failed.
 * @returns Handlers that receive each reconstructed arch.
 */
export function useReconstructionLog(token: string, exams: ReadonlyArray<ClinicalExam>, files: Files, screen: string, onState: ((state: LogState) => void) | undefined): Log {
  const prepare = useServerFn(prepareExamUpload);
  const finish = useServerFn(finishExamUpload);
  const fileUrl = useServerFn(examFileUrl);
  const client = useQueryClient();
  const [scans, setScans] = useState<Scans>({});
  const done = useRef<{ upper: JawScan | undefined; lower: JawScan | undefined }>({ upper: undefined, lower: undefined });
  const latestExams = useRef(exams);
  const tell = useRef(onState);
  useEffect((): void => { latestExams.current = exams; tell.current = onState; });
  const onScan = useCallback((scan: JawScan): void => { setScans((all): Scans => (all[scan.jaw] === scan ? all : { ...all, [scan.jaw]: scan })); }, []);
  const onRelease = useCallback((scan: JawScan): void => {
    setScans((all): Scans => {
      if (all[scan.jaw] !== scan) { return all; }
      const other = scan.jaw === "upper" ? all.lower : all.upper;
      return other === undefined ? {} : { [other.jaw]: other };
    });
  }, []);
  const { upper, lower } = files;
  useEffect((): void => {
    const up = scans.upper;
    const low = scans.lower;
    if ((upper !== undefined && up === undefined) || (lower !== undefined && low === undefined) || (up === undefined && low === undefined)) { return; }
    if (done.current.upper === up && done.current.lower === low) { return; }
    done.current = { upper: up, lower: low };
    const next: Reconstruction = {
      versao: "pax-reconstrucao/1",
      feitoEm: new Date().toISOString(),
      motor: ENGINE_STAMP,
      tela: screen,
      arcadas: [...(up === undefined || upper === undefined ? [] : [describe(up, upper)]), ...(low === undefined || lower === undefined ? [] : [describe(low, lower)])],
    };
    void (async (): Promise<void> => {
      try {
        const newest = reconstructionExams(latestExams.current)[0];
        let latest: Reconstruction | null = null;
        if (newest !== undefined) {
          const signed = await fileUrl({ data: { token, examId: newest.id, download: false } });
          latest = readReconstruction(await (await fetch(signed.url)).text());
        }
        if (!shouldStore(latest, next)) { tell.current?.("igual"); return; }
        const name = reconstructionFile(next.feitoEm);
        // The private bucket only takes the file types the exam centre already sends.
        const body = new Blob([JSON.stringify(next, null, 2)], { type: "application/octet-stream" });
        const target = await prepare({ data: { token, name, size: body.size } });
        const sent = await supabase.storage.from("clinical-exams").uploadToSignedUrl(target.path, target.uploadToken, body, { contentType: "application/octet-stream" });
        if (sent.error !== null) { throw new Error("Envio recusado."); }
        await finish({ data: { token, path: target.path, name, size: body.size, category: "report", notes: `Reconstrução da arcada · ${screen} · ${next.feitoEm}`, requestId: null } });
        tell.current?.("gravado");
        await client.invalidateQueries({ queryKey: ["exams", token] });
      } catch {
        tell.current?.("falhou");
      }
    })();
  }, [scans, upper, lower, screen, token, fileUrl, prepare, finish, client]);
  return { onScan, onRelease };
}
