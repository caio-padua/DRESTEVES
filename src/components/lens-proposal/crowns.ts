import type { CrownInput } from "@/lib/arch-measure";
import type { JawScan } from "../odontogram/real-tooth";

/**
 * Crowns of a reconstructed arch with the frame the engine gave each one, ready to be measured.
 * @param scan - Reconstructed arch of the open exam.
 * @returns One entry per separated tooth; empty while the arch is not reconstructed.
 */
export function crownsOf(scan: JawScan | undefined): Array<CrownInput> {
  if (scan?.surfaces === undefined) { return []; }
  return [...scan.bodies].flatMap(([fdi, body]): Array<CrownInput> => {
    const points = scan.surfaces?.get(fdi);
    const frame = body.solid.frame;
    return points === undefined ? [] : [{ fdi, points, origin: frame.origin, x: frame.x, y: frame.y, z: frame.z }];
  });
}

