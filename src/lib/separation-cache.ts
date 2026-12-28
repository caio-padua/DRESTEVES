// Resultado da separação e dos votos guardado neste navegador, por arquivo do exame: a segunda abertura não recalcula.
import type { JawSeparation } from "./paint-separation";

const DB = "paxmed-separacao";
const STORE = "arcadas";
/** Bumped whenever the separation or the vote changes, so an old result is never shown as current. */
export const SEPARATION_VERSION = 6;

export type CachedJaw = { version: number; signature: string; data: JawSeparation };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.addEventListener("upgradeneeded", (): void => { request.result.createObjectStore(STORE); });
    request.addEventListener("success", (): void => { resolve(request.result); });
    request.addEventListener("error", (): void => { reject(request.error ?? new Error("indexedDB")); });
  });
}

function isCached(value: unknown): value is CachedJaw {
  return typeof value === "object" && value !== null && "version" in value && "signature" in value && "data" in value;
}

/**
 * Reads one arch's stored separation.
 * @param file Exam file ID of the scan.
 * @param signature What the result depended on besides the file: painted set and reference separation.
 * @returns The stored result, or null when there is none for this exact input.
 */
export async function readSeparation(file: string, signature: string): Promise<JawSeparation | null> {
  try {
    const db = await open();
    return await new Promise((resolve) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(file);
      request.addEventListener("success", (): void => {
        const value: unknown = request.result;
        resolve(isCached(value) && value.version === SEPARATION_VERSION && value.signature === signature ? value.data : null);
      });
      request.addEventListener("error", (): void => { resolve(null); });
    });
  } catch {
    return null;
  }
}

/**
 * Stores one arch's separation, replacing any earlier one for the same file.
 * @param file Exam file ID of the scan.
 * @param signature What the result depended on besides the file.
 * @param data The separation.
 * @returns Whether it was stored.
 */
export async function writeSeparation(file: string, signature: string, data: JawSeparation): Promise<boolean> {
  try {
    const db = await open();
    const entry: CachedJaw = { version: SEPARATION_VERSION, signature, data };
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(entry, file);
      tx.addEventListener("complete", (): void => { resolve(true); });
      tx.addEventListener("error", (): void => { resolve(false); });
      tx.addEventListener("abort", (): void => { resolve(false); });
    });
  } catch {
    return false;
  }
}
