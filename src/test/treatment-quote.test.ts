import { describe, expect, it } from "vitest";
import { defaultToothPrices } from "@/lib/veneer-pricing";
import { crownPrice, defaultCatalogPrices, extraLabel, implantMatrix, implantPrice, lensMatrix, lensPrice, mergeCatalog } from "@/lib/treatment-catalog";
import type { ImplantChoice } from "@/lib/treatment-catalog";
import { conflicts, isFdi, itemPrice, parseMoney, planItems, planSignature, syncItems, totals } from "@/lib/treatment-quote";
import type { PlanInput, QuoteItem } from "@/lib/treatment-quote";
import { quotePdf } from "@/lib/quote-pdf";

const base = { ...defaultToothPrices } satisfies Record<string, number>;
const c = defaultCatalogPrices;
const implant: ImplantChoice = { type: "conico", material: "ti4", diameterMm: 4.1, lengthMm: 11.5, complexity: "simples", connector: true, crown: true, crownMaterial: "Zircônia", crownShade: "BL1" };
const plan: PlanInput = { veneers: { 11: "porcelana", 13: "resina", 21: "porcelana" }, implants: { 36: { type: "conico", material: "ti4", crown: true }, 46: { type: "curto", material: "ti4", crown: false } }, designs: { 13: { mode: "soften", strength: 50, contour: "point", wrap: 0 } }, extracted: [], shade: "BL2" };

describe("tabela de preços", () => {
  it("implante cônico 3000 + conector 600 + coroa zircônia 2200 + BL1 100", () => {
    expect(implantPrice(c, implant).total).toBe(590_000);
    expect(implantPrice(c, { ...implant, crown: false, connector: false }).total).toBe(300_000);
  });
  it("complexidade média +500 e complexa +1200", () => {
    expect(implantPrice(c, { ...implant, complexity: "media" }).total).toBe(640_000);
    expect(implantPrice(c, { ...implant, complexity: "complexa" }).total).toBe(710_000);
  });
  it("preços comerciais iniciais por tipo, material, diâmetro, comprimento e coroa", () => {
    const bare = { ...implant, connector: false, crown: false };
    expect(implantPrice(c, { ...bare, type: "subperiosteo" }).total).toBe(1_100_000);
    expect(implantPrice(c, { ...bare, type: "zigomatico" }).total).toBe(950_000);
    expect(implantPrice(c, { ...bare, material: "tizr" }).total).toBe(370_000);
    expect(implantPrice(c, { ...bare, diameterMm: 3.3, lengthMm: 40 }).total).toBe(300_000 + 15_000 + 120_000);
    expect(implantPrice(c, { ...bare, diameterMm: 7, lengthMm: 5 }).total).toBe(300_000 + 45_000 + 40_000);
    expect(crownPrice(c, "Resina provisória", "A2").total).toBe(55_000);
    expect(crownPrice(c, "Metalocerâmica", "BL2").total).toBe(168_000);
    expect(extraLabel(0)).toBe("Incluído");
  });
  it("zircônia só em implante reto de peça única", () => {
    const rows = implantMatrix(c, { material: "zirconia", crown: false, complexity: "simples" });
    expect(rows.map((r) => r.type).toSorted()).toEqual(["cilindrico", "conico", "curto", "estreito", "largo"].toSorted());
  });
  it("lente usa a base por material e cores sem ágio por padrão", () => {
    const l = { material: "Porcelana feldspática", shade: "BL1", thicknessMm: 0.4, mode: "preserve" as const, contour: "natural" as const, wrap: 0 as const };
    expect(lensPrice(base, c, l).total).toBe(430_000);
    expect(lensPrice(base, c, { ...l, shade: "A3" }).total).toBe(420_000);
    expect(lensPrice(base, c, { ...l, shade: "A3", thicknessMm: 0.2, mode: "repair", contour: "point", wrap: 0.8 }).total).toBe(420_000 + 25_000 + 18_000 + 9000 + 16_000);
    const custom = mergeCatalog({ lensContour: { point: 15_000 } });
    expect(lensPrice(base, custom, { ...l, contour: "point" }).total).toBe(445_000);
    expect(custom.lensShade["BL4"]).toBe(3000);
  });
  it("matriz cruza todas as combinações filtradas", () => {
    expect(lensMatrix(base, c, {}).length).toBe(4 * 15 * 7 * 3 * 4 * 3);
    const rows = lensMatrix(base, c, { shade: "BL1", mode: "preserve", contour: "natural", wrap: 0 });
    expect(rows.length).toBe(28);
    expect(rows.find((r) => r.material === "Resina composta" && r.thicknessMm === 0.4)?.total).toBe(130_000);
    expect(rows.find((r) => r.material === "Resina composta" && r.thicknessMm === 0.4)?.lines.at(-1)).toEqual({ label: "Abraço 0 mm", cents: 0 });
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
  it("detecta mudança de conteúdo no mesmo dente e atualiza só o que mudou", () => {
    const first = planItems(plan);
    const edited = first.map((i): QuoteItem => (i.kind === "implant" && i.tooth === 36 ? { ...i, implant: { ...i.implant, complexity: "media", crownMaterial: "Dissilicato de lítio" } } : i));
    expect(planSignature(edited)).toBe(planSignature(first));
    const changed = planItems({ ...plan, shade: "A1", implants: { ...plan.implants, 36: { type: "cilindrico", material: "ti4", crown: true } } });
    expect(planSignature(changed)).not.toBe(planSignature(edited));
    const next = syncItems(edited, changed);
    expect(planSignature(next)).toBe(planSignature(changed));
    const imp = next.find((i) => i.key === "36:implant");
    expect(imp?.kind === "implant" ? [imp.implant.type, imp.implant.lengthMm, imp.implant.crownShade, imp.implant.complexity, imp.implant.crownMaterial] : null).toEqual(["cilindrico", 10, "A1", "media", "Dissilicato de lítio"]);
    const lens = next.find((i) => i.key === "11:lens");
    expect(lens?.kind === "lens" ? lens.lens.shade : null).toBe("A1");
    expect(next.length).toBe(first.length);
  });
  it("coroa isolada não cobra implante e não duplica coroa no mesmo dente", () => {
    const crown: QuoteItem = { key: "36:crown", tooth: 36, source: "manual", kind: "crown", quantity: 1, crown: { material: "Zircônia", shade: "A2" } };
    expect(itemPrice(crown, base, c).total).toBe(220_000);
    expect(conflicts([...planItems(plan), crown])).toEqual(["Dente 36: coroa cobrada duas vezes (implante com coroa e coroa isolada)."]);
    expect(conflicts([...planItems(plan), { ...crown, key: "46:crown", tooth: 46 }])).toEqual([]);
    const zr: QuoteItem = { key: "17:implant", tooth: 17, source: "manual", kind: "implant", quantity: 1, implant: { ...implant, type: "zigomatico", material: "zirconia" } };
    expect(conflicts([zr])).toEqual(["Dente 17: material incompatível com o tipo de implante."]);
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
    expect(sum).toBe(428_000 + 151_000 + 428_000 + 588_000 + 395_000);
  });
  it("parcelas até 18x, última ajusta os centavos", () => {
    const t = totals(1_000_001, 1, 100_000, 18);
    expect(t.total).toBe(1_000_000);
    expect(t.installments.length).toBe(18);
    expect(t.installments.reduce((a, b) => a + b, 0)).toBe(t.balance);
    expect(totals(1_000_000, 0, 0, 30).installments.length).toBe(18);
    expect(totals(500, 900, 0, 3).total).toBe(0);
    expect(totals(500, 0, 900, 3)).toMatchObject({ entry: 500, balance: 0, installments: [] });
    expect(totals(250, 0, 0, 18).installments).toEqual([125, 125]);
    expect(totals(99, 0, 0, 5).installments).toEqual([99]);
    expect(totals(1000, 0, 0, 18).installments.every((v) => v >= 100)).toBe(true);
    expect(totals(10_000, Number.NaN, Number.NaN, Number.NaN)).toMatchObject({ total: 10_000, installments: [10_000] });
  });
  it("valores em R$ inválidos são rejeitados", () => {
    expect(parseMoney("1.250,50")).toBe(125_050);
    expect(parseMoney("R$ 300")).toBe(30_000);
    expect(parseMoney("12.5")).toBe(1250);
    expect(parseMoney("")).toBe(0);
    expect(parseMoney("-5")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
    expect(parseMoney("1,234")).toBeNull();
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
    expect(text).toContain(`Página 1 de ${String(doc.getNumberOfPages())}`);
  });
});
