import { z } from "zod";
import { FIT_LIMIT_MM } from "./engine-runs";

/** Cement space, in millimetres, accepted around the planned value when the inner face is measured against the scan. */
export const CEMENT_RANGE_MM: readonly [number, number] = [0.03, 0.12];

const lens = z.object({
  dente: z.number(),
  construida: z.boolean(),
  situacao: z.enum(["ENCAIXA", "AJUSTA", "NAO_ENCAIXA", "SEM_PROVA"]).nullable(),
  internaP50Mm: z.number().nullable(),
  internaP95Mm: z.number().nullable(),
  internaMaxMm: z.number().nullable(),
  linhaForaDoDente: z.number().nullable(),
  ganchoMm: z.number().nullable(),
  motivo: z.string().nullable(),
});
const version = z.object({ id: z.string(), autor: z.string(), descricao: z.string(), lentes: z.array(lens) });
const crown = z.union([
  z.object({
    dente: z.number(),
    deQue: z.string(),
    copiadoPct: z.number(),
    esticouLarguraPct: z.number(),
    situacao: z.string(),
    copiadaP50Mm: z.number().nullable(),
    copiadaP95Mm: z.number().nullable(),
  }),
  z.object({ dente: z.number(), erro: z.string() }),
]);
const comparison = z.object({
  versao: z.literal("pax-comparativo/1"),
  executadoEm: z.string(),
  revisao: z.string(),
  folgaPlanejadaMm: z.number(),
  separacaoUsada: z.string(),
  perfil: z.string(),
  arcadas: z.array(z.object({ arcada: z.enum(["upper", "lower"]), sha256: z.string(), triangulos: z.number() })),
  versoes: z.array(version),
  separacaoR7: z.array(
    z.object({
      arcada: z.enum(["upper", "lower"]),
      cliques: z.number(),
      dentesEncontrados: z.number(),
      segundos: z.number(),
      concordaDenteOuGengivaPct: z.number(),
      areaDenteLovableMm2: z.number(),
      areaDenteR7Mm2: z.number(),
      mesmoNumeroPct: z.number(),
      margensFechadas: z.number(),
      margens: z.number(),
    }),
  ),
  retalhosR8: z.array(
    z.object({
      arcada: z.enum(["upper", "lower"]),
      retalhos: z.number(),
      areaMedianaMm2: z.number(),
      areaForaDoDonoPct: z.number(),
      retalhosComDoisDentes: z.number(),
    }),
  ),
  coroasR9: z.array(crown),
  naoRecebidas: z.array(z.string()),
  fotos: z.array(z.string()),
  limitacoes: z.array(z.string()).optional(),
});

export type EngineComparison = z.infer<typeof comparison>;
export type ComparedVersion = z.infer<typeof version>;
export type ComparedLens = z.infer<typeof lens>;

/** Whether the measured inner face follows the scanned enamel, by the same rule as the engine runs.
 * @param row One lens of one version.
 * @returns True when 95% of the inner face is within the fit limit.
 */
export function followsEnamel(row: ComparedLens): boolean {
  return row.internaP95Mm !== null && row.internaP95Mm <= FIT_LIMIT_MM;
}

/** Whether the measured inner face leaves room for cement over the scanned enamel.
 * @param row One lens of one version.
 * @returns True when the central distance sits inside the cement range.
 */
export function hasCementSpace(row: ComparedLens): boolean {
  return row.internaP50Mm !== null && row.internaP50Mm >= CEMENT_RANGE_MM[0] && row.internaP50Mm <= CEMENT_RANGE_MM[1];
}

export type VersionSummary = { lentes: number; construidas: number; seguemEsmalte: number; comEspacoDeCimento: number; encaixam: number; comProva: boolean };

/** Totals of one version, so the screen and the documents quote the same numbers.
 * @param item One compared version.
 * @returns Counts per criterion.
 */
export function versionSummary(item: ComparedVersion): VersionSummary {
  const count = (test: (row: ComparedLens) => boolean): number => item.lentes.filter((row): boolean => test(row)).length;
  return {
    lentes: item.lentes.length,
    construidas: count((row): boolean => row.construida),
    seguemEsmalte: count(followsEnamel),
    comEspacoDeCimento: count(hasCementSpace),
    encaixam: count((row): boolean => row.situacao === "ENCAIXA"),
    comProva: item.lentes.some((row): boolean => row.situacao !== null),
  };
}

/** Parses stored comparison files and orders them newest first.
 * @param files Raw file contents.
 * @returns Valid comparisons, newest first.
 */
export function parseComparisons(files: ReadonlyArray<unknown>): Array<EngineComparison> {
  return files
    .map((file): EngineComparison => comparison.parse(file))
    .toSorted((a, b): number => b.executadoEm.localeCompare(a.executadoEm));
}

/** Every version comparison recorded in the repository, newest first. */
export const engineComparisons: ReadonlyArray<EngineComparison> = parseComparisons(
  Object.values(import.meta.glob<unknown>("../data/engine-comparisons/*.json", { eager: true, import: "default" })),
);
