import { describe, expect, it } from "vitest";
import { agreement, engineLabels, isFdi, readSplit, splitParts, splitPose, spreadOffset, SPREAD_MAX_MM, toothColor } from "../lib/arch-split";

// Four right triangles of 0.5 mm² each, side by side along x.
const positions = Float32Array.from([0, 1, 2, 3].flatMap((i) => [i, 0, 0, i + 1, 0, 0, i, 1, 0]));
const file = (labels: Array<number>, extra: { faces?: number; formato?: string } = {}): string =>
  JSON.stringify({
    formato: "pax-separacao/1", titulo: "Referência", origem: "Arquivo recebido", data: "2026-12-27", arcada: "lower",
    sha256: "a".repeat(64), faces: labels.length, rotulos: btoa(String.fromCodePoint(...labels)), linha: [], avisos: [], limites: ["Uma boca"], ...extra,
  });

describe("arcada separada", () => {
  it("lê a referência e recusa rótulos que não cabem no escaneamento", () => {
    expect([...readSplit(file([0, 31, 31, 41])).labels]).toEqual([0, 31, 31, 41]);
    expect(() => readSplit(file([0, 31, 31, 41], { faces: 5 }))).toThrow("não correspondem");
    expect(() => readSplit(file([0, 19, 31, 41]))).toThrow("não correspondem");
    expect(() => readSplit(file([0, 31], { formato: "outro" }))).toThrow("pax-separacao/1");
    expect(() => readSplit("{")).toThrow("não pôde ser lido");
  });

  it("aceita só dentes permanentes como número", () => {
    expect([11, 18, 28, 31, 48].every((n) => isFdi(n))).toBe(true);
    expect([0, 1, 10, 19, 20, 29, 49, 11.5].some((n) => isFdi(n))).toBe(false);
  });

  it("reparte todos os triângulos originais sem perder nem mover nenhum", () => {
    const parts = splitParts(positions, Uint8Array.from([0, 31, 31, 41]));
    expect(parts.map((p) => [p.label, p.positions.length / 9, p.areaMm2])).toEqual([[0, 1, 0.5], [31, 2, 1], [41, 1, 0.5]]);
    expect([...(parts[1]?.positions ?? [])]).toEqual([...positions.subarray(9, 27)]);
    expect(parts[2]?.centre[0]).toBeCloseTo(3 + 1 / 3, 6);
    expect(() => splitParts(positions, Uint8Array.from([0, 31]))).toThrow(RangeError);
  });

  it("gengiva e superfície sem dono do motor viram zero", () => {
    const labels = engineLabels([{ label: 1, faces: [0] }, { label: 0, faces: [1] }, { label: 31, faces: [2, 3] }], 4);
    expect([...labels]).toEqual([0, 0, 31, 31]);
    expect(() => engineLabels([{ label: 31, faces: [9] }], 4)).toThrow(RangeError);
  });

  it("mede a concordância por área e por número do dente", () => {
    const same = agreement(positions, Uint8Array.from([0, 31, 31, 41]), Uint8Array.from([0, 31, 31, 41]));
    expect(same.matched).toBe(2);
    expect(same.engineOnlyMm2 + same.referenceOnlyMm2).toBe(0);
    // The reference gives the 31 one more triangle and calls the last tooth 42.
    const other = agreement(positions, Uint8Array.from([0, 31, 31, 41]), Uint8Array.from([31, 31, 31, 42]));
    const tooth31 = other.teeth.find((t) => t.tooth === 31);
    expect(tooth31?.overlap).toBeCloseTo(1 / 1.5, 6);
    expect(other.teeth.find((t) => t.tooth === 41)?.overlap).toBe(0);
    expect(other.matched).toBe(0);
    expect(other.referenceOnlyMm2).toBe(0.5);
    expect(other.bothMm2).toBe(1.5);
  });

  it("afasta o dente para fora e para longe da gengiva, dentro do limite", () => {
    expect(spreadOffset([10, 0, 0], [0, 0, 0], 0, false)).toEqual([0, 0, 0]);
    expect(spreadOffset([10, 0, 0], [0, 0, 0], 5, false)).toEqual([3, 0, 5]);
    expect(spreadOffset([10, 0, 0], [0, 0, 0], 5, true)[2]).toBe(-5);
    expect(spreadOffset([0, -10, 0], [0, 0, 0], 99, false)[2]).toBe(SPREAD_MAX_MM);
  });

  it("vizinhos e espelhados não recebem a mesma cor", () => {
    expect(toothColor(11)).not.toBe(toothColor(12));
    expect(toothColor(11)).not.toBe(toothColor(21));
    expect(toothColor(47)).not.toBe(toothColor(48));
  });

  it("as vistas olham a arcada do lado da mordida de cada arcada", () => {
    const frame = { centre: [0, 0, 0], front: [0, -1, 0], focus: [0, -25, 3], radius: 40, upper: false } as const;
    expect(splitPose("mordida", frame, 1.5).position[2]).toBeGreaterThan(100);
    expect(splitPose("mordida", { ...frame, upper: true }, 1.5).position[2]).toBeLessThan(-100);
    expect(splitPose("frente", frame, 1.5).position[1]).toBeLessThan(-100);
    expect(Math.abs(splitPose("lado", frame, 1.5).position[0])).toBeGreaterThan(100);
    const near = splitPose("perto", frame, 1.5);
    expect(near.target).toEqual([0, -25, 3]);
    expect(Math.hypot(near.position[0], near.position[1] + 25, near.position[2] - 3)).toBeLessThan(100);
    // A narrow phone screen steps back so the whole arch still fits.
    expect(splitPose("frente", frame, 0.5).position[1]).toBeLessThan(splitPose("frente", frame, 1.5).position[1]);
  });
});
