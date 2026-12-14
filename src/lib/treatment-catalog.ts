import type { VeneerReform } from "./veneer-reform";
import { implantMaterials, implantTypes } from "./implants";

/** Every value is BRL cents. Commercial starting prices, editable; never a clinical indication. */
export const lensMaterials = ["Resina composta", "Porcelana feldspática", "Dissilicato de lítio", "Zircônia"] as const;
export const lensShades = ["BL1", "BL2", "BL3", "BL4", "A1", "A2", "A3", "A3,5", "A4", "B1", "B2", "B3", "C1", "C2", "D2"] as const;
export const lensThicknesses = [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1] as const;
export const designModes: ReadonlyArray<[VeneerReform["mode"], string]> = [["preserve", "Preservar"], ["soften", "Suavizar"], ["repair", "Reparar"]];
export const designContours: ReadonlyArray<[VeneerReform["contour"], string]> = [["natural", "Natural"], ["square", "Reta"], ["round", "Redonda"], ["point", "Ponta"]];
export const designWraps: ReadonlyArray<VeneerReform["wrap"]> = [0, 0.4, 0.8];
export const implantDiameters = [3.3, 3.5, 4, 4.1, 4.3, 5, 6, 7] as const;
export const implantLengths = [5, 6, 8, 10, 11.5, 13, 16, 18, 40] as const;
export const complexities = [["simples", "Simples"], ["media", "Média"], ["complexa", "Complexa"]] as const;
export type Complexity = (typeof complexities)[number][0];
export const crownMaterials = ["Zircônia", "Dissilicato de lítio", "Porcelana feldspática", "Metalocerâmica", "Resina provisória"] as const;

export type CatalogPrices = {
  lensShade: Record<string, number>;
  lensThickness: Record<string, number>;
  lensMode: Record<string, number>;
  lensContour: Record<string, number>;
  lensWrap: Record<string, number>;
  implantType: Record<string, number>;
  implantMaterial: Record<string, number>;
  implantDiameter: Record<string, number>;
  implantLength: Record<string, number>;
  complexity: Record<string, number>;
  connector: number;
  crownMaterial: Record<string, number>;
  crownShade: Record<string, number>;
};

const fill = (keys: ReadonlyArray<string | number>, value: number): Record<string, number> =>
  Object.fromEntries(keys.map((k): [string, number] => [String(k), value]));

export const defaultCatalogPrices: CatalogPrices = {
  lensShade: fill(lensShades, 0),
  lensThickness: fill(lensThicknesses, 0),
  lensMode: fill(designModes.map(([k]): string => k), 0),
  lensContour: fill(designContours.map(([k]): string => k), 0),
  lensWrap: fill(designWraps, 0),
  implantType: fill(implantTypes.map((t): string => t.id), 300_000),
  implantMaterial: fill(implantMaterials.map((m): string => m.id), 0),
  implantDiameter: fill(implantDiameters, 0),
  implantLength: fill(implantLengths, 0),
  complexity: { simples: 0, media: 50_000, complexa: 120_000 },
  connector: 60_000,
  crownMaterial: fill(crownMaterials, 200_000),
  crownShade: fill(lensShades, 0),
};

/**
 * Stored prices over defaults, keeping every saved value and adding new keys.
 * @param saved Possibly partial stored catalog.
 * @returns Complete catalog.
 */
export function mergeCatalog(saved: Partial<CatalogPrices> | undefined): CatalogPrices {
  const d = defaultCatalogPrices;
  const s = saved ?? {};
  return {
    lensShade: { ...d.lensShade, ...s.lensShade },
    lensThickness: { ...d.lensThickness, ...s.lensThickness },
    lensMode: { ...d.lensMode, ...s.lensMode },
    lensContour: { ...d.lensContour, ...s.lensContour },
    lensWrap: { ...d.lensWrap, ...s.lensWrap },
    implantType: { ...d.implantType, ...s.implantType },
    implantMaterial: { ...d.implantMaterial, ...s.implantMaterial },
    implantDiameter: { ...d.implantDiameter, ...s.implantDiameter },
    implantLength: { ...d.implantLength, ...s.implantLength },
    complexity: { ...d.complexity, ...s.complexity },
    connector: s.connector ?? d.connector,
    crownMaterial: { ...d.crownMaterial, ...s.crownMaterial },
    crownShade: { ...d.crownShade, ...s.crownShade },
  };
}

export type LensChoice = { material: string; shade: string; thicknessMm: number; mode: VeneerReform["mode"]; contour: VeneerReform["contour"]; wrap: VeneerReform["wrap"] };
export type ImplantChoice = { type: string; material: string; diameterMm: number; lengthMm: number; complexity: Complexity; connector: boolean; crown: boolean; crownMaterial: string; crownShade: string };
/** Optional filter fields that may be cleared back to undefined. */
export type Filter<T> = { [K in keyof T]?: T[K] | undefined };
export type PriceLine = { label: string; cents: number };
export type Priced = { lines: Array<PriceLine>; total: number };
const choose = <T,>(fixed: T | undefined, all: ReadonlyArray<T>): ReadonlyArray<T> => (fixed === undefined ? all : [fixed]);

const at = (table: Record<string, number>, key: string | number): number => table[String(key)] ?? 0;

/**
 * Lens unit price: material base from the existing per-tooth table plus each differential.
 * @param base Per-material base prices (pricing-config prices).
 * @param c Catalog differentials.
 * @param l Chosen lens.
 * @returns Breakdown and unit total.
 */
export function lensPrice(base: Record<string, number>, c: CatalogPrices, l: LensChoice): Priced {
  const lines: Array<PriceLine> = [
    { label: l.material, cents: base[l.material] ?? 0 },
    { label: `Cor ${l.shade}`, cents: at(c.lensShade, l.shade) },
    { label: `Espessura ${String(l.thicknessMm).replace(".", ",")} mm`, cents: at(c.lensThickness, l.thicknessMm) },
    { label: `Face ${designModes.find(([k]): boolean => k === l.mode)?.[1] ?? l.mode}`, cents: at(c.lensMode, l.mode) },
    { label: `Quina ${designContours.find(([k]): boolean => k === l.contour)?.[1] ?? l.contour}`, cents: at(c.lensContour, l.contour) },
    { label: `Abraço ${String(l.wrap).replace(".", ",")} mm`, cents: at(c.lensWrap, l.wrap) },
  ];
  return { lines, total: lines.reduce((s, x): number => s + x.cents, 0) };
}

/**
 * Implant unit price; connector and crown are separate components charged once.
 * @param c Catalog prices.
 * @param i Chosen implant.
 * @returns Breakdown and unit total.
 */
export function implantPrice(c: CatalogPrices, i: ImplantChoice): Priced {
  const type = implantTypes.find((t): boolean => t.id === i.type)?.label ?? i.type;
  const material = implantMaterials.find((m): boolean => m.id === i.material)?.label ?? i.material;
  const lines: Array<PriceLine> = [
    { label: `Implante ${type}`, cents: at(c.implantType, i.type) },
    { label: material, cents: at(c.implantMaterial, i.material) },
    { label: `Ø ${String(i.diameterMm).replace(".", ",")} mm`, cents: at(c.implantDiameter, i.diameterMm) },
    { label: `${String(i.lengthMm).replace(".", ",")} mm`, cents: at(c.implantLength, i.lengthMm) },
    { label: `Complexidade ${complexities.find(([k]): boolean => k === i.complexity)?.[1] ?? ""}`, cents: at(c.complexity, i.complexity) },
  ];
  if (i.connector) { lines.push({ label: "Conector", cents: c.connector }); }
  if (i.crown) {
    lines.push({ label: `Coroa ${i.crownMaterial}`, cents: at(c.crownMaterial, i.crownMaterial) }, { label: `Cor da coroa ${i.crownShade}`, cents: at(c.crownShade, i.crownShade) });
  }
  return { lines, total: lines.reduce((s, x): number => s + x.cents, 0) };
}

export type LensMatrixRow = LensChoice & { total: number };
/**
 * Every lens combination that matches the filters.
 * @param base Per-material base prices.
 * @param c Catalog.
 * @param filter Fixed fields; missing ones vary.
 * @returns Rows with final unit price.
 */
export function lensMatrix(base: Record<string, number>, c: CatalogPrices, filter: Filter<LensChoice>): Array<LensMatrixRow> {
  const combos = choose(filter.material, lensMaterials).flatMap((material): Array<LensChoice> =>
    choose(filter.shade, lensShades).flatMap((shade): Array<LensChoice> =>
      choose(filter.thicknessMm, lensThicknesses).flatMap((thicknessMm): Array<LensChoice> =>
        choose(filter.mode, designModes.map(([k]): VeneerReform["mode"] => k)).flatMap((mode): Array<LensChoice> =>
          choose(filter.contour, designContours.map(([k]): VeneerReform["contour"] => k)).flatMap((contour): Array<LensChoice> =>
            choose(filter.wrap, designWraps).map((wrap): LensChoice => ({ material, shade, thicknessMm, mode, contour, wrap })))))));
  return combos.map((l): LensMatrixRow => Object.assign(l, { total: lensPrice(base, c, l).total }));
}

export type ImplantMatrixRow = ImplantChoice & { total: number };
/**
 * Implant combinations across type, material, complexity and crown material for fixed size and shade.
 * @param c Catalog.
 * @param filter Fixed fields.
 * @returns Rows with final unit price.
 */
export function implantMatrix(c: CatalogPrices, filter: Filter<ImplantChoice>): Array<ImplantMatrixRow> {
  const combos = choose(filter.type, implantTypes.map((t): string => t.id)).flatMap((type): Array<ImplantChoice> => {
    const def = implantTypes.find((t): boolean => t.id === type);
    return choose(filter.material, implantMaterials.map((m): string => m.id)).flatMap((material): Array<ImplantChoice> =>
      choose(filter.complexity, complexities.map(([k]): Complexity => k)).flatMap((complexity): Array<ImplantChoice> =>
        choose(filter.crown, [false, true]).flatMap((crown): Array<ImplantChoice> =>
          (crown ? choose(filter.crownMaterial, crownMaterials) : ["—"]).map((crownMaterial): ImplantChoice => ({ type, material, complexity, crown, crownMaterial, diameterMm: filter.diameterMm ?? def?.diameter ?? 4.1, lengthMm: filter.lengthMm ?? def?.length ?? 10, connector: filter.connector ?? true, crownShade: filter.crownShade ?? "BL1" })))));
  });
  return combos.map((i): ImplantMatrixRow => Object.assign(i, { total: implantPrice(c, i).total }));
}
