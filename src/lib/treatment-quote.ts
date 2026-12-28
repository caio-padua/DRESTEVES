import type { PlacedImplant } from "./implants";
import { fitsMaterial, implantTypes } from "./implants";
import type { VeneerProfileId } from "./scan-restorations";
import { veneerProfile } from "./scan-restorations";
import type { VeneerReform } from "./veneer-reform";
import { BASE_REFORM } from "./veneer-reform";
import type { CatalogPrices, ImplantChoice, LensChoice, PriceLine, Priced } from "./treatment-catalog";
import { bridgePrice, crownPrice, implantPrice, lensPrice, lensRemovalPrice } from "./treatment-catalog";

export type CrownChoice = { material: string; shade: string };
type Base = { key: string; tooth: number; source: "plan" | "manual"; quantity: number };
/** Plan items keep `origin`, the plan parameters at the last import, to detect plan changes. */
export type QuoteItem =
  | (Base & { kind: "lens"; lens: LensChoice; origin?: LensChoice })
  | (Base & { kind: "implant"; implant: ImplantChoice; origin?: ImplantChoice })
  | (Base & { kind: "crown"; crown: CrownChoice })
  /** One bridge as a single item; `tooth` is its first abutment. */
  | (Base & { kind: "bridge"; bridge: { abutments: Array<number>; pontics: Array<number> } })
  | (Base & { kind: "lens_removal" });

const lensKeys: ReadonlyArray<keyof LensChoice> = ["material", "shade", "thicknessMm", "mode", "contour", "wrap"];
const implantKeys: ReadonlyArray<keyof ImplantChoice> = ["type", "material", "diameterMm", "lengthMm", "complexity", "connector", "crown", "crownMaterial", "crownShade"];

/**
 * Takes every field the plan changed since the last import and keeps the rest of the current edits.
 * @param current Current values.
 * @param before Plan values at the last import.
 * @param after Plan values now.
 * @param keys Fields to compare.
 * @returns Merged values.
 */
export function mergeChoice<T>(current: T, before: T, after: T, keys: ReadonlyArray<keyof T>): T {
  const out = { ...current };
  for (const k of keys) {
    if (after[k] !== before[k]) { out[k] = after[k]; }
  }
  return out;
}

export type PlanInput = {
  veneers: Readonly<Record<number, VeneerProfileId>>;
  implants: Readonly<Record<number, PlacedImplant>>;
  designs: Readonly<Record<number, VeneerReform>>;
  extracted: ReadonlyArray<number>;
  shade: string;
};

function withOrigin<T>(field: "lens", value: T): { lens: T; origin: T };
function withOrigin<T>(field: "implant", value: T): { implant: T; origin: T };
function withOrigin<T>(field: "lens" | "implant", value: T): { lens: T; origin: T } | { implant: T; origin: T } {
  return field === "lens" ? { lens: value, origin: { ...value } } : { implant: value, origin: { ...value } };
}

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
    items.push({ key: `${id}:lens`, tooth, source: "plan", kind: "lens", quantity: 1, ...withOrigin<LensChoice>("lens", { material: lensMaterialFor(profile), shade: plan.shade, thicknessMm: veneerProfile(profile).thicknessMm, mode: d.mode, contour: d.contour, wrap: d.wrap }) });
  }
  for (const [id, imp] of Object.entries(plan.implants)) {
    const type = implantTypes.find((t): boolean => t.id === imp.type);
    items.push({ key: `${id}:implant`, tooth: Number(id), source: "plan", kind: "implant", quantity: 1, ...withOrigin<ImplantChoice>("implant", { type: imp.type, material: imp.material, diameterMm: type?.diameter ?? 4.1, lengthMm: type?.length ?? 10, complexity: "simples", connector: imp.crown, crown: imp.crown, crownMaterial: "Zircônia", crownShade: plan.shade }) });
  }
  return items.toSorted((a, b): number => a.tooth - b.tooth || a.key.localeCompare(b.key));
}

const finite = (v: number): number => (Number.isFinite(v) ? v : 0);

/**
 * Content signature of the plan, compared with what was last imported.
 * @param items Plan items (fresh) or quote items (imported origins).
 * @returns Stable text; equal means nothing in the plan changed.
 */
export function planSignature(items: ReadonlyArray<QuoteItem>): string {
  const parts = items.flatMap((i): Array<string> => {
    if (i.source !== "plan") { return []; }
    if (i.kind === "lens") { return [JSON.stringify([i.key, i.origin ?? i.lens])]; }
    if (i.kind === "implant") { return [JSON.stringify([i.key, i.origin ?? i.implant])]; }
    if (i.kind === "crown") { return [JSON.stringify([i.key, i.crown])]; }
    return [JSON.stringify([i.key, i.kind === "bridge" ? i.bridge : null])];
  });
  return parts.toSorted().join("|");
}

/**
 * Re-imports the plan: fields the plan changed since the last import are updated, commercial
 * edits to unchanged fields and quantities are kept, manual items stay, obsolete items go.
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
      out.set(p.key, { ...p, quantity: old.quantity, lens: mergeChoice(old.lens, old.origin ?? old.lens, p.lens, lensKeys) });
    } else if (old?.kind === "implant" && p.kind === "implant" && old.source === "plan") {
      out.set(p.key, { ...p, quantity: old.quantity, implant: mergeChoice(old.implant, old.origin ?? old.implant, p.implant, implantKeys) });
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
  for (const t of new Set(items.map((i): number => i.tooth))) {
    const here = items.filter((i): boolean => i.tooth === t);
    const lens = here.filter((i): boolean => i.kind === "lens").length;
    const implants = here.filter((i): boolean => i.kind === "implant");
    const crowns = here.filter((i): boolean => i.kind === "crown").length;
    const tooth = `Dente ${String(t)}`;
    if (lens > 1 || implants.length > 1 || crowns > 1) { out.push(`${tooth}: item repetido.`); }
    if (lens > 0 && implants.length > 0) { out.push(`${tooth}: lente e implante no mesmo dente.`); }
    if (lens > 0 && crowns > 0) { out.push(`${tooth}: lente e coroa no mesmo dente.`); }
    if (crowns > 0 && implants.some((i): boolean => i.kind === "implant" && i.implant.crown)) { out.push(`${tooth}: coroa cobrada duas vezes (implante com coroa e coroa isolada).`); }
    for (const i of implants) {
      if (i.kind === "implant" && !fitsMaterial(i.implant.material, i.implant.type)) { out.push(`${tooth}: material incompatível com o tipo de implante.`); }
    }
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

function priceOf(item: QuoteItem, base: Record<string, number>, c: CatalogPrices): Priced {
  if (item.kind === "lens") { return lensPrice(base, c, item.lens); }
  if (item.kind === "implant") { return implantPrice(c, item.implant); }
  if (item.kind === "crown") { return crownPrice(c, item.crown.material, item.crown.shade); }
  if (item.kind === "bridge") { return bridgePrice(c, item.bridge.abutments.length, item.bridge.pontics.length); }
  return lensRemovalPrice(c);
}

/**
 * Short name of an item for lists and totals.
 * @param item Quote item.
 * @returns Title in Portuguese.
 */
export function itemTitle(item: QuoteItem): string {
  if (item.kind === "lens") { return "Lente"; }
  if (item.kind === "crown") { return "Coroa sem implante"; }
  if (item.kind === "implant") { return item.implant.crown ? "Implante com coroa" : "Implante sem coroa"; }
  if (item.kind === "bridge") { return `Ponte ${[...item.bridge.abutments, ...item.bridge.pontics].toSorted((a, b): number => a - b).join("-")}`; }
  return "Remoção da lente existente";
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
  const p = priceOf(item, base, c);
  return { lines: p.lines, unit: p.total, total: p.total * item.quantity };
}

export type Totals = { subtotal: number; discount: number; total: number; entry: number; balance: number; installments: Array<number> };

/**
 * Totals with equal installments; the last absorbs the leftover cents so the sum is exact.
 * @param subtotal Cents.
 * @param rawDiscount Cents, clamped to the subtotal.
 * @param rawEntry Cents, clamped to the total.
 * @param count 1 to 18 installments.
 * @returns Totals and each installment.
 */
export function totals(subtotal: number, rawDiscount: number, rawEntry: number, count: number): Totals {
  const discount = finite(rawDiscount);
  const entry = finite(rawEntry);
  const d = Math.min(Math.max(0, Math.round(discount)), subtotal);
  const total = subtotal - d;
  const e = Math.min(Math.max(0, Math.round(entry)), total);
  const balance = total - e;
  // Never an installment below R$ 1,00.
  const n = Math.min(18, Math.max(1, Math.round(Number.isFinite(count) ? count : 1)), Math.max(1, Math.floor(balance / 100)));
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

/**
 * Parses a BRL amount typed as 1.234,56, 1234.56 or 1234.
 * @param text Typed amount.
 * @returns Cents, or null when it is not a valid non-negative amount.
 */
export function parseMoney(text: string): number | null {
  const t = text.trim().replaceAll(" ", "").replace(/^R\$/u, "");
  if (t === "") { return 0; }
  const normal = t.includes(",") ? t.replaceAll(".", "").replace(",", ".") : t;
  if (!/^\d+(?:\.\d{1,2})?$/u.test(normal)) { return null; }
  return Math.round(Number(normal) * 100);
}
