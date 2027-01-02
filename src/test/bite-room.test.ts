import { describe, expect, it } from "vitest";
import type { CrownInput } from "@/lib/arch-measure";
import { biteRoom } from "@/lib/bite-room";
import { exampleSettings, proposeArch, withGumCuts } from "@/lib/lens-proposal";
import type { ToothInput } from "@/lib/lens-proposal";

// A lower tooth as a cloud of points: 5 mm wide, 2 mm deep, edge at z = 8.
function lower(fdi: number, x: number): CrownInput {
  const points: Array<number> = [];
  for (let i = 0; i <= 20; i += 1) { for (let j = 0; j <= 8; j += 1) { for (let k = 0; k <= 16; k += 1) { points.push(x + i * 0.25, j * 0.25, k * 0.5); } } }
  return { fdi, points, origin: [x + 2.5, 1, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
}
// A flat opposing surface at a given height over a span of the arch.
function plate(x: number, width: number, z: number): Array<number> {
  const points: Array<number> = [];
  for (let i = 0; i <= width * 5; i += 1) { for (let j = -5; j <= 15; j += 1) { points.push(x + i * 0.2, j * 0.2, z); } }
  return points;
}

describe("folga da mordida lida no escaneamento", () => {
  it("mede quanto a borda pode subir até o dente oposto", () => {
    const room = biteRoom([lower(41, 0)], [plate(0, 5, 9.2)]);
    expect(room.get(41)).toBeCloseTo(1.2, 1);
  });

  it("sem dente oposto sobre a borda a folga é livre; contato já lido dá zero", () => {
    const room = biteRoom([lower(41, 0), lower(42, 5)], [plate(5, 5, 7.9)]);
    expect(room.get(41)).toBe(Number.POSITIVE_INFINITY);
    expect(room.get(42)).toBe(0);
  });

  it("superfície ao lado do dente, abaixo da borda, não conta como mordida", () => {
    const room = biteRoom([lower(41, 0)], [plate(0, 5, 5), plate(0, 5, 10)]);
    expect(room.get(41)).toBeCloseTo(2, 1);
  });
});

const teeth = [42, 41, 31, 32].map((fdi): ToothInput => ({ fdi, width: 5.5, gapMesial: 0, incisal: 8, gingival: 0, facial: 0, role: "lente" }));
const guide = new Map([[1, 10], [2, 10]]);

describe("altura da lente limitada pela mordida", () => {
  it("sem mordida lida a borda sobe pelo guia; com mordida para antes do dente oposto e mantém a linha", () => {
    const free = proposeArch(teeth, "nivelada", exampleSettings, 0, false, guide);
    expect(free.teeth.every((t): boolean => t.incisalAdd === 2)).toBe(true);
    const bite = new Map([[42, 3], [41, 0.8], [31, 3], [32, 3]]);
    const held = proposeArch(teeth, "nivelada", exampleSettings, 0, false, guide, "masculino", bite);
    // 0,8 mm de folga menos 0,3 mm de espaço: nenhuma borda dos incisivos passa de 0,5 mm, e as quatro ficam na mesma linha.
    expect(held.teeth.map((t): number => t.incisalAdd)).toEqual([0.5, 0.5, 0.5, 0.5]);
    expect(held.teeth.find((t): boolean => t.fdi === 41)?.notes.some((n): boolean => n.includes("parada pela mordida"))).toBe(true);
  });

  it("gancho na borda só onde a mordida lida deixa o espaço", () => {
    const bite = new Map([[42, 5], [41, 5], [31, 0.2], [32, 5]]);
    const out = proposeArch(teeth, "nivelada", exampleSettings, 0, false, undefined, "masculino", bite);
    expect(out.teeth.find((t): boolean => t.fdi === 41)?.edge.wrap).toBe("envolve");
    expect(out.teeth.find((t): boolean => t.fdi === 31)?.edge.wrap).toBe("topo");
  });

  it("gengivoplastia escolhida pelo dentista num dente fica dentro do limite e entra na altura", () => {
    const base = proposeArch(teeth, "nivelada", exampleSettings, 0, false);
    const out = withGumCuts(base, { 41: 1, 31: 9 }, exampleSettings.gumLimit);
    const t41 = out.teeth.find((t): boolean => t.fdi === 41);
    expect(t41?.gumCut).toBe(1);
    expect(t41?.height).toBeCloseTo((base.teeth.find((t): boolean => t.fdi === 41)?.height ?? 0) + 1, 2);
    expect(out.teeth.find((t): boolean => t.fdi === 31)?.gumCut).toBe(exampleSettings.gumLimit);
    expect(out.summary.gumTeeth).toBe(2);
  });
});
