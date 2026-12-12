import { crownSize, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

export type ImplantJaw = "upper" | "lower";

/**
 * @param tooth - FDI tooth number.
 * @returns The jaw that owns the implant; placing one never changes the opposite jaw.
 */
export function implantJaw(tooth: number): ImplantJaw {
  return Math.floor(tooth / 10) <= 2 ? "upper" : "lower";
}

/**
 * A crowned implant keeps the original crown visible. Without a crown, the original tooth is
 * treated as extracted. No coordinates or tooth geometry are changed by this state transition.
 * @param extracted - Teeth currently hidden from the arch.
 * @param tooth - FDI tooth receiving the implant.
 * @param crown - Whether the original crown remains visible.
 * @returns Updated extraction state without changing any tooth coordinates.
 */
export function extractionAfterImplant(extracted: ReadonlyArray<number>, tooth: number, crown: boolean): Array<number> {
  const without = extracted.filter((id) => id !== tooth);
  if (crown) { return without; }
  return without.includes(tooth) ? without : [...without, tooth].toSorted((a, b) => a - b);
}

/**
 * @param implants - Implants placed in either jaw.
 * @param jaw - Jaw being rendered.
 * @param manual - Whether the dentist explicitly selected Raízes.
 * @returns Transparency only for the affected jaw, unless Raízes was requested.
 */
export function implantXray(implants: Readonly<Record<number, PlacedImplant>>, jaw: ImplantJaw, manual: boolean): boolean {
  if (manual) { return true; }
  return Object.keys(implants).some((key) => implantJaw(Number(key)) === jaw);
}

/**
 * Closed crowns hide their internal connection; open crowns use a fixed translucent value.
 * @param open - Whether Coroa vazada is selected.
 * @returns One for closed crowns or 0.24 for open crowns.
 */
export function implantCrownOpacity(open: boolean): number {
  return open ? 0.24 : 1;
}

/**
 * Placing an implant never makes the gingiva transparent automatically; only Raízes does that.
 * @param manual - Whether the dentist explicitly selected Raízes.
 * @returns Whether gingival tissue is transparent.
 */
export function implantGingivaXray(manual: boolean): boolean {
  return manual;
}

export type ImplantConnection = {
  fixtureBottom: number;
  fixtureTop: number;
  abutmentBottom: number;
  abutmentTop: number;
  crownHeight: number;
};

/**
 * Millimetres relative to the cervical platform. The fixture goes into the bone (-Y); the short
 * connection enters the unchanged crown (+Y) and always ends below its incisal/occlusal surface.
 * @param tooth - FDI tooth number.
 * @param typeId - Chosen implant type.
 * @returns Fixture and connection limits relative to the cervical platform.
 */
export function implantConnection(tooth: number, typeId: string): ImplantConnection | null {
  const type = implantTypes.find((candidate) => candidate.id === typeId);
  if (type === undefined) { return null; }
  const crownHeight = crownSize(tooth).height;
  return {
    fixtureBottom: -type.length,
    fixtureTop: 0,
    abutmentBottom: 0,
    abutmentTop: Math.min(2.2, crownHeight * 0.24),
    crownHeight,
  };
}

/**
 * @param tooth - FDI tooth number.
 * @returns Tilt direction for angled fixtures: patient's right quadrants (1, 4) tilt to -1.
 */
export function implantSide(tooth: number): number {
  const quadrant = Math.floor(tooth / 10);
  return quadrant === 1 || quadrant === 4 ? -1 : 1;
}
