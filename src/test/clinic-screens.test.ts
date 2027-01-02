import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clinicBar, profileFrom } from "@/lib/clinic-screens";

describe("barra única das telas clínicas", () => {
  it("o dentista alcança toda tela clínica por um botão da barra", () => {
    const files = readdirSync("src/routes").filter((name) => name.startsWith("clinica.") && name !== "clinica.index.tsx" && name !== "clinica.tsx");
    const routes = files.map((name) => `/clinica/${name.slice("clinica.".length, -".tsx".length)}`).toSorted();
    const bar = clinicBar("dentista");
    expect([...bar.steps, ...bar.more].map((screen) => screen.path).toSorted()).toEqual(routes);
  });

  it("o protético começa pelo que o dentista delegou e não vê preços nem ficha clínica", () => {
    const bar = clinicBar("protetico");
    const paths = [...bar.steps, ...bar.more].map((screen) => screen.path);
    expect(paths[0]).toBe("/clinica/mapa-do-caso");
    expect(paths).not.toContain("/clinica/configuracao");
    expect(paths).not.toContain("/clinica/avaliacao");
    expect(paths).not.toContain("/clinica/consulta");
  });

  it("perfil desconhecido cai no dentista", () => {
    expect(profileFrom(null)).toBe("dentista");
    expect(profileFrom("outro")).toBe("dentista");
    expect(profileFrom("protetico")).toBe("protetico");
  });
});
