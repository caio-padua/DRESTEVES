import { describe, expect, it } from "vitest";
import { regionAt, teeth } from "@/lib/odontogram";
import type { Face } from "@/lib/odontogram";
import { toothFaceAngles } from "@/lib/tooth-view-presets";

describe("vistas rápidas sincronizadas", () => {
  it("cada face abre a orientação correta nos 32 dentes e nos quatro quadrantes", () => {
    for (const tooth of teeth) {
      const faces: Array<Face> = ["vestibular", "mesial", "distal", tooth.upper ? "palatina" : "lingual", tooth.position <= 3 ? "incisal" : "oclusal", "apical"];
      for (const face of faces) {
        const angles = toothFaceAngles(tooth, face);
        expect(regionAt(tooth, angles.yaw, angles.pitch).face).toBe(face);
      }
    }
  });
});
