import type { BufferGeometry, Matrix4, Object3D } from "three";

/** True only when the mesh and every parent group are visible in the current clinical view.
 * @param object Mesh or group to inspect.
 * @returns Whether the complete object hierarchy is visible.
 */
export function hierarchyVisible(object: Object3D | null): boolean {
  let current = object;
  while (current !== null) {
    if (!current.visible) { return false; }
    current = current.parent;
  }
  return true;
}

/** Captures the exact per-tooth segmentation visible in the current arch camera. */
export type ScanMaskCapture = () => string | null;
export type ScanMaskSource = {
  geometry: BufferGeometry;
  matrixWorld: Matrix4;
  updateWorldMatrix: (updateParents: boolean, updateChildren: boolean) => void;
  isVisible: () => boolean;
  faceTooth: Uint8Array;
};
export type ScanMaskCaptureRef = { current: ScanMaskCapture | null; sources: Map<string, ScanMaskSource> };
