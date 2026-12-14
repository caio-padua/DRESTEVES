import type { PlacedImplant } from "./implants";
import { implantTypes } from "./implants";
import type { VeneerProfileId } from "./scan-restorations";
import { veneerProfile } from "./scan-restorations";
import type { VeneerReform } from "./veneer-reform";
import { BASE_REFORM } from "./veneer-reform";
import type { CatalogPrices, ImplantChoice, LensChoice, PriceLine } from "./treatment-catalog";
import { implantPrice, lensPrice } from "./treatment-catalog";

export type QuoteItem =
  | { key: string; tooth: number; source: "plan" | "manual"; kind: "lens"; lens: LensChoice; quantity: number }
  | { key: string; tooth: number; source: "plan" | "manual"; kind: "implant"; implant: ImplantChoice; quantity: number };

export type PlanInput = {
  veneers: Readonly<Record<number, VeneerProfileId>>;
  implants: Readonly<Record<number, PlacedImplant>>;
  designs: Readonly<Record<number, VeneerReform>>;
  extracted: ReadonlyArray<number>;
  shade: string;
};

const lensMaterialFor = (profile: VeneerProfileId): string => (profile === "resina" ? "Resina composta" : "Porcelana feldspática");

/**
 * Treatments actually chosen on the 3D plan, one item per FDI tooth and kind.
 * @param plan Odontogram state.
 * @returns Plan items, sorted by tooth.
 */
export function planItems(plan: PlanInput): Array<QuoteItem> {
  const items: Array<QuoteItem> = [];
  for (const [id, profile] of Object.entries(plan.veneers)) {
    const tooth = Number(id);
    if (plan.implants[tooth] !== undefined || plan.extracted.includes(tooth)) { continue; }
    const d = plan.designs[tooth] ?? BASE_REFORM;
    items.push({ key: `${id}:lens`, tooth, source: "plan", kind: "lens", quantity: 1, lens: { material: lensMaterialFor(profile), shade: plan.shade, thicknessMm: veneerProfile(profile).thicknessMm, mode: d.mode, contour: d.contour, wrap: d.wrap } });
  }
  for (const [id, imp] of Object.entries(plan.implants)) {
    const type = implantTypes.find((t): boolean => t.id === imp.type);
    items.push({ key: `${id}:implant`, tooth: Number(id), source: "plan", kind: "implant", quantity: 1, implant: { type: imp.type, material: imp.material, diameterMm: type?.diameter ?? 4.1, lengthMm: type?.length ?? 10, complexity: "simples", connector: imp.crown, crown: imp.crown, crownMaterial: "Zircônia", crownShade: plan.shade } });
  }
  return items.toSorted((a, b): number => a.tooth - b.tooth || a.key.localeCompare(b.key));
}

/**
 * Re-imports the plan: keeps manual items and the commercial edits (complexity, crown material,
 * shade, lens material, quantity) made on still-planned items; drops items no longer planned.
 * @param current Items in the quote.
 * @param planned Fresh planItems output.
 * @returns Items without duplicates.
 */
export function syncItems(current: ReadonlyArray<QuoteItem>, planned: ReadonlyArray<QuoteItem>): Array<QuoteItem> {
  const byKey = new Map(current.map((i): [string, QuoteItem] => [i.key, i]));
  const out = new Map<string, QuoteItem>();
  for (const p of planned) {
    const old = byKey.get(p.key);
    if (old?.kind === "lens" && p.kind === "lens" && old.source === "plan") {
      out.set(p.key, { ...p, quantity: old.quantity, lens: { ...p.lens, material: old.lens.material, shade: old.lens.shade } });
    } else if (old?.kind === "implant" && p.kind === "implant" && old.source === "plan") {
      out.set(p.key, { ...p, quantity: old.quantity, implant: { ...p.implant, complexity: old.implant.complexity, crownMaterial: old.implant.crownMaterial, crownShade: old.implant.crownShade, diameterMm: old.implant.type === p.implant.type ? old.implant.diameterMm : p.implant.diameterMm, lengthMm: old.implant.type === p.implant.type ? old.implant.lengthMm : p.implant.lengthMm } });
    } else {
      out.set(p.key, p);
    }
  }
  for (const i of current) {
    if (i.source === "manual" && !out.has(i.key)) { out.set(i.key, i); }
  }
  return [...out.values()].toSorted((a, b): number => a.tooth - b.tooth || a.key.localeCompare(b.key));
}

/**
 * Teeth with conflicting items: a lens and an implant on one tooth, or more than one item of one kind.
 * @param items Quote items.
 * @returns Human-readable conflicts.
 */
export function conflicts(items: ReadonlyArray<QuoteItem>): Array<string> {
  const out: Array<string> = [];
  const teeth = new Set(items.map((i): number => i.tooth));
  for (const t of teeth) {
    const here = items.filter((i): boolean => i.tooth === t);
    if (here.some((i): boolean => i.kind === "lens") && here.some((i): boolean => i.kind === "implant")) { out.push(`Dente ${String(t)}: lente e implante no mesmo dente.`); }
    if (here.filter((i): boolean => i.kind === "lens").length > 1 || here.filter((i): boolean => i.kind === "implant").length > 1) { out.push(`Dente ${String(t)}: item repetido.`); }
  }
  return out;
}

/**
 * Manual items share the plan key so a tooth cannot hold two items of one kind.
 * @param tooth FDI tooth.
 * @param kind Treatment kind.
 * @returns Item key.
 */
export function manualKey(tooth: number, kind: QuoteItem["kind"]): string {
  return `${String(tooth)}:${kind}`;
}

export type ItemPrice = { lines: Array<PriceLine>; unit: number; total: number };
/**
 * Unit and line price of one item.
 * @param item Quote item.
 * @param base Per-material lens base.
 * @param c Catalog.
 * @returns Price breakdown.
 */
export function itemPrice(item: QuoteItem, base: Record<string, number>, c: CatalogPrices): ItemPrice {
  const p = item.kind === "lens" ? lensPrice(base, c, item.lens) : implantPrice(c, item.implant);
  return { lines: p.lines, unit: p.total, total: p.total * item.quantity };
}

export type Totals = { subtotal: number; discount: number; total: number; entry: number; balance: number; installments: Array<number> };

/**
 * Totals with equal installments; the last absorbs the leftover cents so the sum is exact.
 * @param subtotal Cents.
 * @param discount Cents, clamped to the subtotal.
 * @param entry Cents, clamped to the total.
 * @param count 1 to 18 installments.
 * @returns Totals and each installment.
 */
export function totals(subtotal: number, discount: number, entry: number, count: number): Totals {
  const d = Math.min(Math.max(0, Math.round(discount)), subtotal);
  const total = subtotal - d;
  const e = Math.min(Math.max(0, Math.round(entry)), total);
  const balance = total - e;
  const n = Math.min(18, Math.max(1, Math.round(count)));
  const each = Math.floor(balance / n);
  const installments = balance === 0 ? [] : Array.from({ length: n }, (_, i): number => (i === n - 1 ? balance - each * (n - 1) : each));
  return { subtotal, discount: d, total, entry: e, balance, installments };
}

export const brl = (cents: number): string => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * FDI permanent teeth 11–48.
 * @param tooth Number to check.
 * @returns Whether it is a permanent FDI tooth.
 */
export function isFdi(tooth: number): boolean {
  const q = Math.floor(tooth / 10);
  const p = tooth % 10;
  return Number.isInteger(tooth) && q >= 1 && q <= 4 && p >= 1 && p <= 8;
}
