export type Arch = "superior" | "inferior" | "ambas";
export type MirrorCount = 2 | 4 | 6 | 8 | 10 | 14;

export const mirrorCounts: ReadonlyArray<MirrorCount> = [2, 4, 6, 8, 10, 14];

/** Default list price per tooth (BRL cents), editable by the doctor. */
export const defaultToothPrices = {
  "Resina composta": 120_000,
  "Porcelana feldspática": 420_000,
  "Dissilicato de lítio": 360_000,
  "Zircônia": 320_000,
} satisfies Record<string, number>;

/** Real volume discount by total number of teeth. */
export type VolumeTier = { minTeeth: number; discount: number };
export type PaymentMode = { label: string; entry: number; discount: number };

export const volumeTiers: ReadonlyArray<VolumeTier> = [
  { minTeeth: 2, discount: 0 },
  { minTeeth: 4, discount: 0.05 },
  { minTeeth: 6, discount: 0.08 },
  { minTeeth: 8, discount: 0.12 },
  { minTeeth: 10, discount: 0.15 },
  { minTeeth: 14, discount: 0.2 },
];

export const paymentModes: ReadonlyArray<PaymentMode> = [
  { label: "Entrada 30%", entry: 0.3, discount: 0.05 },
  { label: "Entrada 50%", entry: 0.5, discount: 0.1 },
  { label: "Entrada 70%", entry: 0.7, discount: 0.15 },
  { label: "À vista", entry: 1, discount: 0.2 },
];

export const installmentCount = 6;

const order = [1, 2, 3, 4, 5, 6, 7];

/**
 * FDI teeth chosen symmetrically from the midline.
 * @param arch Which arch or both.
 * @param count Teeth per arch.
 * @returns Sorted FDI ids.
 */
export function mirroredTeeth(arch: Arch, count: MirrorCount): Array<number> {
  const perSide = order.slice(0, count / 2);
  const quads = arch === "superior" ? [1, 2] : arch === "inferior" ? [4, 3] : [1, 2, 4, 3];
  return quads.flatMap((q) => perSide.map((p) => q * 10 + p)).toSorted((a, b) => a - b);
}

export function volumeDiscount(teeth: number, tiers: ReadonlyArray<VolumeTier> = volumeTiers): number {
  return tiers.toSorted((a, b) => a.minTeeth - b.minTeeth).findLast((t) => teeth >= t.minTeeth)?.discount ?? 0;
}

export type Quote = { teeth: number; list: number; discount: number; total: number; saving: number };

export function quote(teeth: number, unitPrice: number, tiers: ReadonlyArray<VolumeTier> = volumeTiers): Quote {
  const list = teeth * unitPrice;
  const discount = volumeDiscount(teeth, tiers);
  const total = Math.round(list * (1 - discount));
  return { teeth, list, discount, total, saving: list - total };
}

export type PaymentPlan = { label: string; discount: number; total: number; entry: number; installment: number; last: number; saving: number };

/**
 * Payment discount over the volume price; balance in 6x, the last absorbing rounding.
 * @param base Volume price in cents.
 * @param modes Payment modes to apply.
 * @returns One plan per payment mode.
 */
export function paymentPlans(base: number, modes: ReadonlyArray<PaymentMode> = paymentModes): Array<PaymentPlan> {
  return modes.map((m) => {
    const total = Math.round(base * (1 - m.discount));
    const entry = Math.round(total * m.entry);
    const balance = total - entry;
    const installment = balance === 0 ? 0 : Math.round(balance / installmentCount);
    const last = balance - installment * (installmentCount - 1);
    return { label: m.label, discount: m.discount, total, entry, installment, last: balance === 0 ? 0 : last, saving: base - total };
  });
}

export function brl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}
