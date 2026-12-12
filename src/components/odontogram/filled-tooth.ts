import type { BufferGeometry } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { extractScanCrown } from "@/lib/scan-crown";
import type { ScanCrown } from "@/lib/scan-crown";
import type { ToothFrame } from "@/lib/tooth-reconstruction";
import { toLocal } from "@/lib/tooth-reconstruction";
import { finishScanSurface } from "@/lib/scan-surface-finish";
import { cutPlan } from "@/lib/tooth-contact";
import { moldWindow, robustExtent } from "@/lib/tooth-fill";
import type { MoldWindow } from "@/lib/tooth-fill";
import { cachedAtlasTooth } from "./AtlasCrownFill";
import { toothModelUrl } from "./anatomy-assets";
import type { JawScan } from "./real-tooth";

export type Prepared = { crown: ScanCrown; finish: ReturnType<typeof finishScanSurface> };
/** Per-scan cache: a tooth is extracted and finished once, so later clicks show it at once. */
const preparedCache = new WeakMap<JawScan, Map<number, Prepared | null>>();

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
export async function loadFilledCrown(scan: JawScan, tooth: number): Promise<BufferGeometry | null> {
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
