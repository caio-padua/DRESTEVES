import type { MarginCoverage } from "./veneer-coverage";
import type { VeneerReform } from "./veneer-reform";
import type { SolidMesh } from "./tooth-reconstruction";
import type { FitPlan } from "./fit-planning";
import { cervicalCheckOf } from "./case-map";
import type { CaseMap, CervicalCheck, Limits, LockMode } from "./case-map";

/** Confirmed case map and the design lock of this piece, carried into the laboratory package. */
export type CaseLock = { map: CaseMap; trava: LockMode; limites: Limits | null };

export type ReviewInput = {
  mesh: SolidMesh;
  toArch: Array<number>;
  tooth: number;
  coverage: MarginCoverage | null;
  warning: string | null;
  design: VeneerReform;
  thickness: number;
  version: string;
  color: string;
  plan?: FitPlan;
  caseLock?: CaseLock;
};

export type ReviewAction = { kind: "check" | "review" } | { kind: "lab"; confirmedDigest: string };
export type ReviewRequest = { input: ReviewInput; action: ReviewAction };
export type ReviewResponse =
  | { error: string }
  | {
      bytes: Uint8Array<ArrayBuffer> | null;
      digest: string | null;
      blocker: string | null;
    };

export function reviewKey(input: ReviewInput): string {
  const { toArch, tooth, coverage, warning, design, thickness, version, color } = input;
  return JSON.stringify({ toArch, tooth, coverage, warning, design, thickness, version, color, plan: input.plan ?? null, caseLock: input.caseLock ?? null });
}

export const NO_CERVICAL_CHECK = "Falta conferir a cervical deste dente no Mapa do caso.";

/**
 * The dentist's check of this tooth's cervical line, carried by the confirmed case map. Only a checked tooth releases a package.
 * @param input Piece under review.
 * @returns The check, or undefined when the tooth was not checked.
 */
export function cervicalCheck(input: Pick<ReviewInput, "caseLock" | "tooth">): CervicalCheck | undefined {
  return input.caseLock === undefined ? undefined : cervicalCheckOf(input.caseLock.map, input.tooth);
}

export function pendingReview(input: ReviewInput): string | null {
  const { coverage: c, warning } = input;
  if (warning !== null) {
    return warning.trim() || "Verifique o alerta da reforma.";
  }
  if (!c) {
    return "Falta o traçado cervical de referência.";
  }
  if (
    !c.complete ||
    c.pendingSegments.length > 0 ||
    c.gapMm !== 0 ||
    c.toleranceMm !== 0.25 ||
    !Number.isFinite(c.upperBoundMm) ||
    c.upperBoundMm > 0.25 ||
    c.upperBoundMm < c.worstMm ||
    Math.abs(c.referenceMm - c.analysedMm) > 1e-6 ||
    c.cervicalMm > c.perimeterMm + 1e-6 ||
    c.pendingMm !== 0 ||
    !Number.isInteger(c.sampled) ||
    c.sampled < 2 ||
    c.within !== c.sampled ||
    !Number.isFinite(c.worstMm) ||
    c.worstMm < 0 ||
    c.worstMm > 0.25 ||
    ![c.referenceMm, c.cervicalMm, c.perimeterMm, c.analysedMm].every(
      (d): boolean => Number.isFinite(d) && d > 0,
    )
  ) {
    return "Há trechos cervicais pendentes ou acima de 0,25 mm.";
  }
  if (cervicalCheck(input) === undefined) {
    return NO_CERVICAL_CHECK;
  }
  if (!/^V[1-9][0-9]*$/u.test(input.version)) {
    return "Salve a versão para liberar o pacote.";
  }
  return null;
}
