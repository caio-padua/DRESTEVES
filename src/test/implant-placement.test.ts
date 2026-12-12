import { describe, expect, it } from "vitest";
import { extractionAfterImplant, implantConnection, implantCrownOpacity, implantGingivaXray, implantJaw, implantSide, implantXray, cervicalSeat } from "@/lib/implant-placement";

const implant = { type: "conico", material: "ti4", crown: true };

describe("colocação do implante sem deformar a arcada", () => {
  it("com coroa, mantém o dente original visível", () => {
    expect(extractionAfterImplant([11, 16], 11, true)).toEqual([16]);
  });

  it("sem coroa, mantém somente o espaço do dente", () => {
    expect(extractionAfterImplant([16], 11, false)).toEqual([11, 16]);
  });

  it("a conexão termina dentro da coroa e o corpo fica abaixo do colo", () => {
    for (const tooth of [11, 41, 16, 46]) {
      const connection = implantConnection(tooth, "conico");
      expect(connection).not.toBeNull();
      if (connection === null) { continue; }
      expect(connection.fixtureTop).toBe(0);
      expect(connection.fixtureBottom).toBeLessThan(0);
      expect(connection.abutmentBottom).toBe(0);
      expect(connection.abutmentTop).toBeGreaterThan(0);
      expect(connection.abutmentTop).toBeLessThan(connection.crownHeight);
    }
  });

  it("um implante superior não muda a transparência da arcada inferior", () => {
    const upper = { 11: implant };
    expect(implantXray(upper, "upper", false)).toBe(true);
    expect(implantXray(upper, "lower", false)).toBe(false);
    expect(implantJaw(11)).toBe("upper");
  });

  it("um implante inferior não muda a transparência da arcada superior", () => {
    const lower = { 41: implant };
    expect(implantXray(lower, "lower", false)).toBe(true);
    expect(implantXray(lower, "upper", false)).toBe(false);
    expect(implantJaw(41)).toBe("lower");
  });

  it("o botão Raízes continua valendo para as duas arcadas", () => {
    expect(implantXray({}, "upper", true)).toBe(true);
    expect(implantXray({}, "lower", true)).toBe(true);
  });
});

describe("coroa e gengiva na emergência do implante", () => {
  it("a coroa fechada é opaca e a vazada usa 24% de opacidade", () => {
    expect(implantCrownOpacity(false)).toBe(1);
    expect(implantCrownOpacity(true)).toBe(0.24);
  });

  it("colocar implante não torna a gengiva transparente automaticamente", () => {
    expect(implantGingivaXray(false)).toBe(false);
    expect(implantGingivaXray(true)).toBe(true);
  });
});

describe("implantSide", () => {
  it("inclina para lados opostos à direita e à esquerda do paciente", () => {
    expect(implantSide(16)).toBe(-1);
    expect(implantSide(46)).toBe(-1);
    expect(implantSide(26)).toBe(1);
    expect(implantSide(36)).toBe(1);
  });
});

describe("cervicalSeat", () => {
  // Crown shaped like a tilted molar: a ring at the CEJ (radius 5) and a wider dome above it.
  const crown: Array<[number, number, number]> = [];
  for (let k = 0; k <= 10; k += 1) {
    for (let a = 0; a < 24; a += 1) {
      const t = (a / 24) * Math.PI * 2;
      const r = 5 + Math.sin((k / 10) * Math.PI) * 0.8;
      crown.push([r * Math.cos(t) + 3, 10 + k * 0.7, r * Math.sin(t)]);
    }
  }
  it("seats on the CEJ rim of the real crown, not on a fixed root length", () => {
    const seat = cervicalSeat(crown, [0.2, 1, 0]);
    expect(seat).not.toBeNull();
    expect(seat?.center[0]).toBeCloseTo(3, 0);
    expect(seat?.center[1]).toBeLessThan(11);
    expect(seat?.axis[1]).toBeGreaterThan(0.95);
    expect(seat?.radius).toBeGreaterThan(4.5);
    expect(seat?.radius).toBeLessThan(5.8);
  });
  it("refuses too few vertices", () => {
    expect(cervicalSeat([[0, 0, 0]], [0, 1, 0])).toBeNull();
  });
});
