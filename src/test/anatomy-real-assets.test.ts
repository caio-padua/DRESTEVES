import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Box3, BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import type { Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { describe, expect, it } from "vitest";
import { isMesh } from "@/components/odontogram/anatomy-materials";
import { toothPose, toothModelUrl } from "@/components/odontogram/anatomy-assets";
import { catalogCrown, mirrorCrown } from "@/components/odontogram/anatomical-crown";
import { chooseAnatomy } from "@/components/odontogram/anatomical-proposal";
import { packLayer, unpackLayer } from "@/components/odontogram/atlas-transfer";
import { closedCrown } from "@/lib/basal-cap";
import { jawLabels } from "@/lib/scan-marking";
import { signedVolume } from "@/lib/tooth-reconstruction";

const atlasDir = process.env["PAXMIND_ATLAS_DIR"];
const teeth = [...jawLabels("upper").slice(1), ...jawLabels("lower").slice(1)];
const resolution = 24;
const decoder = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// A referência vem diretamente do esmalte do GLB. Converta os atributos
// quantizados para ponto flutuante antes de transformar a posição.
function reference(scene: Object3D, id: number): BufferGeometry {
  scene.updateMatrixWorld(true);
  const node = scene.getObjectByName("enamel-" + String(id));
  if (node === undefined || !isMesh(node)) {
    throw new Error("Camada de esmalte ausente no arquivo FDI " + String(id));
  }
  const positions = node.geometry.getAttribute("position");
  const copy = new BufferGeometry();
  copy.setIndex(node.geometry.getIndex()?.clone() ?? null);
  const p = new Float32BufferAttribute(positions.count * 3, 3);
  copy.setAttribute("position", p);
  const transform = toothPose(id).multiply(node.matrixWorld);
  const point = new Vector3();
  for (let j = 0; j < p.count; j++) {
    point.fromBufferAttribute(positions, j).applyMatrix4(transform);
    p.setXYZ(j, -point.x, point.z, point.y);
  }
  return copy;
}

// Rasterização ortográfica por triângulo em coordenadas normalizadas.
// Cada célula guarda a superfície mais próxima da câmera ou -1 no fundo.
type View = "oclusal" | "vestibular";
function surface(g: BufferGeometry, view: View, reflect = false): Float64Array {
  const heights = new Float64Array(resolution * resolution).fill(-1);
  g.computeBoundingBox();
  const box = g.boundingBox ?? new Box3();
  const size = box.getSize(new Vector3());
  expect(Math.min(size.x, size.y, size.z)).toBeGreaterThan(0);
  const positions = g.getAttribute("position");
  const index = g.getIndex();
  function point(j: number): Vector3 {
    const p = new Vector3().fromBufferAttribute(positions, index?.getX(j) ?? j);
    p.sub(box.min).divide(size);
    if (view === "vestibular") {
      p.set(p.x, p.z, p.y);
    }
    p.x = (reflect ? 1 - p.x : p.x) * resolution;
    p.y *= resolution;
    return p;
  }
  for (let i = 0; i < (index?.count ?? positions.count); i += 3) {
    const p = point(i);
    const q = point(i + 1);
    const r = point(i + 2);
    const x0 = Math.max(0, Math.floor(Math.min(p.x, q.x, r.x)));
    const y0 = Math.max(0, Math.floor(Math.min(p.y, q.y, r.y)));
    const x1 = Math.min(resolution - 1, Math.floor(Math.max(p.x, q.x, r.x)));
    const y1 = Math.min(resolution - 1, Math.floor(Math.max(p.y, q.y, r.y)));
    q.sub(p);
    r.sub(p);
    const den = q.x * r.y - q.y * r.x;
    if (Math.abs(den) < 1e-12) {
      continue;
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - p.x;
        const dy = y + 0.5 - p.y;
        const u = (dx * r.y - dy * r.x) / den;
        const v = (dy * q.x - dx * q.y) / den;
        if (u >= 0 && v >= 0 && u + v <= 1) {
          const k = y * resolution + x;
          heights[k] = Math.max(heights[k] ?? -1, p.z + q.z * u + r.z * v);
        }
      }
    }
  }
  return heights;
}

// Uma célula que muda de fundo para esmalte, ou vice-versa, pesa 1.
// Nos demais pontos a diferença é a distância normalizada em profundidade.
function difference(a: Float64Array, b: Float64Array): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    d += Math.min(1, Math.abs((a[i] ?? -1) - (b[i] ?? -1)));
  }
  return d / a.length;
}

function closed(geometry: BufferGeometry | null, label: string): BufferGeometry {
  if (geometry === null) {
    throw new Error("Coroa ausente " + label);
  }
  const mesh = {
    positions: Float32Array.from(geometry.getAttribute("position").array),
    index: Uint32Array.from(geometry.getIndex()?.array ?? []),
  };
  expect(closedCrown(mesh), label).toBe(true);
  expect(signedVolume(mesh), label).toBeGreaterThan(0);
  return geometry;
}

describe("anatomia FDI sem exames de paciente", (): void => {
  it("mapeia 32 dentes para seus respectivos arquivos de catálogo", (): void => {
    expect(new Set(teeth).size).toBe(32);
    for (const id of teeth) {
      expect(toothModelUrl(id)?.endsWith("/tooth-" + String(id) + ".glb")).toBe(true);
    }
  });

  if (atlasDir === undefined) {
    it.skip("defina PAXMIND_ATLAS_DIR para verificar o relevo e a topologia nos 32 GLB");
    return;
  }
  it.each(teeth)(
    "FDI %i · preserva o relevo oclusal e vestibular e fecha a coroa e seu espelho",
    async (id: number): Promise<void> => {
      const label = "FDI " + String(id);
      const bytes = await readFile(join(atlasDir, "tooth-" + String(id) + ".glb"));
      const { scene } = await decoder.parseAsync(Uint8Array.from(bytes).buffer, "");
      const enamel = reference(scene, id);
      const model = closed(catalogCrown(scene, id), label);
      const unpacked = unpackLayer(packLayer(model));
      const proposal = await chooseAnatomy(undefined, id, {
        filled: (): Promise<null> => Promise.resolve(null),
        atlas: (requested): Promise<BufferGeometry | null> =>
          Promise.resolve(requested === id ? unpacked : null),
      });
      expect(proposal?.source).toBe("atlas");
      expect(proposal?.sourceTooth).toBe(id);
      const crown = closed(proposal?.geometry ?? null, label + " adaptado");
      const colors = crown.getAttribute("color");
      expect(colors.count).toBe(crown.getAttribute("position").count);
      expect(new Set(colors.array).size).toBeGreaterThan(3);
      const mirrored = closed(mirrorCrown(crown, 8, 8, 9), label + " espelhado");
      const views: Array<View> = ["oclusal", "vestibular"];
      for (const view of views) {
        const item = label + " " + view;
        const source = surface(enamel, view);
        expect(source.filter((z): boolean => z >= 0).length, item).toBeGreaterThan(100);
        expect(difference(source, surface(crown, view)), item).toBeLessThan(0.01);
        const flipped = surface(crown, view, true);
        expect(difference(flipped, surface(mirrored, view)), item).toBeLessThan(0.0001);
      }
      mirrored.dispose();
      crown.dispose();
      enamel.dispose();
      unpacked.dispose();
      model.dispose();
    },
    30_000,
  );
});
