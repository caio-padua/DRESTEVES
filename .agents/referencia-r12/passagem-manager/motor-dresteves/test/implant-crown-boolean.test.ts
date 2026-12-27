import Module from "manifold-3d";
import { describe, expect, it } from "vitest";
import { buildImplantCrown, buildImplantCrownStl } from "@/motor-dresteves/lib/implant-crown-boolean";
import type { ImplantCrownInput } from "@/motor-dresteves/lib/implant-crown-boolean";
import type { SolidMesh } from "@/motor-dresteves/lib/tooth-reconstruction";
import { solidFromStl, transformSolid } from "@/motor-dresteves/lib/stl-solid";
import { buildCrownInArch } from "@/motor-dresteves/lib/implant-crown-frame";
import { Matrix4 } from "three";
import type { AnatomicalImplantSeat } from "@/motor-dresteves/lib/implant-placement";

async function fixtures(): Promise<ImplantCrownInput> {
  const api = await Module();
  api.setup();
  const base = api.Manifold.cube([8, 6, 10], true);
  const crown = base.translate([0, 0, 5]);
  const raw = api.Manifold.cylinder(4, 1.2, 1.2, 48);
  const cavity = raw.translate([0, 0, -1]);
  const outer = crown.getMesh();
  const inner = cavity.getMesh();
  const result: ImplantCrownInput = {
    crown: { positions: Float32Array.from(outer.vertProperties), index: Uint32Array.from(outer.triVerts) },
    interfaceVoid: { positions: Float32Array.from(inner.vertProperties), index: Uint32Array.from(inner.triVerts) },
    channel: { start: [0, 0, -2], axis: [0, 0, 1], lengthMm: 14, diameterMm: 1.6 },
  };
  cavity.delete(); raw.delete(); crown.delete(); base.delete();
  return result;
}

async function probe(mesh: SolidMesh, points: Array<[number, number, number]>): Promise<Array<number>> {
  const api = await Module(); api.setup();
  const solid = new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: mesh.positions, triVerts: mesh.index }));
  const winding = solid.windingNumber(points);
  solid.delete();
  return winding;
}

describe("coroa com encaixe e canal booleano", () => {
  it("remove material de verdade e devolve uma malha sólida que pode ser salva em STL", async () => {
    const input = await fixtures();
    const original = Float32Array.from(input.crown.positions);
    const output = await buildImplantCrown(input);
    expect(await probe(output, [[0, 0, 1], [0, 0, 5], [2, 0, 5]])).toEqual([0, 0, 1]);
    expect(Array.from(input.crown.positions)).toEqual(Array.from(original));
    const stl = await buildImplantCrownStl(input);
    expect(new DataView(stl.buffer).getUint32(80, true)).toBe(output.index.length / 3);
    expect(stl.byteLength).toBe(84 + output.index.length / 3 * 50);
    const reopened = solidFromStl(stl.buffer);
    expect(await probe(reopened, [[0, 0, 1], [0, 0, 5], [2, 0, 5]])).toEqual([0, 0, 1]);
  });
  it("recusa um canal que não encontra a cavidade do componente", async () => {
    const input = await fixtures();
    input.channel = { ...input.channel, start: [3, 0, -2] };
    await expect(buildImplantCrown(input)).rejects.toThrow("se encontrar");
  });
  it("recusa malha aberta para a coroa", async () => {
    const input = await fixtures();
    input.crown = { positions: input.crown.positions, index: input.crown.index.slice(3) };
    await expect(buildImplantCrown(input)).rejects.toThrow("sólidos fechados");
  });
  it("acompanha um eixo inclinado sem reduzir a coroa a um círculo visual", async () => {
    const input = await fixtures();
    input.channel = { ...input.channel, axis: [0.1, 0, 1] };
    const output = await buildImplantCrown(input);
    expect(await probe(output, [[0.7, 0, 5], [2, 0, 5]])).toEqual([0, 1]);
  });
  it("mantém canal e encaixe alinhados após rotação e translação para a arcada", async () => {
    const input = await fixtures();
    const toArch = new Matrix4().makeRotationY(Math.PI / 2).setPosition(12, 5, -8);
    const crownArch = transformSolid(input.crown, toArch);
    const toolAtPlatform = transformSolid(input.interfaceVoid, new Matrix4().makeTranslation(0, 0, 2));
    const result = await buildCrownInArch(crownArch, toolAtPlatform, { platform: [0, 0, -2], axis: [0, 0, 1], emergenceRadiusMm: 3, emergenceRadiiMm: [3, 2] }, toArch, 1.6, 0);
    const local = transformSolid(result, toArch.clone().invert());
    expect(await probe(local, [[0, 0, 1], [0, 0, 5], [2, 0, 5]])).toEqual([0, 0, 1]);
  });
  it("mantém o eixo e gira só o encaixe indexado ao redor da plataforma", async () => {
    const input = await fixtures();
    const asymmetric = transformSolid(input.interfaceVoid, new Matrix4().makeScale(1.7, 1, 1));
    const seat: AnatomicalImplantSeat = { platform: [0, 0, 0], axis: [0, 0, 1], emergenceRadiusMm: 3, emergenceRadiiMm: [3, 2] };
    const unturned = await buildCrownInArch(input.crown, asymmetric, seat, new Matrix4(), 1.6, 0);
    const turned = await buildCrownInArch(input.crown, asymmetric, seat, new Matrix4(), 1.6, 90);
    const points: Array<[number, number, number]> = [[1.5, 0, 1], [0, 1.5, 1], [0, 0, 5]];
    expect(await probe(unturned, points)).toEqual([0, 1, 0]);
    expect(await probe(turned, points)).toEqual([1, 0, 0]);
  });
  it("recusa uma matriz que altera a escala em milímetros", async () => {
    const input = await fixtures();
    const seat: AnatomicalImplantSeat = { platform: [0, 0, -2], axis: [0, 0, 1], emergenceRadiusMm: 3, emergenceRadiiMm: [3, 2] };
    await expect(buildCrownInArch(input.crown, input.interfaceVoid, seat, new Matrix4().makeScale(2, 2, 2), 1.6, 0)).rejects.toThrow("preservar milímetros");
  });
});
