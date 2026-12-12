import { describe, expect, it } from "vitest";
import { extractionAfterImplant, implantConnection, implantCrownOpacity, implantGingivaXray, implantJaw, implantSide, implantXray } from "@/lib/implant-placement";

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
