import { describe, expect, it } from "vitest";
import { implantCollarGeometry, implantFixtureGeometry } from "@/lib/implant-geometry";
import { implantTypes } from "@/lib/implants";
import { crownEmergenceOutline, crownEmergenceRadii, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";

describe("rosca no lado ósseo do colo cervical", () => {
  it("nenhum vértice atravessa a plataforma, mesmo nos tipos inclinados", () => {
    for (const type of implantTypes) {
      for (const side of [-1, 1]) {
        const geometry = implantFixtureGeometry(type.form, type.diameter, type.length, type.tilt * Math.PI / 180 * side);
        const positions = geometry.getAttribute("position");
        let maximum = Number.NEGATIVE_INFINITY;
        let minimum = Number.POSITIVE_INFINITY;
        for (let i = 0; i < positions.count; i += 1) {
          maximum = Math.max(maximum, positions.getY(i));
          minimum = Math.min(minimum, positions.getY(i));
          expect(positions.getY(i) - PLATFORM_BELOW_CEJ_MM).toBeLessThanOrEqual(0);
        }
        expect(maximum).toBe(0);
        expect(minimum).toBeLessThan(-1);
        geometry.dispose();
      }
    }
  });
});

describe("colar elíptico", () => {
  it("mantém a base circular e a proporção largura/profundidade no topo", () => {
    const geometry = implantCollarGeometry(1.8, 2, [4, 2]);
    const positions = geometry.getAttribute("position");
    let topX = 0; let topZ = 0; let baseX = 0; let baseZ = 0;
    for (let i = 0; i < positions.count; i += 1) {
      if (positions.getY(i) === 2) { topX = Math.max(topX, Math.abs(positions.getX(i))); topZ = Math.max(topZ, Math.abs(positions.getZ(i))); }
      if (positions.getY(i) === 0) { baseX = Math.max(baseX, Math.abs(positions.getX(i))); baseZ = Math.max(baseZ, Math.abs(positions.getZ(i))); }
    }
    expect(topX).toBeCloseTo(4);
    expect(topZ).toBeCloseTo(2);
    expect(baseX).toBeCloseTo(1.8);
    expect(baseZ).toBeCloseTo(1.8);
    geometry.dispose();
  });
  it("mede largura e profundidade da cervical, não do topo mais largo", () => {
    const positions: Array<number> = [];
    for (let sector = 0; sector < 120; sector += 1) {
      const a = sector * Math.PI * 2 / 120;
      positions.push(4 * Math.cos(a), 2 * Math.sin(a), 0, 9 * Math.cos(a), 7 * Math.sin(a), 8);
    }
    const radii = crownEmergenceRadii(positions, 8);
    expect(radii[0]).toBeCloseTo(3.76, 1);
    expect(radii[1]).toBeCloseTo(1.88, 1);
    expect(radii[0] / radii[1]).toBeCloseTo(2, 1);
  });
  it("centraliza o colar na mesma cervical usada para os semieixos", () => {
    const positions: Array<number> = [];
    for (let sector = 0; sector < 120; sector += 1) {
      const a = sector * Math.PI * 2 / 120;
      positions.push(4 * Math.cos(a) + 3, 2 * Math.sin(a) - 1, 0);
    }
    const outline = crownEmergenceOutline(positions, 8);
    expect(outline.center[0]).toBeCloseTo(3, 1);
    expect(outline.center[1]).toBeCloseTo(-1, 1);
    expect(outline.center[2]).toBe(0);
  });
});
