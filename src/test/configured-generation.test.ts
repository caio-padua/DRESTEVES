import Module from "manifold-3d";
import { Matrix4 } from "three";
import { describe, expect, it } from "vitest";
import { veneerFromTriangles } from "../lib/scan-restorations";
import { buildPlannedCrownInArch } from "../lib/implant-crown-frame";
import type { PlannedCrownInput } from "../lib/implant-crown-frame";
import { clearPieceContacts } from "../lib/implant-crown-boolean";
import { transformSolid } from "../lib/stl-solid";
import { calculateLens } from "../components/odontogram/lens-work";
import { BASE_REFORM } from "../lib/veneer-reform";
import { reviewKey } from "../lib/review-delivery";
import type { FitPlan } from "../lib/fit-planning";
import type { SolidMesh } from "../lib/tooth-reconstruction";

const plan: FitPlan = { clinicReference: "Clínica A", settings: { cementMm: 0.08, contactMm: 0.1, origin: "prescribed" } };

function planeLens(cement: number): SolidMesh {
  const triangles: Array<number> = [];
  for (let x = 0; x < 4; x += 1) {
    for (let z = 0; z < 4; z += 1) { triangles.push(x, 2, z, x, 2, z + 1, x + 1, 2, z, x + 1, 2, z, x, 2, z + 1, x + 1, 2, z + 1); }
  }
  const mesh = veneerFromTriangles(triangles, 0.4, cement);
  if (mesh === null) { throw new Error("Lente de referência não construída."); }
  return mesh;
}

async function box(size: [number, number, number], center: [number, number, number]): Promise<SolidMesh> {
  const api = await Module(); api.setup();
  const source = api.Manifold.cube(size, true);
  const positioned = source.translate(center);
  const data = positioned.getMesh();
  const mesh = { positions: Float32Array.from(data.vertProperties), index: Uint32Array.from(data.triVerts) };
  positioned.delete(); source.delete();
  return mesh;
}

async function winding(mesh: SolidMesh, points: Array<[number, number, number]>): Promise<Array<number>> {
  const api = await Module(); api.setup();
  const body = new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: mesh.positions, triVerts: mesh.index }));
  const result = body.windingNumber(points); body.delete(); return result;
}

function maxX(mesh: SolidMesh): number {
  let maximum = -Infinity;
  for (let i = 0; i < mesh.positions.length; i += 3) { maximum = Math.max(maximum, mesh.positions[i] ?? -Infinity); }
  return maximum;
}

describe("padrões consumidos pelos geradores", (): void => {
  it("a lente recebe 0,08 mm no miolo, preserva a espessura e não altera a versão anterior", (): void => {
    const old = planeLens(0.04);
    const next = planeLens(plan.settings.cementMm);
    const count = next.positions.length / 6;
    let found = false;
    for (let i = 0; i < count; i += 1) {
      if (next.positions[i * 3] !== 2 || next.positions[i * 3 + 2] !== 2) { continue; }
      found = true;
      expect(next.positions[i * 3 + 1]).toBeCloseTo(2.08, 5);
      expect((next.positions[(i + count) * 3 + 1] ?? 0) - (next.positions[i * 3 + 1] ?? 0)).toBeCloseTo(0.4, 5);
      expect(old.positions[i * 3 + 1]).toBeCloseTo(2.04, 5);
    }
    expect(found).toBe(true);
  });
  it("recorta contato de 0,1 mm na lente e descarta a margem antiga sem alegar medida clínica", async (): Promise<void> => {
    const source = planeLens(0.08);
    const original = Float32Array.from(source.positions);
    const neighbour = await box([4, 4, 6], [6, 2, 2]);
    const reply = await calculateLens({ source, design: BASE_REFORM, tooth: 11, support: undefined, inspection: undefined, matrix: new Matrix4().toArray(), plan, neighbours: [neighbour] });
    expect(maxX(reply.mesh)).toBeGreaterThan(3.89);
    expect(maxX(reply.mesh)).toBeLessThanOrEqual(3.901);
    expect(reply.contactTrimmed).toBe(true);
    expect(reply.coverage).toBeNull();
    expect(reply.plan?.settings.origin).toBe("prescribed");
    expect(source.positions).toEqual(original);
    expect(maxX(neighbour)).toBe(8);
  });
  it("contato zero não inventa volume para preencher espaço nem recorta sem interferência", async (): Promise<void> => {
    const source = planeLens(0.05);
    const neighbour = await box([4, 4, 6], [7, 2, 2]);
    const result = await clearPieceContacts(source, [neighbour], 0);
    expect(result.trimmed).toBe(false);
    expect(result.mesh).toBe(source);
  });
  it("aplica folga ao apoio bruto da coroa, preserva encaixe de fabricante e respeita contatos", async (): Promise<void> => {
    const crown = await box([8, 6, 10], [0, 0, 5]);
    const tool = await box([2, 2, 4], [0, 0, 1]);
    const neighbour = await box([4, 8, 12], [6, 0, 5]);
    const options: Omit<PlannedCrownInput, "rawCementationSupport"> = { crown, interfaceLocal: tool, seat: { platform: [0, 0, 0], axis: [0, 0, 1], emergenceRadiusMm: 3, emergenceRadiiMm: [3, 2] }, toArch: new Matrix4(), diameterMm: 1.6, indexAngleDeg: 0, plan, neighbours: [neighbour] };
    const raw = await buildPlannedCrownInArch({ ...options, rawCementationSupport: true });
    const manufacturer = await buildPlannedCrownInArch({ ...options, rawCementationSupport: false });
    expect(await winding(raw.mesh, [[1.04, 0, 1], [1.12, 0, 1]])).toEqual([0, 1]);
    expect(await winding(manufacturer.mesh, [[1.04, 0, 1]])).toEqual([1]);
    expect(maxX(raw.mesh)).toBeLessThanOrEqual(3.901);
    expect(maxX(manufacturer.mesh)).toBeLessThanOrEqual(3.901);
    expect(raw.cementApplied).toBe(true);
    expect(manufacturer.cementApplied).toBe(false);
    expect(maxX(crown)).toBe(4);
    expect(maxX(tool)).toBe(1);
  });
  it("mantém os padrões em milímetros após rotação e translação para a arcada", async (): Promise<void> => {
    const local = await box([8, 6, 10], [0, 0, 5]);
    const toArch = new Matrix4().makeRotationY(0.6).setPosition(12, 4, -7);
    const tool = await box([2, 2, 4], [0, 0, 1]);
    const built = await buildPlannedCrownInArch({ crown: transformSolid(local, toArch), interfaceLocal: tool, seat: { platform: [0, 0, 0], axis: [0, 0, 1], emergenceRadiusMm: 3, emergenceRadiiMm: [3, 2] }, toArch, diameterMm: 1.6, indexAngleDeg: 0, plan, rawCementationSupport: true, neighbours: [] });
    expect(await winding(transformSolid(built.mesh, toArch.clone().invert()), [[1.04, 0, 1], [1.12, 0, 1]])).toEqual([0, 1]);
  });
  it("rejeita contato inválido sem gerar peça substituta", async (): Promise<void> => {
    await expect(clearPieceContacts(planeLens(0.05), [], -0.01)).rejects.toThrow("separação proximal");
  });
  it("mudança de padrão muda a identidade de revisão, mesmo sem mudar a medida", (): void => {
    const input = { mesh: planeLens(0.05), toArch: new Matrix4().toArray(), tooth: 11, coverage: null, warning: null, design: BASE_REFORM, thickness: 0.4, version: "V1", color: "#ffffff", plan };
    expect(reviewKey(input)).not.toBe(reviewKey({ ...input, plan: { ...plan, settings: { ...plan.settings, cementMm: 0.09 } } }));
    expect(input.coverage).toBeNull();
  });
});