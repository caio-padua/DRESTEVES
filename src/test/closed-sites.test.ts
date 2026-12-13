import { Float32BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import { designCrown } from "@/components/odontogram/DesignCrown";
import { closeMoldedCrown, closedCrown } from "@/lib/basal-cap";
import { crownSize } from "@/lib/implants";
import { jawLabels } from "@/lib/scan-marking";
import { signedVolume } from "@/lib/tooth-reconstruction";
import type { SolidMesh } from "@/lib/tooth-reconstruction";

// Non-indexed triangles carry duplicated corners. Rejoin exactly coincident
// coordinates for the edge audit, without welding a gap by a distance tolerance.
function indexedTemplate(tooth: number): SolidMesh {
  const geometry = designCrown(tooth);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const ids = new Map<string, number>();
  const points: Array<number> = [];
  const faces: Array<number> = [];
  for (let i = 0; i < (index?.count ?? position.count); i++) {
    const id = index?.getX(i) ?? i;
    const x = position.getX(id);
    const y = position.getY(id);
    const z = position.getZ(id);
    const key = [x, y, z].join("/");
    const existing = ids.get(key);
    if (existing === undefined) {
      faces.push(ids.size);
      ids.set(key, ids.size);
      points.push(x, y, z);
    } else {
      faces.push(existing);
    }
  }
  return { positions: Float32Array.from(points), index: Uint32Array.from(faces) };
}

function unpairedEdges(mesh: SolidMesh): number {
  const uses = new Map<string, number>();
  for (let i = 0; i < mesh.index.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = mesh.index[i + j] ?? -1;
      const b = mesh.index[i + ((j + 1) % 3)] ?? -1;
      const key = Math.min(a, b) + "/" + Math.max(a, b);
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  return [...uses.values()].filter((count): boolean => count !== 2).length;
}

const permanent = [...jawLabels("upper").slice(1), ...jawLabels("lower").slice(1)];

describe("fechamento das coroas sem ativo GLB", (): void => {
  it("preserva uma superfície fechada de volume positivo no catálogo paramétrico inteiro", (): void => {
    expect(new Set(permanent).size).toBe(32);
    for (const id of permanent) {
      const crown = indexedTemplate(id);
      expect(unpairedEdges(crown), String(id)).toBe(0);
      expect(signedVolume(crown), String(id)).toBeGreaterThan(0);
      expect(closedCrown(crown), String(id)).toBe(true);
    }
  });
  it("reconstrói e sela os 32 FDI de uma superfície parcial sem índice", (): void => {
    for (const id of permanent) {
      const { height } = crownSize(id);
      const partial = designCrown(id).clone();
      const pos = partial.getAttribute("position");
      const retained: Array<number> = [];
      for (let i = 0; i < pos.count; i++) {
        if (pos.getZ(i) > 0.1 * height) {
          retained.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        }
      }
      partial.setIndex(null);
      partial.setAttribute("position", new Float32BufferAttribute(retained, 3));
      const result = closeMoldedCrown(partial, id, height);
      partial.dispose();
      if (result === null) {
        throw new Error("Falha na reconstrução do dente " + id);
      }
      const crown = {
        positions: Float32Array.from(result.getAttribute("position").array),
        index: Uint32Array.from(result.getIndex()?.array ?? []),
      };
      expect(result.userData["projected"], String(id)).toBe(true);
      const prefix = Number(result.userData["enamelIndexCount"]);
      expect(prefix).toBeGreaterThan(0);
      expect(prefix).toBeLessThan(crown.index.length);
      expect(crown.index.subarray(0, prefix).includes(0)).toBe(false);
      expect(crown.index.subarray(prefix).includes(0)).toBe(true);
      expect(unpairedEdges(crown), String(id)).toBe(0);
      expect(signedVolume(crown), String(id)).toBeGreaterThan(0);
      expect(closedCrown(crown), String(id)).toBe(true);
      result.dispose();
    }
  });
});
