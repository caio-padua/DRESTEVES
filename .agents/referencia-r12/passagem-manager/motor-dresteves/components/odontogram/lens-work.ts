import { Matrix4 } from "three";
import type { SolidMesh } from "@/motor-dresteves/lib/tooth-reconstruction";
import { reformVeneer } from "@/motor-dresteves/lib/veneer-reform";
import type { VeneerReform } from "@/motor-dresteves/lib/veneer-reform";
import { measureMeshMargin } from "@/motor-dresteves/lib/veneer-coverage";
import type { MarginCoverage } from "@/motor-dresteves/lib/veneer-coverage";
import type { Inspection } from "@/motor-dresteves/lib/scan-inspection";
import { clearPieceContacts } from "@/motor-dresteves/lib/implant-crown-boolean";
import type { FitPlan } from "@/motor-dresteves/lib/fit-planning";

export type LensJob = {
  source: SolidMesh;
  design: VeneerReform;
  tooth: number;
  support: Float32Array | undefined;
  inspection: Inspection | undefined;
  matrix: Array<number>;
  neighbours?: ReadonlyArray<SolidMesh>;
  plan?: FitPlan;
};
export type LensReply = ReturnType<typeof reformVeneer> & { coverage: MarginCoverage | null; plan?: FitPlan; contactTrimmed?: boolean };

export async function calculateLens(input: LensJob): Promise<LensReply> {
  const { source, design, tooth, support, inspection, matrix } = input;
  const result = reformVeneer(source, design, tooth, support);
  const contacts = input.plan === undefined ? { mesh: result.mesh, trimmed: false } : await clearPieceContacts(result.mesh, input.neighbours ?? [], input.plan.settings.contactMm);
  const coverage =
    inspection === undefined || contacts.trimmed
      ? null
      : measureMeshMargin(
          inspection.margin,
          result.mesh,
          new Matrix4().fromArray(matrix),
          inspection.marginBreaks,
        );
  const reply: LensReply = { ...result, mesh: contacts.mesh, coverage, contactTrimmed: contacts.trimmed };
  if (input.plan !== undefined) { reply.plan = input.plan; }
  return reply;
}
