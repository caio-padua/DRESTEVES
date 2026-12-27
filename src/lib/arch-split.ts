// Arcada separada: leitura de uma separação de referência (pax-separacao/1), partes por rótulo,
// afastamento dos dentes, vistas e a comparação medida entre duas separações do mesmo escaneamento.
import { z } from "zod";
import type { ClinicalExam } from "./exam-catalog";

export type Vec = readonly [number, number, number];
export type SplitView = "frente" | "mordida" | "lado" | "perto";
export type SplitPart = { label: number; positions: Float32Array; centre: Vec; areaMm2: number };
export type ToothAgreement = { tooth: number; engineMm2: number; referenceMm2: number; commonMm2: number; overlap: number };
export type Agreement = { teeth: Array<ToothAgreement>; bothMm2: number; engineOnlyMm2: number; referenceOnlyMm2: number; matched: number };
export type SplitFrame = { centre: Vec; front: Vec; focus: Vec; radius: number; upper: boolean };
export type SplitPose = { position: Vec; target: Vec };

export const SPREAD_MAX_MM = 12;
/** Share of the united area two separations must have in common for a tooth to count as the same. */
export const MATCH_OVERLAP = 0.75;
export const splitViews: ReadonlyArray<{ id: SplitView; label: string }> = [
  { id: "frente", label: "Frente" },
  { id: "mordida", label: "Mordida" },
  { id: "lado", label: "Lado" },
  { id: "perto", label: "De perto" },
];

const point = z.tuple([z.number(), z.number(), z.number()]);
const text = z.string().trim().min(1).max(200);
const splitSchema = z.object({
  formato: z.literal("pax-separacao/1"),
  titulo: text,
  origem: text,
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
  arcada: z.enum(["upper", "lower"]),
  sha256: z.string().regex(/^[0-9a-f]{64}$/u),
  faces: z.number().int().positive(),
  rotulos: z.string().min(4),
  linha: z.array(point).max(4000),
  avisos: z.array(text).max(24),
  limites: z.array(text).max(12),
});
export type SplitReference = Omit<z.infer<typeof splitSchema>, "rotulos"> & { labels: Uint8Array };

/** Tells whether a number is a permanent tooth in FDI notation.
 * @param value Candidate number.
 * @returns True for 11 to 18, 21 to 28, 31 to 38 and 41 to 48.
 */
export function isFdi(value: number): boolean {
  return Number.isInteger(value) && value >= 11 && value <= 48 && value % 10 >= 1 && value % 10 <= 8;
}

/** Reads a stored reference separation: one label per original scan triangle, zero for gum.
 * @param json File contents.
 * @returns The validated reference with its labels decoded.
 */
export function readSplit(json: string): SplitReference {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("O arquivo da separação não pôde ser lido.");
  }
  const parsed = splitSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("O arquivo da separação não segue o formato pax-separacao/1.");
  }
  const { rotulos, ...rest } = parsed.data;
  let labels: Uint8Array;
  try {
    labels = Uint8Array.from(atob(rotulos), (c): number => c.codePointAt(0) ?? 0);
  } catch {
    throw new Error("Os rótulos da separação estão corrompidos.");
  }
  if (labels.length !== rest.faces || labels.some((label): boolean => label !== 0 && !isFdi(label))) {
    throw new Error("Os rótulos da separação não correspondem ao escaneamento.");
  }
  return { ...rest, labels };
}

/** Selects the received reference separations of a workspace by their file name.
 * @param exams Workspace records.
 * @returns Reference files, newest first.
 */
export function splitExams(exams: ReadonlyArray<ClinicalExam>): Array<ClinicalExam> {
  return exams
    .filter((e) => e.status === "received" && e.storage_path !== null && /^separacao-[\w.-]+\.json$/iu.test(e.file_name ?? ""))
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Turns the engine's parts into one label per original triangle; gum and unassigned surface become zero.
 * @param parts Engine parts with their original triangle indices.
 * @param faces Number of triangles in the scan.
 * @returns One label per triangle.
 */
export function engineLabels(parts: ReadonlyArray<{ label: number; faces: ArrayLike<number> }>, faces: number): Uint8Array {
  const labels = new Uint8Array(faces);
  for (const part of parts) {
    if (!isFdi(part.label)) {
      continue;
    }
    for (let i = 0; i < part.faces.length; i += 1) {
      const face = part.faces[i] ?? -1;
      if (face < 0 || face >= faces) {
        throw new RangeError("Triângulo fora do escaneamento.");
      }
      labels[face] = part.label;
    }
  }
  return labels;
}

function faceArea(p: ArrayLike<number>, o: number): number {
  const ux = (p[o + 3] ?? 0) - (p[o] ?? 0);
  const uy = (p[o + 4] ?? 0) - (p[o + 1] ?? 0);
  const uz = (p[o + 5] ?? 0) - (p[o + 2] ?? 0);
  const vx = (p[o + 6] ?? 0) - (p[o] ?? 0);
  const vy = (p[o + 7] ?? 0) - (p[o + 1] ?? 0);
  const vz = (p[o + 8] ?? 0) - (p[o + 2] ?? 0);
  return 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

function checkSizes(positions: Float32Array, labels: Uint8Array): void {
  if (positions.length !== labels.length * 9) {
    throw new RangeError("Rótulos e triângulos incompatíveis.");
  }
}

/** Splits the original triangles by label without moving, welding or dropping any of them.
 * @param positions Nine numbers per original triangle.
 * @param labels One label per triangle.
 * @returns One part per label with its area and area-weighted centre, gum first.
 */
export function splitParts(positions: Float32Array, labels: Uint8Array): Array<SplitPart> {
  checkSizes(positions, labels);
  const counts = new Map<number, number>();
  for (const label of labels) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const work = new Map<number, { positions: Float32Array; next: number; sum: [number, number, number]; area: number }>();
  for (const [label, count] of counts) {
    work.set(label, { positions: new Float32Array(count * 9), next: 0, sum: [0, 0, 0], area: 0 });
  }
  for (let face = 0; face < labels.length; face += 1) {
    const part = work.get(labels[face] ?? 0);
    if (part === undefined) {
      continue;
    }
    const o = face * 9;
    part.positions.set(positions.subarray(o, o + 9), part.next);
    part.next += 9;
    const area = faceArea(positions, o);
    part.area += area;
    for (let axis = 0; axis < 3; axis += 1) {
      part.sum[axis] = (part.sum[axis] ?? 0) + (area * ((positions[o + axis] ?? 0) + (positions[o + 3 + axis] ?? 0) + (positions[o + 6 + axis] ?? 0))) / 3;
    }
  }
  return Array.from(work, ([label, part]): SplitPart => {
    const k = part.area > 0 ? 1 / part.area : 0;
    return { label, positions: part.positions, centre: [part.sum[0] * k, part.sum[1] * k, part.sum[2] * k], areaMm2: part.area };
  }).toSorted((a, b) => a.label - b.label);
}

/** Measures where two separations of the same scan agree, by surface area and tooth number.
 * @param positions Nine numbers per original triangle.
 * @param engine Labels from the system's engine.
 * @param reference Labels from the reference.
 * @returns Per-tooth areas and overlap (common area over united area) and the totals.
 */
export function agreement(positions: Float32Array, engine: Uint8Array, reference: Uint8Array): Agreement {
  checkSizes(positions, engine);
  checkSizes(positions, reference);
  const rows = new Map<number, ToothAgreement>();
  const row = (tooth: number): ToothAgreement => {
    const found = rows.get(tooth);
    if (found !== undefined) {
      return found;
    }
    const created: ToothAgreement = { tooth, engineMm2: 0, referenceMm2: 0, commonMm2: 0, overlap: 0 };
    rows.set(tooth, created);
    return created;
  };
  const out: Agreement = { teeth: [], bothMm2: 0, engineOnlyMm2: 0, referenceOnlyMm2: 0, matched: 0 };
  for (let face = 0; face < engine.length; face += 1) {
    const a = engine[face] ?? 0;
    const b = reference[face] ?? 0;
    if (a === 0 && b === 0) {
      continue;
    }
    const area = faceArea(positions, face * 9);
    if (a !== 0) {
      row(a).engineMm2 += area;
    }
    if (b !== 0) {
      row(b).referenceMm2 += area;
    }
    if (a !== 0 && a === b) {
      row(a).commonMm2 += area;
    }
    if (a !== 0 && b !== 0) {
      out.bothMm2 += area;
    } else if (a === 0) {
      out.referenceOnlyMm2 += area;
    } else {
      out.engineOnlyMm2 += area;
    }
  }
  out.teeth = [...rows.values()].toSorted((x, y) => x.tooth - y.tooth);
  for (const tooth of out.teeth) {
    const union = tooth.engineMm2 + tooth.referenceMm2 - tooth.commonMm2;
    tooth.overlap = union > 0 ? tooth.commonMm2 / union : 0;
    if (tooth.overlap >= MATCH_OVERLAP) {
      out.matched += 1;
    }
  }
  return out;
}

const norm = (v: Vec, fallback: Vec): Vec => {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length < 1e-9 ? fallback : [v[0] / length, v[1] / length, v[2] / length];
};
const along = (a: Vec, b: Vec, k: number): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Displacement of one tooth when the teeth are pulled away from the gum for inspection.
 * @param centre Tooth centre.
 * @param archCentre Centre of the arch.
 * @param mm Requested separation, clamped between zero and the maximum.
 * @param upper Whether the arch is the upper one, whose teeth point down in the scan.
 * @returns Offset in millimetres: outward in the arch plane and away from the gum.
 */
export function spreadOffset(centre: Vec, archCentre: Vec, mm: number, upper: boolean): Vec {
  const amount = Math.min(SPREAD_MAX_MM, Math.max(0, mm));
  const out = norm([centre[0] - archCentre[0], centre[1] - archCentre[1], 0], [0, 0, 0]);
  return [out[0] * amount * 0.6, out[1] * amount * 0.6, upper ? -amount : amount];
}

/** Colour of a tooth in the per-tooth colouring; neighbours never share a colour.
 * @param tooth FDI number.
 * @returns Hex colour.
 */
export function toothColor(tooth: number): string {
  const palette = ["#e8615a", "#4f9de8", "#f0bd3c", "#62c46a", "#b06be0", "#3fc7c7", "#f08a2a", "#a3a83c"];
  const index = ((tooth % 10) - 1 + (Math.floor(tooth / 10) % 2 === 0 ? 4 : 0)) % palette.length;
  return palette[index] ?? "#f3efe4";
}

/** Camera placement for a named view of one arch, with the vertical kept on the scan's z axis.
 * @param view Named view.
 * @param frame Arch centre, front direction, incisor centre, half size and which arch it is.
 * @param aspect Viewport width divided by height.
 * @returns Camera position and the point it looks at.
 */
export function splitPose(view: SplitView, frame: SplitFrame, aspect: number): SplitPose {
  const occlusal: Vec = frame.upper ? [0, 0, -1] : [0, 0, 1];
  const front = norm([frame.front[0], frame.front[1], 0], [0, -1, 0]);
  const side: Vec = [front[1], -front[0], 0];
  const reach = (frame.radius / Math.tan((12 * Math.PI) / 180)) * Math.max(1, 1.15 / Math.max(aspect, 0.2));
  if (view === "mordida") {
    return { position: along(frame.centre, norm(along(occlusal, front, 0.04), occlusal), reach), target: frame.centre };
  }
  if (view === "lado") {
    return { position: along(frame.centre, norm(along(side, occlusal, 0.18), side), reach), target: frame.centre };
  }
  if (view === "perto") {
    return { position: along(frame.focus, norm(along(front, occlusal, 0.12), front), reach * 0.42), target: frame.focus };
  }
  return { position: along(frame.centre, norm(along(front, occlusal, 0.38), front), reach), target: frame.centre };
}
