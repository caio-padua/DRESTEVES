import { describe, expect, it } from "vitest";
import { BufferAttribute, BufferGeometry, Matrix4 } from "three";
import { aestheticCutMm, binaryStl, createVeneerMesh, veneerThicknessAt, extractGingivaPositions, gingivaCutFaces, measureScanCrown, veneerProfile } from "@/lib/scan-restorations";
import type { ToothFrame, ToothSolid } from "@/lib/tooth-reconstruction";
import type { JawScan, ToothBody } from "@/components/odontogram/real-tooth";

function syntheticScan(): JawScan {
  // One open facial patch: four original crown vertices, in millimetres.
  const positions = Float32Array.from([
    -4, 2, 10, 4, 2, 10, 4, 2, 18,
    -4, 2, 10, 4, 2, 18, -4, 2, 18,
    -4, -2, 10, 4, -2, 10, 4, -2, 18,
    -4, -3, 10, 4, -3, 10, 4, -3, 11,
  ]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const localFrame: ToothFrame = { origin: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const solid: ToothSolid = {
    tooth: 11,
    frame: localFrame,
    full: { positions, index: Uint32Array.from([0, 1, 2]) },
    crown: { positions, index: Uint32Array.from([0, 1, 2]) },
    pulp: { positions, index: Uint32Array.from([0, 1, 2]) },
    rootModel: "fino" as const,
    rootScale: 1,
    rootLength: 13,
    crownHeight: 8,
    cervicalRadius: 3,
    axis: [0, 0],
  };
  const body: ToothBody = { solid, full: geometry, crown: geometry, pulp: geometry, matrix: new Matrix4() };
  return {
    jaw: "upper",
    geometry,
    seg: {
      labels: new Uint8Array([0, 0, 0, 1]),
      faceTooth: new Uint8Array([11, 11, 11, 0]),
      sites: [{ tooth: 11, position: [0, 0, 10], theta: 0, width: 8, volume: 1 }],
      missing: [],
      stages: [],
      audit: { score: 100, approved: true, issues: [] },
    },
    bodies: new Map([[11, body]]),
  };
}

describe("lentes e gengiva a partir do STL", () => {
  it("mede largura, altura e profundidade da coroa original em milímetros", () => {
    const measure = measureScanCrown(syntheticScan(), 11);
    expect(measure).toEqual({ tooth: 11, jaw: "upper", widthMm: 8, heightMm: 8, depthMm: 4, ratioPercent: 100 });
  });

  it("oferece resina 0,6, porcelana 0,4 e ultrafina 0,2 mm", () => {
    expect(veneerProfile("resina").thicknessMm).toBe(0.6);
    expect(veneerProfile("porcelana").thicknessMm).toBe(0.4);
    expect(veneerProfile("ultrafina").thicknessMm).toBe(0.2);
  });

  it("propõe o recorte geométrico para aproximar a coroa da proporção de 80%", () => {
    const measure = measureScanCrown(syntheticScan(), 11);
    expect(measure).not.toBeNull();
    if (measure === null) { return; }
    expect(aestheticCutMm(measure)).toBe(2);
    expect(aestheticCutMm({ ...measure, widthMm: 6.4 })).toBe(0);
  });

  it("afina a lente até 0,05 mm na margem e mantém a espessura no corpo", () => {
    expect(veneerThicknessAt(0.2, 0)).toBeCloseTo(0.05, 5);
    expect(veneerThicknessAt(0.6, 0)).toBeCloseTo(0.05, 5);
    expect(veneerThicknessAt(0.4, 0.8)).toBeCloseTo(0.4, 5);
    expect(veneerThicknessAt(0.6, 3)).toBeCloseTo(0.6, 5);
    const middle = veneerThicknessAt(0.4, 0.4);
    expect(middle).toBeGreaterThan(0.05);
    expect(middle).toBeLessThan(0.4);
  });

  it("cria uma casca fechada com face interna original e espessura externa exata", () => {
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const vertices = mesh.positions.length / 3;
    expect(vertices).toBe(8);
    expect(mesh.index.length / 3).toBe(12);
    const outerY = mesh.positions[4 * 3 + 1];
    expect(outerY).toBeCloseTo(2.05, 5);
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("remove triângulos duplicados do escaneamento sem abrir arestas na lente", () => {
    const scan = syntheticScan();
    const original = scan.geometry.getAttribute("position").array;
    const positions = new Float32Array(original.length + 9);
    positions.set(original, 0);
    positions.set(original.slice(0, 9), original.length);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    scan.geometry = geometry;
    scan.seg.labels = Uint8Array.from([...scan.seg.labels, 0]);
    scan.seg.faceTooth = Uint8Array.from([...scan.seg.faceTooth, 11]);
    const mesh = createVeneerMesh(scan, 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("descarta um fragmento que toca a lente apenas por um ponto", () => {
    const scan = syntheticScan();
    const original = scan.geometry.getAttribute("position").array;
    const positions = new Float32Array(original.length + 9);
    positions.set(original, 0);
    positions.set(Float32Array.from([10, 2, 10, 12, 2, 10, 12, 2, 12]), original.length);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    scan.geometry = geometry;
    scan.seg.labels = Uint8Array.from([...scan.seg.labels, 0]);
    scan.seg.faceTooth = Uint8Array.from([...scan.seg.faceTooth, 11]);
    const mesh = createVeneerMesh(scan, 11, 0.2);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    expect(mesh.positions.length / 3).toBe(8);
  });

  it("extrai somente os triângulos classificados como gengiva", () => {
    const gum = extractGingivaPositions(syntheticScan());
    expect(gum).toHaveLength(9);
    expect(Array.from(gum)).toEqual([-4, -3, 10, 4, -3, 10, 4, -3, 11]);
  });

  it("remove somente a faixa gengival indicada para o dente", () => {
    const removed = gingivaCutFaces(syntheticScan(), { 11: 2 });
    expect(removed.has(3)).toBe(true);
    expect(removed.has(0)).toBe(false);
    expect(gingivaCutFaces(syntheticScan(), { 11: 0 }).size).toBe(0);
  });

  it("remove aleta não manifold antes de fechar a lente", () => {
    const filled = new BufferGeometry();
    filled.setAttribute("position", new BufferAttribute(Float32Array.from([
      0, 2, 0, 1, 2, 1, 1, 2, 0,
      0, 2, 0, 0, 2, 1, 1, 2, 1,
      0, 2, 0, 0, 2, 2, 1, 2, 1,
    ]), 3));
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.2, filled);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("separa leques ligados por um vértice não manifold sem perder a ponte entre eles", () => {
    const filled = new BufferGeometry();
    filled.setAttribute("position", new BufferAttribute(Float32Array.from([
      0, 2, 0, 0.5, 2, 0.866, 1, 2, 0,
      0, 2, 0, -0.5, 2, 0.866, 0.5, 2, 0.866,
      0, 2, 0, -0.5, 2, -0.866, -1, 2, 0,
      0, 2, 0, 0.5, 2, -0.866, -0.5, 2, -0.866,
      0.5, 2, 0.866, -1, 2, 0, -0.5, 2, 0.866,
      0.5, 2, 0.866, -0.5, 2, -0.866, -1, 2, 0,
    ]), 3));
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.2, filled);
    expect(mesh).not.toBeNull();
    if (mesh === null) { return; }
    const edgeUses = new Map<string, number>();
    for (let i = 0; i < mesh.index.length; i += 3) {
      const face = [mesh.index[i] ?? 0, mesh.index[i + 1] ?? 0, mesh.index[i + 2] ?? 0];
      for (let e = 0; e < 3; e += 1) {
        const a = face[e] ?? 0;
        const b = face[(e + 1) % 3] ?? 0;
        const key = [Math.min(a, b), Math.max(a, b)].join(":");
        edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
      }
    }
    expect([...edgeUses.values()].every((uses) => uses === 2)).toBe(true);
  });

  it("exporta STL binário com o número correto de triângulos", () => {
    const bytes = binaryStl(Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]), Uint32Array.from([0, 1, 2]));
    expect(bytes.byteLength).toBe(134);
    expect(new DataView(bytes.buffer).getUint32(80, true)).toBe(1);
  });
});

describe("lente nascendo do dente preenchido", () => {
  it("cobre só a face da frente do dente fechado e fica por fora dela", async () => {
    const { BoxGeometry } = await import("three");
    const filled = new BoxGeometry(8, 6, 10, 4, 4, 4).translate(0, 0, 5);
    const mesh = createVeneerMesh(syntheticScan(), 11, 0.4, filled);
    expect(mesh).not.toBeNull();
    const ys: Array<number> = [];
    for (let i = 1; i < (mesh?.positions.length ?? 0); i += 3) { ys.push(mesh?.positions[i] ?? 0); }
    expect(Math.min(...ys)).toBeGreaterThan(2.9);
    expect(Math.max(...ys)).toBeGreaterThan(3.3);
  });
});
