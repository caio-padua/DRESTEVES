import type { Matrix4 } from "three";
import { cutPlan } from "@/motor-dresteves/lib/tooth-contact";
import { transformSolid } from "@/motor-dresteves/lib/stl-solid";
import type { SolidMesh } from "@/motor-dresteves/lib/tooth-reconstruction";
import type { JawScan } from "./real-tooth";

/** Gets only FDI-adjacent reconstructed crowns in a requested coordinate frame.
 * @param scan Segmented jaw.
 * @param tooth Selected tooth.
 * @param toArch Piece-to-arch transform, or null to retain arch coordinates.
 * @returns Detached neighbours; absent teeth do not become fabricated contacts.
 */
export function pieceNeighbours(scan: JawScan, tooth: number, toArch: Matrix4 | null): Array<SolidMesh> {
  const plan = cutPlan(tooth, new Set(scan.bodies.keys()));
  const ids = [plan.mesial.tooth, plan.distal.tooth];
  const out: Array<SolidMesh> = [];
  for (const id of ids) {
    if (id === null) { continue; }
    const body = scan.bodies.get(id);
    if (body === undefined) { continue; }
    const matrix = toArch === null ? body.matrix : toArch.clone().invert().multiply(body.matrix);
    out.push(transformSolid(body.solid.crown, matrix));
  }
  return out;
}