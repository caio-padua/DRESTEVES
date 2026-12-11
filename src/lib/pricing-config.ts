import { useSyncExternalStore } from "react";
import { defaultToothPrices, paymentModes, volumeTiers } from "@/lib/veneer-pricing";
import type { PaymentMode, VolumeTier } from "@/lib/veneer-pricing";

export type PricingConfig = {
  prices: Record<string, number>;
  tiers: Array<VolumeTier>;
  modes: Array<PaymentMode>;
};

const KEY = "dr-esteves-pricing-config";
export const defaultPricingConfig: PricingConfig = { prices: { ...defaultToothPrices }, tiers: [...volumeTiers], modes: [...paymentModes] };

let cache: PricingConfig = defaultPricingConfig;
let loaded = false;
const listeners = new Set<() => void>();

function isConfig(v: unknown): v is PricingConfig {
  return v !== null && typeof v === "object" && "prices" in v && "tiers" in v && "modes" in v && Array.isArray(v.tiers) && Array.isArray(v.modes);
}

function read(): PricingConfig {
  if (!loaded) {
    loaded = true;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed: unknown = raw === null ? null : JSON.parse(raw);
      if (isConfig(parsed)) { cache = parsed; }
    } catch { cache = defaultPricingConfig; }
  }
  return cache;
}

export function savePricingConfig(next: PricingConfig): void {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  for (const l of listeners) { l(); }
}

export function resetPricingConfig(): void {
  savePricingConfig(defaultPricingConfig);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function usePricingConfig(): PricingConfig {
  return useSyncExternalStore(subscribe, read, () => defaultPricingConfig);
}
