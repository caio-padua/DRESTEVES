// Orçamento do Mapa do caso: só dentes do plano geram linha; a ponte entra como um item.
import { assembleBridges, pieceKind } from "./case-map";
import type { CaseDraft } from "./case-map";
import { implantTypes } from "./implants";
import type { CatalogPrices } from "./treatment-catalog";
import { itemPrice, itemTitle } from "./treatment-quote";
import type { QuoteItem } from "./treatment-quote";

export type CaseChoice = { lensMaterial: string; shade: string; crownMaterial: string };
export const defaultCaseChoice: CaseChoice = { lensMaterial: "Porcelana feldspática", shade: "BL1", crownMaterial: "Zircônia" };

/**
 * Quote items of a map. Teeth left alone produce nothing; trocar_lente produces removal and new lens.
 * @param draft Working copy.
 * @param choice Material and shade used for every new piece of the plan.
 * @returns Items sorted by tooth.
 */
export function caseQuoteItems(draft: Pick<CaseDraft, "teeth">, choice: CaseChoice): Array<QuoteItem> {
  const { bridges } = assembleBridges(draft.teeth);
  const inBridge = new Set(bridges.flatMap((b): Array<number> => [...b.pilares, ...b.ponticos]));
  const items: Array<QuoteItem> = [];
  const base = { source: "plan", quantity: 1 } as const;
  const type = implantTypes[0];
  for (const t of draft.teeth) {
    const key = String(t.fdi);
    if (pieceKind(t.decisao) === "lens") {
      if (t.decisao === "trocar_lente") { items.push({ ...base, key: `${key}:lens_removal`, tooth: t.fdi, kind: "lens_removal" }); }
      items.push({ ...base, key: `${key}:lens`, tooth: t.fdi, kind: "lens", lens: { material: choice.lensMaterial, shade: choice.shade, thicknessMm: 0.4, mode: "preserve", contour: "natural", wrap: 0 } });
    } else if (t.decisao === "implante") {
      const crown = !inBridge.has(t.fdi);
      items.push({ ...base, key: `${key}:implant`, tooth: t.fdi, kind: "implant", implant: { type: type?.id ?? "conico", material: "ti4", diameterMm: type?.diameter ?? 4.1, lengthMm: type?.length ?? 10, complexity: "simples", connector: true, crown, crownMaterial: choice.crownMaterial, crownShade: choice.shade } });
    } else if ((t.decisao === "coroa" || t.decisao === "trocar_coroa") && !inBridge.has(t.fdi)) {
      items.push({ ...base, key: `${key}:crown`, tooth: t.fdi, kind: "crown", crown: { material: choice.crownMaterial, shade: choice.shade } });
    }
  }
  for (const b of bridges) {
    const first = Math.min(...b.pilares);
    items.push({ ...base, key: `${String(first)}:bridge`, tooth: first, kind: "bridge", bridge: { abutments: b.pilares, pontics: b.ponticos } });
  }
  return items.toSorted((a, b): number => a.tooth - b.tooth || a.key.localeCompare(b.key));
}

export type CaseLine = { key: string; tooth: number; title: string; cents: number; unpriced: boolean };
export type CaseTotals = { lines: Array<CaseLine>; total: number; pieces: number; unpriced: number };

/**
 * Prices a map. A line whose price is 0 is flagged so the screen asks to define it instead of showing R$ 0 as final.
 * @param draft Working copy.
 * @param choice Material and shade.
 * @param base Per-material lens base prices.
 * @param catalog Clinic catalog.
 * @returns Lines, total in cents, number of laboratory pieces and lines without price.
 */
export function caseTotals(draft: Pick<CaseDraft, "teeth">, choice: CaseChoice, base: Record<string, number>, catalog: CatalogPrices): CaseTotals {
  const items = caseQuoteItems(draft, choice);
  const lines = items.map((item): CaseLine => {
    const price = itemPrice(item, base, catalog);
    const missing = item.kind === "bridge" ? price.lines.some((l): boolean => l.cents === 0) : price.total === 0;
    return { key: item.key, tooth: item.tooth, title: itemTitle(item), cents: price.total, unpriced: missing };
  });
  const pieces = items.filter((i): boolean => i.kind === "lens" || i.kind === "crown" || i.kind === "bridge" || (i.kind === "implant" && i.implant.crown)).length;
  return { lines, total: lines.reduce((s, l): number => s + l.cents, 0), pieces, unpriced: lines.filter((l): boolean => l.unpriced).length };
}
