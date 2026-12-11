import { GINGIVA, UNMARKED } from "@/lib/scan-marking";
import { archHeights, rootPlacements, simulateLabels } from "@/lib/scan-simulation";

function arch(angles: number, perAngle: number, zLow: number, zHigh: number): Float32Array {
  const out = new Float32Array(angles * perAngle * 3);
  let k = 0;
  for (let a = 0; a < angles; a++) {
    const theta = Math.PI * (a / (angles - 1));
    for (let s = 0; s < perAngle; s++) {
      out[k * 3] = Math.cos(theta) * 20;
      out[k * 3 + 1] = Math.sin(theta) * 20;
      out[k * 3 + 2] = zLow + ((zHigh - zLow) * s) / (perAngle - 1);
      k += 1;
    }
  }
  return out;
}

describe("altura da arcada", () => {
  it("põe a base da arcada superior no topo e a da inferior embaixo", () => {
    const points = new Float32Array([0, 0, 13, 0, 0, -8]);
    expect(Array.from(archHeights(points, "upper"))).toEqual([1, 0]);
    expect(Array.from(archHeights(points, "lower"))).toEqual([0, 1]);
  });
});

describe("pintura de gengiva e dente", () => {
  it("marca como gengiva tudo acima da linha escolhida", () => {
    const labels = simulateLabels(new Float32Array([0, 0, 13, 0, 0, 0, 0, 0, -8]), "upper", 0.5);
    expect(Array.from(labels)).toEqual([GINGIVA, UNMARKED, UNMARKED]);
  });

  it("não cria triângulos quando o exame está vazio", () => {
    expect(simulateLabels(new Float32Array(0), "upper", 0.5).length).toBe(0);
  });
});

describe("raízes ilustrativas", () => {
  const sample = arch(64, 400, -8, 13);

  it("espalha 14 raízes ao longo da arcada", () => {
    expect(rootPlacements(sample, "upper", 0.5)).toHaveLength(14);
  });

  it("apóia cada raiz abaixo da linha da gengiva na arcada superior", () => {
    const gumZ = -8 + 21 * 0.5;
    for (const root of rootPlacements(sample, "upper", 0.5)) {
      expect(root.position[2]).toBeLessThan(gumZ);
      expect(root.length).toBe(11);
    }
  });

  it("inverte o lado na arcada inferior", () => {
    const gumZ = 13 - 21 * 0.5;
    for (const root of rootPlacements(sample, "lower", 0.5)) {
      expect(root.position[2]).toBeGreaterThan(gumZ);
    }
  });

  it("não inventa raízes sem superfície", () => {
    expect(rootPlacements(new Float32Array(0), "upper", 0.5)).toEqual([]);
  });
});
