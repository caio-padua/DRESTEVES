import { describe, expect, it } from "vitest";
import { rankByResistance, veneerMaterials } from "@/lib/veneer-materials";

describe("Materiais confirmados da clínica", () => {
  it("inclui todas as opções confirmadas pelo usuário", () => {
    expect(veneerMaterials.map((material) => material.name)).toEqual([
      "Resina composta",
      "Porcelana feldspática",
      "Dissilicato de lítio",
      "Zircônia",
    ]);
  });

  it("ordena a resistência da zircônia à porcelana feldspática", () => {
    expect(rankByResistance()).toEqual(["Zircônia", "Dissilicato de lítio", "Resina composta", "Porcelana feldspática"]);
  });
});
