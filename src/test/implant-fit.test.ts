import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { adjustedImplantSeat, estimateCrownAxis } from "@/lib/implant-fit";
import { implantSeatFromCervical, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { toothViewPlanKey } from "@/lib/tooth-render";

function inclinedSections(): Array<number> {
  const points: Array<number> = [];
  for (let level = 0; level < 8; level += 1) {
    const z = 10 * (0.085 + level * 0.09);
    for (let i = 0; i < 120; i += 1) {
      const angle = 2 * Math.PI * i / 120;
      points.push(1 + 0.2 * z + 3 * Math.cos(angle), -0.7 - 0.1 * z + 2 * Math.sin(angle), z);
    }
  }
  // A palatal outlier at one level must not drive the fitted centreline.
  for (let i = 0; i < 50; i += 1) { points.push(1, -15, 0.85); }
  return points;
}

describe("eixo protético no referencial do dente", () => {
  it("recupera o centro e a inclinação de seções inclinadas apesar de um fragmento isolado", () => {
    const fit = estimateCrownAxis(inclinedSections(), 10);
    expect(fit).not.toBeNull();
    if (fit === null) { return; }
    expect(fit.sections).toBe(8);
    expect(fit.center[0]).toBeCloseTo(1, 1);
    expect(fit.center[1]).toBeCloseTo(-0.7, 1);
    expect(fit.axis[0] / fit.axis[2]).toBeCloseTo(0.2, 2);
    expect(fit.axis[1] / fit.axis[2]).toBeCloseTo(-0.1, 2);
  });
  it("não afirma um eixo quando não há seções suficientes", () => {
    expect(estimateCrownAxis([0, 0, 0, 1, 1, 1], 10)).toBeNull();
    expect(estimateCrownAxis(inclinedSections(), 0)).toBeNull();
  });
  it("gira pelo pivô cervical e desloca o implante exatamente 0,1 mm", () => {
    const seat = implantSeatFromCervical([1, 2, 0], [0, 0, 1], 3);
    expect(seat).not.toBeNull();
    if (seat === null) { return; }
    const adjusted = adjustedImplantSeat(seat, { xMm: 0.1, yMm: -0.2, zMm: 0.3, tiltXDeg: 8, tiltYDeg: -5 });
    const pivot = new Vector3(...adjusted.platform).addScaledVector(new Vector3(...adjusted.axis), PLATFORM_BELOW_CEJ_MM);
    expect(pivot.x).toBeCloseTo(1.1, 8);
    expect(pivot.y).toBeCloseTo(1.8, 8);
    expect(pivot.z).toBeCloseTo(0.3, 8);
    expect(Math.hypot(...adjusted.axis)).toBeCloseTo(1, 8);
  });
  it("não reutiliza imagem renderizada depois de mudar o diâmetro ou a posição do canal", () => {
    const implant = { type: "conico", material: "ti4", crown: true };
    const original = toothViewPlanKey(11, false, true, implant);
    const diameter = toothViewPlanKey(11, false, true, { ...implant, channelDiameterMm: 1.6 });
    const moved = toothViewPlanKey(11, false, true, { ...implant, adjustment: { xMm: 0.1, yMm: 0, zMm: 0, tiltXDeg: 0, tiltYDeg: 0 } });
    expect(diameter).not.toBe(original);
    expect(moved).not.toBe(original);
  });
});
