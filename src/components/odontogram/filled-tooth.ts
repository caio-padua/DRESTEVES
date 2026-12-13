import type { BufferGeometry } from "three";
import { useEffect, useMemo, useState } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { extractScanCrown } from "@/lib/scan-crown";
import type { ScanCrown } from "@/lib/scan-crown";
import type { SolidMesh, ToothFrame } from "@/lib/tooth-reconstruction";
import { toLocal } from "@/lib/tooth-reconstruction";
import { finishScanSurface } from "@/lib/scan-surface-finish";
import { cutPlan } from "@/lib/tooth-contact";
import { moldWindow, robustExtent } from "@/lib/tooth-fill";
import type { MoldWindow } from "@/lib/tooth-fill";
import { cachedAtlasTooth } from "./AtlasCrownFill";
import { toothModelUrl } from "./anatomy-assets";
import type { JawScan } from "./real-tooth";
import { crownEmergenceOutline, implantSeatFromCervical } from "@/lib/implant-placement";
import type { AnatomicalImplantSeat, Point3 } from "@/lib/implant-placement";
import { adjustedImplantSeat, estimateCrownAxis } from "@/lib/implant-fit";
import { implantAxisExit } from "@/lib/implant-exit";
import type { ImplantAdjustment } from "@/lib/implants";
import { createVeneerMesh, meshGeometry } from "@/lib/scan-restorations";

export type Prepared = { crown: ScanCrown; finish: ReturnType<typeof finishScanSurface> };
/** Per-scan cache: a tooth is extracted and finished once, so later clicks show it at once. */
const preparedCache = new WeakMap<JawScan, Map<number, Prepared | null>>();
const filledCache = new WeakMap<JawScan, Map<number, Promise<BufferGeometry | null>>>();

/**
 * Shared normalized scan seat; arch placement restores the crown's baseZ separately.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param filledCrown - Same filled crown used by the panel, never a different scan shell.
 * @param adjustment - Optional translation and inclination in tooth coordinates.
 * @returns Cervical implant seat in the same frame as the filled crown, or null.
 */
export function scanImplantSeat(scan: JawScan, tooth: number, filledCrown: BufferGeometry, adjustment?: ImplantAdjustment): AnatomicalImplantSeat | null {
  const body = scan.bodies.get(tooth);
  if (body === undefined) { return null; }
  const prepared = preparedTooth(scan, tooth, body.solid.frame);
  if (prepared === null) { return null; }
  const outline = crownEmergenceOutline(filledCrown.getAttribute("position").array, prepared.crown.height);
  const estimate = estimateCrownAxis(filledCrown.getAttribute("position").array, prepared.crown.height);
  const seat = implantSeatFromCervical(estimate?.center ?? outline.center, estimate?.axis ?? [0, 0, 1], body.solid.cervicalRadius);
  return seat === null ? null : adjustedImplantSeat({ ...seat, emergenceRadiiMm: outline.radii }, adjustment);
}

export function preparedTooth(scan: JawScan, tooth: number, frame: ToothFrame): Prepared | null {
  let teeth = preparedCache.get(scan);
  if (teeth === undefined) { teeth = new Map(); preparedCache.set(scan, teeth); }
  const cached = teeth.get(tooth);
  if (cached !== undefined) { return cached; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, frame);
  const result = crown === null ? null : { crown, finish: finishScanSurface(crown.geometry) };
  teeth.set(tooth, result);
  return result;
}

/**
 * Scan points allowed to shape the crown: tight towards a touching neighbour, free on a terminal side.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param frame - Tooth frame.
 * @param crownGeometry - Scan crown in the tooth frame.
 * @returns Mesiodistal window in the tooth frame.
 */
export function windowFor(scan: JawScan, tooth: number, frame: ToothFrame, crownGeometry: ReturnType<typeof finishScanSurface>["geometry"]): MoldWindow {
  const plan = cutPlan(tooth, new Set(scan.bodies.keys()));
  const positions = crownGeometry.getAttribute("position").array;
  const rough = robustExtent(positions, 0);
  const centre = (rough[0] + rough[1]) / 2;
  const side = (neighbour: number | null): number | null => {
    const site = scan.seg.sites.find((entry) => entry.tooth === neighbour);
    if (site === undefined) { return null; }
    return (toLocal(site.position, frame)[0] ?? 0) - centre;
  };
  const mesialOffset = side(plan.mesial.tooth);
  const distalOffset = side(plan.distal.tooth);
  let mesialSign: 1 | -1 = 1;
  if (mesialOffset !== null) { mesialSign = mesialOffset >= 0 ? 1 : -1; }
  else if (distalOffset !== null) { mesialSign = distalOffset >= 0 ? -1 : 1; }
  const mesialTouching = plan.mesial.contact === "touching";
  const distalTouching = plan.distal.contact === "touching";
  // Do lado com vizinho, os últimos pontos costumam ser a casca do dente ao lado: corte mais justo.
  const plusTouching = mesialSign === 1 ? mesialTouching : distalTouching;
  const minusTouching = mesialSign === 1 ? distalTouching : mesialTouching;
  const extent: [number, number] = [
    robustExtent(positions, 0, minusTouching ? 0.07 : 0.02, 0.5)[0],
    robustExtent(positions, 0, 0.5, plusTouching ? 0.93 : 0.98)[1],
  ];
  return moldWindow(extent, mesialSign, mesialTouching, distalTouching);
}

/**
 * The same filled crown the isolated-tooth panel shows, built outside the 3D view
 * (for the prosthetist's veneer STL).
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @returns Filled crown in the tooth frame, or null when the tooth or its model is missing.
 */
async function buildFilledCrown(scan: JawScan, tooth: number): Promise<BufferGeometry | null> {
  const body = scan.bodies.get(tooth);
  const url = toothModelUrl(tooth);
  if (body === undefined || url === null) { return null; }
  const prepared = preparedTooth(scan, tooth, body.solid.frame);
  if (prepared === null) { return null; }
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const built = cachedAtlasTooth(gltf.scene, tooth, prepared.finish.geometry, prepared.crown.height, windowFor(scan, tooth, body.solid.frame, prepared.finish.geometry));
  return built?.crown ?? null;
}

/**
 * One pending/completed filled crown per scan and FDI for preview and export.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI number.
 * @returns Cached normalized filled crown, or null when unavailable.
 */
export function loadFilledCrown(scan: JawScan, tooth: number): Promise<BufferGeometry | null> {
  let teeth = filledCache.get(scan);
  if (teeth === undefined) { teeth = new Map(); filledCache.set(scan, teeth); }
  const existing = teeth.get(tooth);
  if (existing !== undefined) { return existing; }
  const pending = buildFilledCrown(scan, tooth).catch(() => { teeth.delete(tooth); throw new Error("Não foi possível carregar o dente preenchido."); });
  teeth.set(tooth, pending);
  return pending;
}

/**
 * Waits for the same filled cervical surface in both implant views instead of fitting a scan fragment.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @param adjustment - Optional translation and inclination in tooth coordinates.
 * @returns Shared normalized implant seat, or null while its tooth is unavailable.
 */
export function useScanImplantSeat(scan: JawScan, tooth: number, adjustment?: ImplantAdjustment): AnatomicalImplantSeat | null {
  const [result, setResult] = useState<{ scan: JawScan; tooth: number; crown: BufferGeometry } | null>(null);
  useEffect(() => {
    let active = true;
    void loadFilledCrown(scan, tooth).then((crown) => {
      if (active && crown !== null) { setResult({ scan, tooth, crown }); }
      return null;
    }).catch(() => { if (active) { setResult(null); } });
    return () => { active = false; };
  }, [scan, tooth]);
  const base = useMemo(() => result === null || result.scan !== scan || result.tooth !== tooth ? null : scanImplantSeat(scan, tooth, result.crown), [result, scan, tooth]);
  return useMemo(() => base === null ? null : adjustedImplantSeat(base, adjustment), [base, adjustment]);
}

/**
 * Computes the current axis exit on the same filled crown used to seat the implant.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param seat - Current adjusted implant seat.
 * @returns Exit point in normalized tooth millimetres, or null.
 */
export function useScanImplantExit(scan: JawScan, tooth: number, seat: AnatomicalImplantSeat | null): Point3 | null {
  const [result, setResult] = useState<{ scan: JawScan; tooth: number; crown: BufferGeometry } | null>(null);
  useEffect(() => {
    let active = true;
    void loadFilledCrown(scan, tooth).then((crown) => {
      if (active && crown !== null) { setResult({ scan, tooth, crown }); }
      return null;
    }).catch(() => { if (active) { setResult(null); } });
    return () => { active = false; };
  }, [scan, tooth]);
  return useMemo(() => result === null || result.scan !== scan || result.tooth !== tooth || seat === null ? null : implantAxisExit(result.crown, seat), [result, scan, tooth, seat]);
}

/**
 * All three veneer paths use the filled crown; a failure never silently substitutes a scan shell.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @param thickness - Thickness in millimetres.
 * @returns Shared veneer mesh in normalized tooth coordinates, or null.
 */
export async function loadScanVeneer(scan: JawScan, tooth: number, thickness: number): Promise<SolidMesh | null> {
  const crown = await loadFilledCrown(scan, tooth);
  return crown === null ? null : createVeneerMesh(scan, tooth, thickness, crown);
}

/**
 * Loads the identical veneer for either 3D panel, with no stale tooth after selection changes.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @param thickness - Optional thickness; undefined hides the veneer.
 * @returns View-owned geometry of the shared normalized mesh, or null.
 */
export function useScanVeneer(scan: JawScan, tooth: number, thickness: number | undefined): BufferGeometry | null {
  const [result, setResult] = useState<{ scan: JawScan; tooth: number; thickness: number; mesh: SolidMesh } | null>(null);
  useEffect(() => {
    let active = true;
    if (thickness !== undefined) {
      void loadScanVeneer(scan, tooth, thickness).then((mesh) => {
        if (active && mesh !== null) { setResult({ scan, tooth, thickness, mesh }); }
        return null;
      }).catch(() => { if (active) { setResult(null); } });
    }
    return () => { active = false; };
  }, [scan, tooth, thickness]);
  const geometry = useMemo(() => result === null || result.scan !== scan || result.tooth !== tooth || result.thickness !== thickness ? null : meshGeometry(result.mesh), [result, scan, tooth, thickness]);
  useEffect(() => () => { geometry?.dispose(); }, [geometry]);
  return geometry;
}
