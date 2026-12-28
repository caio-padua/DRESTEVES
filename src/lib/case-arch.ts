// Enquadramento da arcada do exame no Mapa do caso: a câmera fica à distância em que a arcada ocupa o quadro.
export type Vec = readonly [number, number, number];
export type ArchView = "frente" | "cima" | "baixo";
export type Box = { min: Vec; max: Vec };
export type ArchPose = { position: Vec; target: Vec; up: Vec };
export type ViewAxes = { toCamera: Vec; up: Vec };

/** Opening between the arches in the front view, so the upper teeth do not cover the lower ones. */
export const FRONT_GAP_MM = 12;
export const archViews: ReadonlyArray<{ id: ArchView; label: string }> = [
  { id: "frente", label: "Frente" },
  { id: "cima", label: "Arcada de cima" },
  { id: "baixo", label: "Arcada de baixo" },
];

const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: Vec, fallback: Vec): Vec => {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length < 1e-9 ? fallback : [v[0] / length, v[1] / length, v[2] / length];
};

/**
 * Where the camera looks from in each view. The patient's right always lands on the left of the screen,
 * as in the tooth chart: upper arch seen from the bite with the incisors on top, lower arch with the incisors below.
 * @param view Named view.
 * @param front Direction from the arch centre to the incisors.
 * @returns Direction from the target to the camera and the screen's vertical.
 */
export function viewAxes(view: ArchView, front: Vec): ViewAxes {
  const f = unit([front[0], front[1], 0], [0, -1, 0]);
  if (view === "cima") { return { toCamera: [0, 0, -1], up: f }; }
  if (view === "baixo") { return { toCamera: [0, 0, 1], up: [-f[0], -f[1], 0] }; }
  return { toCamera: f, up: [0, 0, 1] };
}

/**
 * Camera placement that makes a box fill the picture without cutting it.
 * @param box What must be visible.
 * @param view Named view.
 * @param front Direction from the arch centre to the incisors.
 * @param fovDegrees Vertical field of view of the camera.
 * @param aspect Picture width divided by height.
 * @param margin Free border, as a share of the picture (0.06 leaves 6%).
 * @returns Camera position, the point it looks at and its vertical.
 */
export function framePose(box: Box, view: ArchView, front: Vec, fovDegrees: number, aspect: number, margin = 0.06): ArchPose {
  const { toCamera, up } = viewAxes(view, front);
  const right = unit(cross(up, toCamera), [1, 0, 0]);
  const target: Vec = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
  const tan = Math.tan((fovDegrees * Math.PI) / 360);
  const wide = tan * Math.max(aspect, 0.2);
  let distance = 0;
  for (const x of [box.min[0], box.max[0]]) {
    for (const y of [box.min[1], box.max[1]]) {
      for (const z of [box.min[2], box.max[2]]) {
        const d: Vec = [x - target[0], y - target[1], z - target[2]];
        // A corner nearer to the camera needs the camera further back by its own depth.
        const depth = dot(d, toCamera);
        distance = Math.max(distance, depth + Math.abs(dot(d, up)) / tan, depth + Math.abs(dot(d, right)) / wide);
      }
    }
  }
  const reach = distance / (1 - Math.min(0.5, Math.max(0, margin)));
  return { position: [target[0] + toCamera[0] * reach, target[1] + toCamera[1] * reach, target[2] + toCamera[2] * reach], target, up };
}

/**
 * Share of the picture height and width a box takes from a pose; 1 means it touches the border.
 * @param box What is shown.
 * @param pose Camera placement.
 * @param fovDegrees Vertical field of view.
 * @param aspect Picture width divided by height.
 * @returns Largest share over the two directions.
 */
export function frameFill(box: Box, pose: ArchPose, fovDegrees: number, aspect: number): number {
  const toCamera = unit([pose.position[0] - pose.target[0], pose.position[1] - pose.target[1], pose.position[2] - pose.target[2]], [0, 0, 1]);
  const right = unit(cross(pose.up, toCamera), [1, 0, 0]);
  const tan = Math.tan((fovDegrees * Math.PI) / 360);
  let fill = 0;
  for (const x of [box.min[0], box.max[0]]) {
    for (const y of [box.min[1], box.max[1]]) {
      for (const z of [box.min[2], box.max[2]]) {
        const d: Vec = [x - pose.position[0], y - pose.position[1], z - pose.position[2]];
        const depth = -dot(d, toCamera);
        fill = Math.max(fill, Math.abs(dot(d, pose.up)) / (depth * tan), Math.abs(dot(d, right)) / (depth * tan * aspect));
      }
    }
  }
  return fill;
}
