import type { Face, Tooth } from "@/lib/odontogram";
import type { ViewerAngles } from "@/lib/viewer-navigation";

/**
 * Returns the tooth rotation associated with a named surface.
 * @param tooth - FDI tooth with quadrant and upper/lower jaw.
 * @param face - Chosen anatomical surface.
 * @returns Viewer yaw and pitch in degrees.
 */
export function toothFaceAngles(tooth: Tooth, face: Face): ViewerAngles {
  if (face === "incisal" || face === "oclusal") { return { yaw: 0, pitch: 80 }; }
  if (face === "apical") { return { yaw: 0, pitch: -80 }; }
  if (face === "palatina" || face === "lingual") { return { yaw: 180, pitch: 0 }; }
  const mesialLeft = tooth.quadrant === 1 || tooth.quadrant === 3;
  if (face === "mesial") { return { yaw: mesialLeft ? 90 : 270, pitch: 0 }; }
  if (face === "distal") { return { yaw: mesialLeft ? 270 : 90, pitch: 0 }; }
  return { yaw: 0, pitch: 0 };
}
