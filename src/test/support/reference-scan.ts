import { readSplit } from "../../lib/arch-split";
import type { SimJaw } from "../../lib/scan-simulation";

/** Converts a complete outside separation to compiler marks without treating gum as unmarked.
 * @param json Outside separation file.
 * @param sha256 Expected scan digest.
 * @param faces Original triangle count.
 * @param jaw Expected jaw.
 * @returns Explicit per-face compiler marks.
 */
export function referenceMarks(json: string, sha256: string, faces: number, jaw: SimJaw): Uint8Array {
  const reference = readSplit(json);
  if (reference.sha256 !== sha256 || reference.faces !== faces || reference.arcada !== jaw) {
    throw new Error("A separação não pertence à arcada e aos triângulos deste arquivo.");
  }
  return reference.labels.map((label): number => label === 0 ? 1 : label);
}
