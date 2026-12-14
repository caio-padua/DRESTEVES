import { describe, expect, it } from "vitest";
import { defaultToothPrices } from "@/lib/veneer-pricing";
import { defaultCatalogPrices, implantMatrix, implantPrice, lensMatrix, lensPrice, mergeCatalog } from "@/lib/treatment-catalog";
import type { ImplantChoice } from "@/lib/treatment-catalog";
import { conflicts, isFdi, itemPrice, planItems, syncItems, totals } from "@/lib/treatment-quote";
import type { PlanInput, QuoteItem } from "@/lib/treatment-quote";
import { quotePdf } from "@/lib/quote-pdf";

const base = { ...defaultToothPrices } satisfies Record<string, number>;
const c = defaultCatalogPrices;
const implant: ImplantChoice = { type: "conico", material: "ti4", diameterMm: 4.1, lengthMm: 11.5, complexity: "simples", connector: true, crown: true, crownMaterial: "Zircônia", crownShade: "BL1" };
const plan: PlanInput = { veneers: { 11: "porcelana", 13: "resina", 21: "porcelana" }, implants: { 36: { type: "conico", material: "ti4", crown: true }, 46: { type: "curto", material: "ti4", crown: false } }, designs: { 13: { mode: "soften", strength: 50, contour: "point", wrap: 0 } }, extracted: [], shade: "BL2" };

describe("tabela de preços", () => {
  it("implante unitário 3000 + conector 600 + coroa cerâmica 2000", () => {
    expect(implantPrice(c, implant).total).toBe(560_000);
    expect(implantPrice(c, { ...implant, crown: false, connector: false }).total).toBe(300_000);
  });
  it("complexidade média +500 e complexa +1200", () => {
    expect(implantPrice(c, { ...implant, complexity: "media" }).total).toBe(610_000);
    expect(implantPrice(c, { ...implant, complexity: "complexa" }).total).toBe(680_000);
  });
  it("lente usa a base por material e cores sem ágio por padrão", () => {
    const l = { material: "Porcelana feldspática", shade: "BL1", thicknessMm: 0.4, mode: "preserve" as const, contour: "natural" as const, wrap: 0 as const };
    expect(lensPrice(base, c, l).total).toBe(420_000);
    expect(lensPrice(base, c, { ...l, shade: "A3" }).total).toBe(420_000);
    const custom = mergeCatalog({ lensContour: { point: 15_000 } });
    expect(lensPrice(base, custom, { ...l, contour: "point" }).total).toBe(435_000);
    expect(custom.lensShade["BL4"]).toBe(0);
  });
  it("matriz cruza todas as combinações filtradas", () => {
    expect(lensMatrix(base, c, {}).length).toBe(4 * 15 * 7 * 3 * 4 * 3);
    const rows = lensMatrix(base, c, { shade: "BL1", mode: "preserve", contour: "natural", wrap: 0 });
    expect(rows.length).toBe(28);
    expect(rows.find((r) => r.material === "Resina composta")?.total).toBe(120_000);
    expect(implantMatrix(c, { material: "ti4", crown: false }).length).toBe(9 * 3);
  });
});

describe("plano FDI", () => {
  it("importa lentes e implantes por dente com parâmetros do plano", () => {
    const items = planItems(plan);
    expect(items.map((i) => i.key)).toEqual(["11:lens", "13:lens", "21:lens", "36:implant", "46:implant"]);
    const canine = items.find((i) => i.key === "13:lens");
    expect(canine?.kind === "lens" ? canine.lens : null).toMatchObject({ material: "Resina composta", thicknessMm: 0.6, contour: "point", mode: "soften", shade: "BL2" });
    const no = items.find((i) => i.key === "46:implant");
    expect(no?.kind === "implant" ? [no.implant.crown, no.implant.connector] : null).toEqual([false, false]);
  });
  it("ressincroniza sem duplicar, remove obsoletos e mantém edições e manuais", () => {
    const first = planItems(plan);
    const target = first.find((i) => i.key === "36:implant");
    if (target?.kind === "implant") { target.implant.complexity = "complexa"; }
    const manual: QuoteItem = { key: "24:lens", tooth: 24, source: "manual", kind: "lens", quantity: 1, lens: { material: "Zircônia", shade: "A1", thicknessMm: 0.5, mode: "preserve", contour: "natural", wrap: 0 } };
    const next = syncItems([...first, manual], planItems({ ...plan, veneers: { 11: "porcelana", 13: "resina" } }));
    expect(next.map((i) => i.key)).toEqual(["11:lens", "13:lens", "24:lens", "36:implant", "46:implant"]);
    const imp = next.find((i) => i.key === "36:implant");
    expect(imp?.kind === "implant" ? imp.implant.complexity : null).toBe("complexa");
    expect(syncItems(next, planItems(plan)).length).toBe(6);
  });
  it("não cobra lente em dente com implante e aponta conflito manual", () => {
    expect(planItems({ ...plan, veneers: { 36: "porcelana" } }).filter((i) => i.tooth === 36).length).toBe(1);
    const lens: QuoteItem = { key: "36:lens", tooth: 36, source: "manual", kind: "lens", quantity: 1, lens: { material: "Zircônia", shade: "A1", thicknessMm: 0.5, mode: "preserve", contour: "natural", wrap: 0 } };
    expect(conflicts([...planItems(plan), lens])).toEqual(["Dente 36: lente e implante no mesmo dente."]);
  });
  it("valida FDI", () => {
    expect([11, 28, 48].every((t) => isFdi(t))).toBe(true);
    expect([10, 19, 51, 9].some((t) => isFdi(t))).toBe(false);
  });
});

describe("soma e parcelas", () => {
  it("subtotal soma quantidades", () => {
    const items = planItems(plan);
    const sum = items.reduce((s, i) => s + itemPrice(i, base, c).total, 0);
    expect(sum).toBe(420_000 + 120_000 + 420_000 + 560_000 + 300_000);
  });
  it("parcelas até 18x, última ajusta os centavos", () => {
    const t = totals(1_000_001, 1, 100_000, 18);
    expect(t.total).toBe(1_000_000);
    expect(t.installments.length).toBe(18);
    expect(t.installments.reduce((a, b) => a + b, 0)).toBe(t.balance);
    expect(totals(100, 0, 0, 30).installments.length).toBe(18);
    expect(totals(500, 900, 0, 3).total).toBe(0);
    expect(totals(500, 0, 900, 3)).toMatchObject({ entry: 500, balance: 0, installments: [] });
  });
});

describe("PDF", () => {
  it("gera várias páginas com os mesmos totais e sem custos internos", () => {
    const rows = Array.from({ length: 60 }, (_, i) => ({ tooth: 11 + (i % 8), description: "Lente Porcelana feldspática · BL1 · 0,4 mm · Preservar · quina Natural", quantity: 1, unit: 420_000, total: 420_000 }));
    const t = totals(rows.length * 420_000, 0, 0, 18);
    const doc = quotePdf({ patient: "Paciente de teste", professional: "Dr. Bruno Esteves", date: "14/12/2026", validity: "29/12/2026", revision: 1 }, rows, t);
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    const text = doc.output();
    expect(text).toContain("Paciente de teste");
    expect(text).not.toMatch(/cr[eé]dito/iu);
  });
});
