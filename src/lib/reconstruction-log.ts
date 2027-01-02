// Registro datado de cada reconstrução da arcada do exame: o que o motor separou e preencheu, para comparar uma data com a outra.
import { z } from "zod";
import type { ClinicalExam } from "./exam-catalog";

/** Stamp of the separation and fill in use; change it whenever either changes, so the history shows which engine produced a record. */
export const ENGINE_STAMP = "motor-2027-01-02-pintura-como-tecido-revisado";

const jaw = z.object({
  arcada: z.enum(["upper", "lower"]),
  arquivo: z.string(),
  triangulos: z.number(),
  dentes: z.array(z.number()),
  ausentes: z.array(z.number()),
  preenchidos: z.number(),
  nota: z.number(),
  aprovada: z.boolean(),
  revisada: z.boolean(),
  pendencias: z.array(z.string()),
});
const record = z.object({
  versao: z.literal("pax-reconstrucao/1"),
  feitoEm: z.string(),
  motor: z.string(),
  tela: z.string(),
  arcadas: z.array(jaw),
});

export type ReconstructionJaw = z.infer<typeof jaw>;
export type Reconstruction = z.infer<typeof record>;
export type Trend = "primeiro" | "igual" | "melhorou" | "piorou" | "misto";

export const trendLabels: Readonly<Record<Trend, string>> = { primeiro: "Primeiro registro", igual: "Igual", melhorou: "Melhorou", piorou: "Piorou", misto: "Melhorou e piorou" };

/** Reads a stored record.
 * @param text File contents.
 * @returns The record, or null when the file is not one.
 */
export function readReconstruction(text: string): Reconstruction | null {
  try {
    const parsed = record.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Private file name of a record made at a given moment.
 * @param iso Moment the reconstruction ended.
 * @returns File name.
 */
export function reconstructionFile(iso: string): string {
  return `reconstrucao-${iso.replaceAll(/[:.]/gu, "-")}.json`;
}

/** Stored records among the exam files.
 * @param exams Files of the private exam.
 * @returns Record files, newest first.
 */
export function reconstructionExams(exams: ReadonlyArray<ClinicalExam>): Array<ClinicalExam> {
  return exams
    .filter((e) => e.status === "received" && e.storage_path !== null && /^reconstrucao-[\w-]+\.json$/iu.test(e.file_name ?? ""))
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at));
}

const result = (item: Reconstruction): string => JSON.stringify([item.motor, item.arcadas.toSorted((a, b) => a.arcada.localeCompare(b.arcada))]);

/** Whether a new reconstruction is worth a new record: the first one, a different result, or the first of another day.
 * @param latest Newest stored record, or null.
 * @param next Reconstruction just made.
 * @returns Whether to store it.
 */
export function shouldStore(latest: Reconstruction | null, next: Reconstruction): boolean {
  return latest === null || result(latest) !== result(next) || latest.feitoEm.slice(0, 10) !== next.feitoEm.slice(0, 10);
}

/** Compares one arch with the same arch in the record before it: score, separated teeth, filled teeth and open issues.
 * @param before Same arch in the earlier record, or undefined.
 * @param after Arch in the later record.
 * @returns Whether it got better, worse, both or stayed.
 */
export function jawTrend(before: ReconstructionJaw | undefined, after: ReconstructionJaw): Trend {
  if (before === undefined) {
    return "primeiro";
  }
  const steps = [after.nota - before.nota, after.dentes.length - before.dentes.length, after.preenchidos - before.preenchidos, before.pendencias.length - after.pendencias.length];
  const better = steps.some((step) => step > 0);
  const worse = steps.some((step) => step < 0);
  if (better && worse) {
    return "misto";
  }
  return better ? "melhorou" : worse ? "piorou" : "igual";
}
