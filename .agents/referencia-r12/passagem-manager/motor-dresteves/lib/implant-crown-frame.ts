import { Matrix4, Quaternion, Vector3 } from "three";
import type { AnatomicalImplantSeat } from "@/motor-dresteves/lib/implant-placement";
import type { SolidMesh } from "@/motor-dresteves/lib/tooth-reconstruction";
import { buildImplantCrown, clearPieceContacts } from "@/motor-dresteves/lib/implant-crown-boolean";
import type { FitPlan } from "@/motor-dresteves/lib/fit-planning";
import { transformSolid } from "@/motor-dresteves/lib/stl-solid";

function rigidMillimetreFrame(matrix: Matrix4): boolean {
  const e = matrix.elements;
  if (!e.every((value) => Number.isFinite(value))) { return false; }
  const x = new Vector3(e[0], e[1], e[2]);
  const y = new Vector3(e[4], e[5], e[6]);
  const z = new Vector3(e[8], e[9], e[10]);
  const unit = [x.length(), y.length(), z.length()].every((value) => Math.abs(value - 1) < 1e-5);
  const orthogonal = Math.abs(x.dot(y)) < 1e-5 && Math.abs(x.dot(z)) < 1e-5 && Math.abs(y.dot(z)) < 1e-5;
  const affine = Math.abs(e[3] ?? 0) < 1e-5 && Math.abs(e[7] ?? 0) < 1e-5 && Math.abs(e[11] ?? 0) < 1e-5 && Math.abs((e[15] ?? 0) - 1) < 1e-5;
  return unit && orthogonal && affine && Math.abs(matrix.determinant() - 1) < 1e-5;
}

/**
 * Positions an implant-local void on the shared tooth seat and exports in the original arch frame.
 * @param crownArch - Closed crown in original arch millimetres.
 * @param interfaceLocal - Closed void with platform origin and implant axis +Z.
 * @param seat - Implant seat in normalized tooth coordinates.
 * @param toothToArch - Normalized tooth-to-arch matrix including the removed base Z.
 * @param diameterMm - Actual requested screw-channel diameter.
 * @param indexAngleDeg - Clocking of the component around its local +Z axis in degrees.
 * @param cementMm - Planned clearance for a raw cementation support only; zero preserves a manufacturer interface.
 * @returns Closed crown in original arch millimetres.
 */
export async function buildCrownInArch(crownArch: SolidMesh, interfaceLocal: SolidMesh, seat: AnatomicalImplantSeat, toothToArch: Matrix4, diameterMm: number, indexAngleDeg: number, cementMm = 0): Promise<SolidMesh> {
  if (!rigidMillimetreFrame(toothToArch)) { throw new Error("A transformação da arcada precisa preservar milímetros e orientação."); }
  const crownLocal = transformSolid(crownArch, toothToArch.clone().invert());
  const axis = new Vector3(...seat.axis).normalize();
  const platform = new Vector3(...seat.platform);
  if (!Number.isFinite(indexAngleDeg)) { throw new TypeError("Informe a rotação do encaixe em graus."); }
  const localZ = new Vector3(0, 0, 1);
  const align = new Quaternion().setFromUnitVectors(localZ, axis);
  const clocking = new Quaternion().setFromAxisAngle(localZ, indexAngleDeg * Math.PI / 180);
  const toolMatrix = new Matrix4().compose(platform, align.multiply(clocking), new Vector3(1, 1, 1));
  const toolLocal = transformSolid(interfaceLocal, toolMatrix);
  let low = Number.POSITIVE_INFINITY; let high = Number.NEGATIVE_INFINITY;
  const point = new Vector3();
  for (let i = 0; i < crownLocal.positions.length; i += 3) {
    point.set(crownLocal.positions[i] ?? 0, crownLocal.positions[i + 1] ?? 0, crownLocal.positions[i + 2] ?? 0).sub(platform);
    const projected = point.dot(axis);
    low = Math.min(low, projected); high = Math.max(high, projected);
  }
  const start = platform.clone().addScaledVector(axis, low - 2);
  const result = await buildImplantCrown({ crown: crownLocal, interfaceVoid: toolLocal, cementMm, channel: { start: [start.x, start.y, start.z], axis: [axis.x, axis.y, axis.z], lengthMm: high - low + 4, diameterMm } });
  return transformSolid(result, toothToArch);
}

export type PlannedCrownInput = {
  crown: SolidMesh; interfaceLocal: SolidMesh; seat: AnatomicalImplantSeat; toArch: Matrix4;
  diameterMm: number; indexAngleDeg: number; plan: FitPlan; rawCementationSupport: boolean;
  neighbours: ReadonlyArray<SolidMesh>;
};

/** Generates a new crown with an explicit cementation-vs-manufacturer decision and proximal spacing.
 * @param input Geometry, shared planning targets and explicit support classification.
 * @returns New crown and planning provenance, never clinical measurements.
 */
export async function buildPlannedCrownInArch(input: PlannedCrownInput): Promise<{ mesh: SolidMesh; plan: FitPlan; cementApplied: boolean; contactTrimmed: boolean }> {
  const cement = input.rawCementationSupport ? input.plan.settings.cementMm : 0;
  const mesh = await buildCrownInArch(input.crown, input.interfaceLocal, input.seat, input.toArch, input.diameterMm, input.indexAngleDeg, cement);
  const contacts = await clearPieceContacts(mesh, input.neighbours, input.plan.settings.contactMm);
  return { mesh: contacts.mesh, plan: input.plan, cementApplied: input.rawCementationSupport, contactTrimmed: contacts.trimmed };
}
