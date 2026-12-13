import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { BufferAttribute, BufferGeometry } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { buildAtlasTooth } from "@/components/odontogram/AtlasCrownFill";
import { estimateCrownAxis } from "@/lib/implant-fit";

const atlasPath = process.env["PAXMIND_ATLAS_11"];

describe("eixo no modelo de referência do dente 11", () => {
  it.skipIf(atlasPath === undefined)("constrói a coroa do atlas e produz um eixo finito", async () => {
    if (atlasPath === undefined) { throw new Error("PAXMIND_ATLAS_11 ausente"); }
    const bytes = await readFile(atlasPath);
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, "");
    const points: Array<number> = [];
    for (let level = 0; level <= 10; level += 1) {
      for (let step = 0; step < 64; step += 1) {
        const angle = (step / 64) * Math.PI * 2;
        points.push(3.7 * Math.cos(angle), 2.2 * Math.sin(angle), level * 0.9);
      }
    }
    const scan = new BufferGeometry();
    scan.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3));
    const built = buildAtlasTooth(gltf.scene, 11, scan, 9, { minX: -4.5, maxX: 4.5 });
    expect(built).not.toBeNull();
    if (built === null) { return; }
    const result = estimateCrownAxis(built.crown.getAttribute("position").array, 9);
    expect(result).not.toBeNull();
    if (result !== null) {
      expect(result.sections).toBeGreaterThanOrEqual(4);
      expect(result.center.every((value) => Number.isFinite(value))).toBe(true);
      expect(Math.hypot(...result.axis)).toBeCloseTo(1, 6);
    }
    built.crown.dispose(); built.root?.dispose(); built.canal?.dispose(); scan.dispose();
  }, 30_000);
});
