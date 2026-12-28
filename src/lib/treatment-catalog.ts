import type { VeneerReform } from "./veneer-reform";
import { fitsMaterial, implantMaterials, implantTypes } from "./implants";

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
  /** Bridge price per element: abutment (pilar) and pontic. 0 = price not defined yet. */
  bridge: Record<string, number>;
  /** Removal of one existing lens. 0 = price not defined yet. */
  lensRemoval: number;
};

const fill = (keys: ReadonlyArray<string | number>, value: number): Record<string, number> =>
  Object.fromEntries(keys.map((k): [string, number] => [String(k), value]));

const reais = (values: Record<string, number>): Record<string, number> =>
  Object.fromEntries(Object.entries(values).map(([k, v]): [string, number] => [k, Math.round(v * 100)]));
const shadeExtras = { ...fill(lensShades, 0), BL1: 100, BL2: 80, BL3: 50, BL4: 30 };
const zip = (keys: ReadonlyArray<string | number>, values: ReadonlyArray<number>): Record<string, number> =>
  Object.fromEntries(keys.map((k, i): [string, number] => [String(k), values[i] ?? 0]));

/** Commercial starting prices; 0 means included in the base. */
export const defaultCatalogPrices: CatalogPrices = {
  lensShade: reais(shadeExtras),
  lensThickness: reais({ "0.2": 250, "0.3": 120, "0.4": 0, "0.5": 40, "0.6": 60, "0.8": 100, "1": 150 }),
  lensMode: reais({ preserve: 0, soften: 80, repair: 180 }),
  lensContour: reais({ natural: 0, square: 50, round: 60, point: 90 }),
  lensWrap: reais({ "0": 0, "0.4": 90, "0.8": 160 }),
  implantType: reais({ conico: 3000, cilindrico: 2900, estreito: 3200, largo: 3350, curto: 3500, zigomatico: 9500, pterigoide: 6500, basal: 4800, subperiosteo: 11_000 }),
  implantMaterial: reais({ ti4: 0, ti5: 250, tizr: 700, zirconia: 1800 }),
  implantDiameter: reais(zip(implantDiameters, [150, 100, 0, 0, 60, 150, 300, 450])),
  implantLength: reais(zip(implantLengths, [400, 300, 100, 0, 0, 100, 250, 450, 1200])),
  complexity: { simples: 0, media: 50_000, complexa: 120_000 },
  connector: 60_000,
  crownMaterial: reais({ "Zircônia": 2200, "Dissilicato de lítio": 2400, "Porcelana feldspática": 2600, "Metalocerâmica": 1600, "Resina provisória": 550 }),
  crownShade: reais(shadeExtras),
  bridge: { abutment: 0, pontic: 0 },
  lensRemoval: 0,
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
    bridge: { ...d.bridge, ...s.bridge },
    lensRemoval: s.lensRemoval ?? d.lensRemoval,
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

/**
 * Crown over a natural tooth or an existing implant; no implant is charged.
 * @param c Catalog.
 * @param material Crown material.
 * @param shade Crown shade.
 * @returns Breakdown and unit total.
 */
export function crownPrice(c: CatalogPrices, material: string, shade: string): Priced {
  const lines: Array<PriceLine> = [{ label: `Coroa ${material}`, cents: at(c.crownMaterial, material) }, { label: `Cor da coroa ${shade}`, cents: at(c.crownShade, shade) }];
  return { lines, total: lines.reduce((s, x): number => s + x.cents, 0) };
}

/**
 * Bridge as one item, priced per element. A price of 0 means the clinic has not defined it.
 * @param c Catalog.
 * @param abutments Number of abutments.
 * @param pontics Number of pontics.
 * @returns Breakdown and total.
 */
export function bridgePrice(c: CatalogPrices, abutments: number, pontics: number): Priced {
  const lines: Array<PriceLine> = [
    { label: `${String(abutments)} pilar(es)`, cents: at(c.bridge, "abutment") * abutments },
    { label: `${String(pontics)} pôntico(s)`, cents: at(c.bridge, "pontic") * pontics },
  ];
  return { lines, total: lines.reduce((s, x): number => s + x.cents, 0) };
}

/**
 * Removal of one existing lens before a new one.
 * @param c Catalog.
 * @returns Breakdown and total.
 */
export function lensRemovalPrice(c: CatalogPrices): Priced {
  return { lines: [{ label: "Remoção da lente existente", cents: c.lensRemoval }], total: c.lensRemoval };
}

export type LensMatrixRow = LensChoice & Priced;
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
  return combos.map((l): LensMatrixRow => Object.assign(l, lensPrice(base, c, l)));
}

export type ImplantMatrixRow = ImplantChoice & Priced;
/**
 * Implant combinations across type, material, complexity and crown material for fixed size and shade.
 * @param c Catalog.
 * @param filter Fixed fields.
 * @returns Rows with final unit price.
 */
export function implantMatrix(c: CatalogPrices, filter: Filter<ImplantChoice>): Array<ImplantMatrixRow> {
  const combos = choose(filter.type, implantTypes.map((t): string => t.id)).flatMap((type): Array<ImplantChoice> => {
    const def = implantTypes.find((t): boolean => t.id === type);
    return choose(filter.material, implantMaterials.map((m): string => m.id)).filter((m): boolean => fitsMaterial(m, type)).flatMap((material): Array<ImplantChoice> =>
      choose(filter.complexity, complexities.map(([k]): Complexity => k)).flatMap((complexity): Array<ImplantChoice> =>
        choose(filter.crown, [false, true]).flatMap((crown): Array<ImplantChoice> =>
          (crown ? choose(filter.crownMaterial, crownMaterials) : ["—"]).map((crownMaterial): ImplantChoice => ({ type, material, complexity, crown, crownMaterial, diameterMm: filter.diameterMm ?? def?.diameter ?? 4.1, lengthMm: filter.lengthMm ?? def?.length ?? 10, connector: filter.connector ?? true, crownShade: filter.crownShade ?? "BL1" })))));
  });
  return combos.map((i): ImplantMatrixRow => Object.assign(i, implantPrice(c, i)));
}

/**
 * Differential text for the price lookup: "Incluído" when it adds nothing.
 * @param cents Differential in cents.
 * @returns Display text.
 */
export function extraLabel(cents: number): string {
  return cents === 0 ? "Incluído" : `+ ${(cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`;
}
