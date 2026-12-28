import { describe, expect, it } from "vitest";
import { toothBorders, voteCervical, VOTE_GUM, VOTE_NONE } from "@/lib/cervical-vote";

// Coroa inventada: um cilindro de raio 4 mm e 3 andares de 1 mm; cada andar tem 64 quadrados de dois triângulos. Nenhuma geometria de paciente.
const SIDES = 64;
const FLOORS = 3;
const at = (i: number, z: number): [number, number, number] => [4 * Math.cos((i / SIDES) * 2 * Math.PI), 4 * Math.sin((i / SIDES) * 2 * Math.PI), z];
function cylinder(): Float32Array {
  const out: Array<number> = [];
  for (let floor = 0; floor < FLOORS; floor += 1) {
    for (let i = 0; i < SIDES; i += 1) {
      out.push(...at(i, floor), ...at(i + 1, floor), ...at(i + 1, floor + 1), ...at(i, floor), ...at(i + 1, floor + 1), ...at(i, floor + 1));
    }
  }
  return Float32Array.from(out);
}
// Tudo abaixo do andar `gumFloors` é gengiva; acima é o dente 11.
function labelled(gumFloors: number, silentFrom = SIDES): Uint8Array {
  return Uint8Array.from({ length: FLOORS * SIDES * 2 }, (_, face) => {
    const floor = Math.floor(face / (SIDES * 2));
    const side = Math.floor((face % (SIDES * 2)) / 2);
    if (side >= silentFrom) { return VOTE_NONE; }
    return floor < gumFloors ? VOTE_GUM : 11;
  });
}
const positions = cylinder();
const perimeter = 2 * SIDES * 4 * Math.sin(Math.PI / SIDES);

describe("cervical de referência por voto", () => {
  it("a borda do dente é onde ele encosta na gengiva, com o perímetro inteiro", () => {
    const edges = toothBorders(positions, labelled(1)).get(11) ?? [];
    expect(edges).toHaveLength(SIDES);
    expect(edges.every((e) => e.a[2] === 1 && e.b[2] === 1)).toBe(true);
  });
  it("duas fontes na mesma linha: cervical completa, nada incerto", () => {
    const [vote] = voteCervical(positions, [{ source: "pintura", labels: labelled(1) }, { source: "motor", labels: labelled(1) }]);
    expect(vote?.complete).toBe(true);
    expect(vote?.referenceMm).toBeCloseTo(perimeter, 1);
    expect(vote?.uncertainMm).toBe(0);
  });
  it("duas fontes a 1 mm uma da outra: tudo incerto, nenhuma referência", () => {
    const [vote] = voteCervical(positions, [{ source: "pintura", labels: labelled(1) }, { source: "motor", labels: labelled(2) }]);
    expect(vote?.complete).toBe(false);
    expect(vote?.referenceMm).toBe(0);
    expect(vote?.uncertainMm).toBeCloseTo(perimeter, 1);
  });
  it("a terceira fonte desempata: vale a linha em que duas concordam, mesmo contra a pintura", () => {
    const [vote] = voteCervical(positions, [{ source: "pintura", labels: labelled(1) }, { source: "motor", labels: labelled(2) }, { source: "referencia", labels: labelled(2) }]);
    expect(vote?.complete).toBe(true);
    expect(vote?.reference.every((p) => Math.abs(p[2] - 2) < 1e-6)).toBe(true);
  });
  it("uma fonte sozinha nunca vira referência", () => {
    const [vote] = voteCervical(positions, [{ source: "pintura", labels: labelled(1) }]);
    expect(vote?.complete).toBe(false);
    expect(vote?.uncertainMm).toBeCloseTo(perimeter, 1);
  });
  it("onde a segunda fonte se cala, só esse trecho fica incerto", () => {
    const [vote] = voteCervical(positions, [{ source: "pintura", labels: labelled(1) }, { source: "motor", labels: labelled(1, SIDES / 2) }]);
    expect(vote?.complete).toBe(false);
    expect(vote?.uncertainMm).toBeGreaterThan(perimeter * 0.4);
    expect(vote?.uncertainMm).toBeLessThan(perimeter * 0.6);
    expect((vote?.referenceMm ?? 0) + (vote?.uncertainMm ?? 0)).toBeCloseTo(perimeter, 1);
  });
});
