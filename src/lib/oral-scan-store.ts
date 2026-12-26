import { useSyncExternalStore } from "react";
import { packetSchema } from "./oral-scan-capture";
import type { CapturePacket } from "./oral-scan-capture";

const KEY = "pax-oralscan-capture";
const CHANGE = "pax-oralscan-change";
let cachedText: string | null = null;
let cachedPacket: CapturePacket | null = null;

function snapshot(): CapturePacket | null {
  const text = window.sessionStorage.getItem(KEY);
  if (text === cachedText) { return cachedPacket; }
  cachedText = text;
  cachedPacket = null;
  if (text !== null) {
    try {
      const parsed = packetSchema.safeParse(JSON.parse(text));
      cachedPacket = parsed.success ? parsed.data : null;
    } catch { cachedPacket = null; }
  }
  return cachedPacket;
}

function subscribe(notify: () => void): () => void {
  window.addEventListener(CHANGE, notify);
  return (): void => { window.removeEventListener(CHANGE, notify); };
}

/** Keeps the capture in this browser tab only, or clears it.
 * @param packet Validated capture, or null to clear.
 */
export function storeCapture(packet: CapturePacket | null): void {
  if (packet === null) { window.sessionStorage.removeItem(KEY); } else { window.sessionStorage.setItem(KEY, JSON.stringify(packet)); }
  window.dispatchEvent(new Event(CHANGE));
}

/** Capture held in this tab, shared by the bridge screen and the 3D arch.
 * @returns The capture, or null when none was loaded.
 */
export function useCapture(): CapturePacket | null {
  return useSyncExternalStore(subscribe, snapshot, (): null => null);
}
