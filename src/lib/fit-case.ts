import { z } from "zod";
import type { ClinicalExam } from "./exam-catalog";

export type Vec = readonly [number, number, number];
export type FitView = "lado" | "lingua" | "cima" | "arcada" | "corte";
export type ViewFrame = { center: Vec; front: Vec; focus: Vec; up: Vec; radius: number; cut: Vec };
export type Pose = { position: Vec; target: Vec };
export type CutPlane = { normal: Vec; point: Vec };

export const LIFT_MAX_MM = 13;
export const OPEN_MM = 26;
const FACIAL_ENTRY = 0.6;
export const originLabels: Readonly<Record<"medido" | "estimado" | "exemplo", string>> = { medido: "Medido", estimado: "Estimado", exemplo: "Valor de exemplo" };
export const fitViews: ReadonlyArray<{ id: Exclude<FitView, "corte">; label: string }> = [
  { id: "lado", label: "Bochecha" },
  { id: "lingua", label: "Língua" },
  { id: "cima", label: "Mordida" },
  { id: "arcada", label: "Arcada" },
];

const point = z.tuple([z.number(), z.number(), z.number()]);
const jaw = z.enum(["upper", "lower"]);
const text = z.string().trim().min(1).max(160);
const caseSchema = z
  .object({
    formato: z.literal("pax-prova/1"),
    titulo: text,
    subtitulo: text,
    origem: text,
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
    substitui: jaw.nullable(),
    arcada: z.object({ gengiva: text, dentes: text, preparos: z.array(text).max(8) }).nullable(),
    pecas: z.array(z.object({ no: text, rotulo: text, arcada: jaw, eixo: point, dentes: z.array(z.number().int().min(11).max(48)).min(1) })).min(1).max(32),
    linhas: z.array(z.object({ dente: z.number().int().min(11).max(48), pontos: z.array(point).min(3).max(600) })).max(32),
    medidas: z.array(z.object({ rotulo: text, valor: text, origem: z.enum(["medido", "estimado", "exemplo"]) })).max(12),
    limites: z.array(text).max(12),
  })
  .refine((c) => (c.substitui === null) === (c.arcada === null), "A arcada derivada precisa dizer qual arcada substitui.");
export type FitCase = z.infer<typeof caseSchema>;

/** Reads the case description stored in the first scene of a binary glTF, without touching its meshes.
 * @param buffer Binary glTF bytes.
 * @returns The validated case.
 */
export function readCase(buffer: ArrayBuffer): FitCase {
  const view = new DataView(buffer);
  if (buffer.byteLength < 20 || view.getUint32(0, true) !== 0x46_54_6c_67 || view.getUint32(16, true) !== 0x4e_4f_53_4a) {
    throw new Error("O arquivo do caso não é um modelo 3D válido.");
  }
  const length = view.getUint32(12, true);
  if (20 + length > buffer.byteLength) {
    throw new Error("O arquivo do caso está incompleto.");
  }
  const json: unknown = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const scenes = z.object({ scenes: z.array(z.object({ extras: z.unknown() })).min(1) }).safeParse(json);
  if (!scenes.success) {
    throw new Error("O arquivo do caso não traz a descrição das peças.");
  }
  const parsed = caseSchema.safeParse(scenes.data.scenes[0]?.extras);
  if (!parsed.success) {
    throw new Error("O arquivo do caso não segue o formato pax-prova/1.");
  }
  return parsed.data;
}

/** Selects the received fit cases of a workspace by their file name; scans and reports are left out.
 * @param exams Workspace records.
 * @returns Case files, newest first.
 */
export function caseExams(exams: ReadonlyArray<ClinicalExam>): Array<ClinicalExam> {
  return exams
    .filter((e) => e.status === "received" && e.storage_path !== null && /^prova-[\w.-]+\.glb$/iu.test(e.file_name ?? ""))
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Words the distance of a piece from its seat.
 * @param mm Distance along the entry direction.
 * @returns Short label in Brazilian notation.
 */
export function liftLabel(mm: number): string {
  return mm < 0.01 ? "assentada" : `${mm.toFixed(1).replace(".", ",")} mm`;
}

/** Vertical travel of a jaw for a mouth opening between 0 (open) and 1 (closed, scan position).
 * @param upper Whether the jaw is the upper one.
 * @param closed Closure between 0 and 1.
 * @returns Offset in millimetres along the scan's vertical.
 */
export function jawLift(upper: boolean, closed: number): number {
  return upper ? (1 - Math.min(1, Math.max(0, closed))) * OPEN_MM : 0;
}

const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a: Vec, b: Vec, k: number): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Normalises a direction, falling back when it has no length.
 * @param v Direction.
 * @param fallback Direction used for a zero vector.
 * @returns Unit direction.
 */
export function unit(v: Vec, fallback: Vec = [0, 0, 1]): Vec {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length < 1e-9 ? fallback : [v[0] / length, v[1] / length, v[2] / length];
}

/** Plane that opens a piece along its entry direction: with its longest side when it enters from the bite (bridge, crown), with the vertical when it enters from the face (veneer).
 * @param positions Piece vertices, three numbers each.
 * @param axis Entry direction.
 * @param outward Direction from the arch centre to the piece.
 * @returns Plane normal (pointing to the kept half) and a point on it.
 */
export function cutPlane(positions: ArrayLike<number>, axis: Vec, outward: Vec): CutPlane {
  const a = unit(axis);
  const count = Math.floor(positions.length / 3);
  const c: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < count; i += 1) {
    c[0] += positions[i * 3] ?? 0;
    c[1] += positions[i * 3 + 1] ?? 0;
    c[2] += positions[i * 3 + 2] ?? 0;
  }
  const centre: Vec = count === 0 ? [0, 0, 0] : [c[0] / count, c[1] / count, c[2] / count];
  const m = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < count; i += 1) {
    const d: Vec = [(positions[i * 3] ?? 0) - centre[0], (positions[i * 3 + 1] ?? 0) - centre[1], (positions[i * 3 + 2] ?? 0) - centre[2]];
    const p = add(d, a, -dot(d, a));
    m[0] = (m[0] ?? 0) + p[0] * p[0];
    m[1] = (m[1] ?? 0) + p[0] * p[1];
    m[2] = (m[2] ?? 0) + p[0] * p[2];
    m[3] = (m[3] ?? 0) + p[1] * p[1];
    m[4] = (m[4] ?? 0) + p[1] * p[2];
    m[5] = (m[5] ?? 0) + p[2] * p[2];
  }
  let major: Vec = [0, 0, 1];
  if (Math.abs(a[2]) >= FACIAL_ENTRY) {
    const seed = cross(a, [1, 0, 0]);
    major = unit(add(seed, cross(a, seed), 0.37), seed);
    for (let step = 0; step < 40; step += 1) {
      const next: Vec = [
        (m[0] ?? 0) * major[0] + (m[1] ?? 0) * major[1] + (m[2] ?? 0) * major[2],
        (m[1] ?? 0) * major[0] + (m[3] ?? 0) * major[1] + (m[4] ?? 0) * major[2],
        (m[2] ?? 0) * major[0] + (m[4] ?? 0) * major[1] + (m[5] ?? 0) * major[2],
      ];
      major = unit(next, major);
    }
  }
  const normal = unit(cross(a, major), outward);
  return { normal: dot(normal, outward) > 0 ? [-normal[0], -normal[1], -normal[2]] : normal, point: centre };
}

const reach: Readonly<Record<FitView, number>> = { lado: 62, lingua: 60, cima: 66, arcada: 168, corte: 52 };

/** Camera placement for a named view, relative to the piece in focus so it works on any arch.
 * @param view Named view.
 * @param frame Arch centre, front, piece centre, occlusal direction, piece radius and cut normal.
 * @param aspect Viewport width divided by height.
 * @returns Camera position and the point it looks at.
 */
export function viewPose(view: FitView, frame: ViewFrame, aspect: number): Pose {
  const flat: Vec = [frame.focus[0] - frame.center[0], frame.focus[1] - frame.center[1], 0];
  const out = unit(flat, frame.front);
  const narrow = Math.max(1, 1.25 / Math.max(aspect, 0.2));
  const near = Math.max(0.55, Math.min(1, frame.radius / 14));
  if (view === "arcada") {
    const direction = unit(add(add(frame.front, [0, 0, 1], 0.62), out, 0.3));
    return { position: add(frame.center, direction, reach.arcada * narrow), target: frame.center };
  }
  const direction =
    view === "lado" ? unit(add(out, frame.up, 0.42))
    : view === "lingua" ? unit(add([-out[0] * 0.95, -out[1] * 0.95, 0], frame.up, 0.62))
    : view === "cima" ? unit(add(frame.up, out, 0.12))
    : unit(add([-frame.cut[0], -frame.cut[1], -frame.cut[2]], frame.up, 0.12));
  return { position: add(frame.focus, direction, reach[view] * near * narrow), target: frame.focus };
}
