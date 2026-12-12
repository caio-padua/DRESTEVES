import type { BufferGeometry, Matrix4 } from "three";

/** Captures the exact per-tooth segmentation visible in the current arch camera. */
export type ScanMaskCapture = () => string | null;
export type ScanMaskSource = {
  geometry: BufferGeometry;
  matrixWorld: Matrix4;
  updateWorldMatrix: (updateParents: boolean, updateChildren: boolean) => void;
  faceTooth: Uint8Array;
};
export type ScanMaskCaptureRef = { current: ScanMaskCapture | null; sources: Map<string, ScanMaskSource> };
