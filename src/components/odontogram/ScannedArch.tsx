import { registerScan } from "@/lib/tissue-review";
import { useCountedProgress } from "./processing-activity";
import { Suspense, useCallback, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { scanPair } from "@/lib/exam-catalog";
import { ScanCanvas } from "./ScanCanvas";
import { useReconstructionLog } from "./use-reconstruction-log";
import type { JawScan } from "./real-tooth";
import type { Props } from "./ScanCanvas";
export type { Marking } from "./ScanCanvas";

function LoadedScan(props: Props): ReactNode {
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const { data } = useSuspenseQuery({
    queryKey: ["exams", props.token],
    queryFn: (): ReturnType<typeof list> => list({ data: { token: props.token } }),
  });
  const pair = scanPair(data.exams);
  // Every reconstruction of the open arch leaves a dated record in the private exam.
  const log = useReconstructionLog(props.token, data.exams, { upper: pair.upper?.id, lower: pair.lower?.id }, props.screen ?? "Odontograma", props.onLogged);
  const outer = useRef({ onScan: props.onScan, onReleaseScan: props.onReleaseScan });
  useEffect((): void => { outer.current = { onScan: props.onScan, onReleaseScan: props.onReleaseScan }; });
  const { onScan: record, onRelease: forget } = log;
  const onScan = useCallback((scan: JawScan): void => { record(scan); outer.current.onScan?.(scan); }, [record]);
  const onReleaseScan = useCallback((scan: JawScan): void => { forget(scan); outer.current.onReleaseScan?.(scan); }, [forget]);
  const load = async (id: string | undefined): Promise<ArrayBuffer | null> => {
    if (id === undefined) {
      return null;
    }
    const signed = await fileUrl({ data: { token: props.token, examId: id, download: false } });
    const response = await fetch(signed.url);
    if (!response.ok) {
      throw new Error("Não foi possível carregar a arcada. Reabra o exame.");
    }
    const buffer = await response.arrayBuffer();
    await registerScan(buffer, props.token, id);
    return buffer;
  };
  const { data: buffers } = useSuspenseQuery({
    queryKey: ["scan-buffers", props.token, pair.upper?.id, pair.lower?.id],
    queryFn: async (): Promise<{ upper: ArrayBuffer | null; lower: ArrayBuffer | null }> => {
      const [upper, lower] = await Promise.all([load(pair.upper?.id), load(pair.lower?.id)]);
      return { upper, lower };
    },
    staleTime: Infinity,
    gcTime: 0,
  });
  if (buffers.upper === null && buffers.lower === null) {
    return (
      <span className="pax-hint">Envie as arcadas superior e inferior na central de exames.</span>
    );
  }
  return <ScanCanvas props={{ ...props, onScan, onReleaseScan }} buffers={buffers} />;
}

function ScanLoading(): ReactNode {
  useCountedProgress("split", 0, 1);
  return (
    <span role="status" className="sr-only">
      Abrindo exame…
    </span>
  );
}

export default function ScannedArch(props: Props): ReactNode {
  return (
    <Suspense fallback={<ScanLoading />}>
      <LoadedScan {...props} />
    </Suspense>
  );
}
