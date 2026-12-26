import { z } from "zod";

/** Tolerance, in millimetres, under which a generated piece counts as following the scanned surface. */
export const FIT_LIMIT_MM = 0.25;

const spread = z.object({ medianaMm: z.number(), p95Mm: z.number(), maxMm: z.number() });
const jaw = z.object({
  arcada: z.enum(["upper", "lower"]),
  sha256: z.string(),
  triangulos: z.number(),
  dentes: z.array(z.number()),
  ausentes: z.array(z.number()),
  solidosFechados: z.number(),
  nota: z.number(),
  aprovada: z.boolean(),
  pendencias: z.array(z.string()),
  segundos: z.number(),
});
const lens = z.object({
  dente: z.number(),
  perfis: z.array(z.object({ perfil: z.string(), espessuraMm: z.number(), fechada: z.boolean(), volumeMm3: z.number() })),
  assentamento: spread.nullable(),
  espessuraMaxMm: z.number().nullable(),
  margem: z.object({ dentro: z.number(), amostras: z.number(), piorMm: z.number(), completa: z.boolean() }).nullable(),
});
const crown = z.object({
  dente: z.number(),
  fechada: z.boolean(),
  volumeMm3: z.number(),
  fidelidade: spread.nullable(),
  implante: z
    .union([
      z.object({ fechada: z.boolean(), volumeAntesMm3: z.number(), volumeDepoisMm3: z.number() }),
      z.object({ erro: z.string() }),
    ])
    .nullable(),
});
const run = z.object({
  versao: z.literal("pax-vistoria/1"),
  executadoEm: z.string(),
  revisao: z.string(),
  arcadas: z.array(jaw),
  lentes: z.array(lens),
  coroas: z.array(crown),
});

export type EngineRun = z.infer<typeof run>;
export type LensResult = z.infer<typeof lens>;
export type CrownResult = z.infer<typeof crown>;
export type Verdict = "ok" | "fora" | "nao-medido";

export const verdictLabels: Readonly<Record<Verdict, string>> = { ok: "Dentro", fora: "Fora", "nao-medido": "Não medido" };

/** Whether the lens inner face follows the scanned enamel, judged at the 95th percentile.
 * @param row One measured lens.
 * @returns Verdict; "nao-medido" when no distance was taken.
 */
export function lensSeat(row: LensResult): Verdict {
  if (row.assentamento === null) {
    return "nao-medido";
  }
  return row.assentamento.p95Mm <= FIT_LIMIT_MM ? "ok" : "fora";
}

/** Whether the lens cervical edge follows the estimated margin along its whole length.
 * @param row One measured lens.
 * @returns Verdict; "nao-medido" when the margin could not be compared.
 */
export function lensMargin(row: LensResult): Verdict {
  if (row.margem === null) {
    return "nao-medido";
  }
  return row.margem.completa ? "ok" : "fora";
}

/** Whether the filled crown follows the enamel the scanner captured above the cervical plane.
 * @param row One measured crown.
 * @returns Verdict; "nao-medido" when no distance was taken.
 */
export function crownFidelity(row: CrownResult): Verdict {
  if (row.fidelidade === null) {
    return "nao-medido";
  }
  return row.fidelidade.p95Mm <= FIT_LIMIT_MM ? "ok" : "fora";
}

/** Whether the implant cut left a closed crown with material actually removed.
 * @param row One measured crown.
 * @returns Verdict; "nao-medido" when the tooth had no implant seat.
 */
export function crownImplant(row: CrownResult): Verdict {
  if (row.implante === null) {
    return "nao-medido";
  }
  if ("erro" in row.implante) {
    return "fora";
  }
  return row.implante.fechada && row.implante.volumeDepoisMm3 < row.implante.volumeAntesMm3 ? "ok" : "fora";
}

export type RunSummary = {
  dentes: number;
  solidosFechados: number;
  arcadasAprovadas: number;
  lentes: number;
  lentesFechadas: number;
  lentesAssentadas: number;
  lentesNaMargem: number;
  coroas: number;
  coroasFechadas: number;
  coroasFieis: number;
  coroasComImplante: number;
};

function count<T>(rows: ReadonlyArray<T>, test: (row: T) => boolean): number {
  return rows.filter((row): boolean => test(row)).length;
}

/** Counts of one run, so the screen and the documents quote the same totals.
 * @param item Stored run.
 * @returns Totals per stage.
 */
export function runSummary(item: EngineRun): RunSummary {
  return {
    dentes: item.arcadas.reduce((sum, row): number => sum + row.dentes.length, 0),
    solidosFechados: item.arcadas.reduce((sum, row): number => sum + row.solidosFechados, 0),
    arcadasAprovadas: count(item.arcadas, (row): boolean => row.aprovada),
    lentes: item.lentes.length,
    lentesFechadas: count(item.lentes, (row): boolean => row.perfis.length > 0 && row.perfis.every((p): boolean => p.fechada)),
    lentesAssentadas: count(item.lentes, (row): boolean => lensSeat(row) === "ok"),
    lentesNaMargem: count(item.lentes, (row): boolean => lensMargin(row) === "ok"),
    coroas: item.coroas.length,
    coroasFechadas: count(item.coroas, (row): boolean => row.fechada),
    coroasFieis: count(item.coroas, (row): boolean => crownFidelity(row) === "ok"),
    coroasComImplante: count(item.coroas, (row): boolean => crownImplant(row) === "ok"),
  };
}

/** Parses stored run files and orders them newest first.
 * @param files Raw file contents.
 * @returns Valid runs, newest first.
 */
export function parseRuns(files: ReadonlyArray<unknown>): Array<EngineRun> {
  return files
    .map((file): EngineRun => run.parse(file))
    .toSorted((a, b): number => b.executadoEm.localeCompare(a.executadoEm));
}

/** Every run recorded in the repository, newest first. */
export const engineRuns: ReadonlyArray<EngineRun> = parseRuns(
  Object.values(import.meta.glob<unknown>("../data/engine-runs/*.json", { eager: true, import: "default" })),
);
