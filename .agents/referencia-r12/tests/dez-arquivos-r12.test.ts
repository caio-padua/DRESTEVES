import { beforeAll, describe, expect, it } from "vitest";
import { ESTEIRA, manifesto } from "../lib/esteira/dez-arquivos";
import { lerGlb } from "../lib/esteira/arquivos-3d";
import { sha256 } from "../lib/odonto/segmentacao-tecidos/revisao";
import { rodarCasoInventado, type CasoRodado } from "./apoio/caso-inventado";

let r: CasoRodado;
beforeAll(async () => { r = await rodarCasoInventado(); }, 180_000);
const de = (id: string) => r.entrega.arquivos.filter((a) => a.id === id);

describe("do escaneamento aos 5 STL e 5 GLB, numa boca inventada", () => {
  it("as dez etapas saem na ordem, sem nada retido", () => {
    expect(ESTEIRA.map((e) => de(e.id).length)).toEqual([2, 1, 11, 1, 1, 11, 8, 11, 1, 1]); expect(r.entrega.retidos).toEqual([]);
  });
  it("o original sai com os mesmos bytes e todo o resto aponta para ele", () => {
    const o = de("stl1").find((a) => a.nome.includes("superior"))!; expect(sha256(o.bytes)).toBe(r.entrega.vinculo.stlSha256); expect(o.situacao).toBe("ORIGINAL");
  });
  it("todo STL que não é o original é um sólido fechado depois de relido", () => {
    for (const a of r.entrega.arquivos.filter((x) => x.id.startsWith("stl") && x.id !== "stl1")) { expect(a.arestasAbertas, a.nome).toBe(0); expect(a.volumeMm3!, a.nome).toBeGreaterThan(0); }
  });
  it("cada dente pode ser retirado pelo nome, e o implante gira sozinho", () => {
    const nomes = lerGlb(de("glb3")[0]!.bytes).map((x) => x.nome); expect(nomes).toHaveLength(12); expect(nomes).toContain("dente-11"); expect(nomes).not.toContain("dente-15");
    expect(lerGlb(de("glb4")[0]!.bytes).map((x) => x.nome)).toEqual(expect.arrayContaining(["lente-11", "coroa-15", "implante-15", "pilar-15"]));
  });
  it("as seis lentes encaixam com 0,05 mm; as coroas saem para rever, sem esconder o motivo", () => {
    const l = de("stl4").filter((a) => a.nome.includes("lente")); expect(l.every((a) => a.situacao === "ENCAIXA")).toBe(true);
    for (const a of de("stl4").filter((x) => x.nome.includes("coroa"))) { expect(a.situacao).toBe("REVER"); expect(a.notas.join(" ")).toMatch(/conferir|pede/); }
  });
  it("raiz e implante nunca aparecem como medida", () => { for (const a of de("stl5")) expect(a.situacao).toBe("ILUSTRATIVO"); });
  it("a revisão humana melhora a separação e nada sai liberado", () => {
    expect(r.placar.acertoGengivaDente).toBeGreaterThan(r.placar.antesDaRevisao); expect((manifesto(r.entrega) as { liberado: boolean }).liberado).toBe(false); expect(r.recibos.every((x) => x.origem === "simulado" && x.custoUsd === 0)).toBe(true); expect(r.recibos).toHaveLength(12);
  });
});
