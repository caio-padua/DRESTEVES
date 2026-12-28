import { useEffect, useState } from "react";
import { Color } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { readSplit } from "@/lib/arch-split";
import type { ToothVote } from "@/lib/cervical-vote";
import { validBinaryStl } from "@/lib/exam-catalog";
import type { JawSeparation, SeparationJob, SeparationMessage } from "@/lib/paint-separation";
import type { PaintSet } from "@/lib/painted-tissue";
import { GINGIVA } from "@/lib/scan-marking";
import type { SimJaw } from "@/lib/scan-simulation";
import { readSeparation, writeSeparation } from "@/lib/separation-cache";
import { NO_VOTE, UNCERTAIN } from "./painted-mouth";
import type { PaintState } from "./painted-mouth";

export type ExamFiles = { upper: string | undefined; lower: string | undefined; references: ReadonlyArray<string> };
export type MouthJaw = JawSeparation & { cached: boolean };
export type ExamMouth =
  | { status: "loading"; step: string }
  | { status: "error"; message: string }
  | { status: "ready"; upper: MouthJaw | null; lower: MouthJaw | null; cached: boolean; seconds: number; set: PaintSet | null };
/** Per part: the painted colours and, per triangle, the tooth the painting gives it to (0 = gum or none). */
export type JawColours = { colors: Map<number, Float32Array>; owners: Map<number, Uint8Array> };

const CERVICAL = "#d8b88c";

async function sha256(buffer: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", buffer));
  return Array.from(digest, (v): string => v.toString(16).padStart(2, "0")).join("");
}

function separate(job: SeparationJob, onPhase: (completed: number) => void): Promise<JawSeparation> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("../../lib/paint-separation.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", (event: MessageEvent<SeparationMessage>): void => {
      if (event.data.kind === "phase") { onPhase(event.data.completed); return; }
      worker.terminate();
      if (event.data.kind === "done") { resolve(event.data.data); } else { reject(new Error(event.data.message)); }
    });
    worker.addEventListener("error", (): void => { worker.terminate(); reject(new Error("Falha ao separar a arcada. Reabra o exame.")); });
    worker.postMessage(job, []);
  });
}

// The stored reference separation that belongs to exactly these triangles, if the exam holds one.
async function referenceFor(buffer: ArrayBuffer, faces: number, jaw: SimJaw, references: ReadonlyArray<string>, load: (id: string) => Promise<ArrayBuffer>): Promise<Uint8Array | null> {
  if (references.length === 0) { return null; }
  const digest = await sha256(buffer);
  const files = await Promise.all(references.map(async (id): Promise<Uint8Array | null> => {
    try {
      const split = readSplit(new TextDecoder().decode(await load(id)));
      return split.sha256 === digest && split.faces === faces && split.arcada === jaw ? split.labels : null;
    } catch {
      return null;
    }
  }));
  return files.find((labels): labels is Uint8Array => labels !== null) ?? null;
}

type Work = { jaw: SimJaw; file: string; signature: string; paint: PaintState; references: ReadonlyArray<string>; load: (id: string) => Promise<ArrayBuffer>; onStep: (step: string) => void };

async function jawOf(work: Work): Promise<MouthJaw> {
  const stored = await readSeparation(work.file, work.signature);
  if (stored !== null) { return { ...stored, cached: true }; }
  const name = work.jaw === "upper" ? "de cima" : "de baixo";
  work.onStep(`Baixando a arcada ${name}…`);
  const buffer = await work.load(work.file);
  if (!validBinaryStl(buffer) && !new TextDecoder().decode(buffer.slice(0, 80)).trim().startsWith("solid")) { throw new Error("O arquivo STL está incompleto."); }
  const geometry = new STLLoader().parse(buffer);
  geometry.computeVertexNormals();
  const positions = Float32Array.from(geometry.getAttribute("position").array);
  const normals = Float32Array.from(geometry.getAttribute("normal").array);
  geometry.dispose();
  const reference = await referenceFor(buffer, positions.length / 9, work.jaw, work.references, work.load);
  const paint = work.paint.status === "ready" ? { views: work.paint.paint.views, toothColor: work.paint.paint.set.toothColor } : null;
  const data = await separate({ positions, normals, jaw: work.jaw, gumLine: 0.45, paint, reference }, (completed): void => { work.onStep(`Separando a arcada ${name} · etapa ${String(completed)} de 9`); });
  await writeSeparation(work.file, work.signature, data);
  return { ...data, cached: false };
}

/**
 * The open exam's two arches separated with the saved painting in charge of gum against tooth, kept in this browser per exam file.
 * @param files Exam file IDs of the scans and of the stored reference separations.
 * @param paint Saved-paint state of the exam.
 * @param load Downloads one exam file.
 * @returns Loading step, error, or both arches with their votes.
 */
export function useExamMouth(files: ExamFiles, paint: PaintState, load: (id: string) => Promise<ArrayBuffer>): ExamMouth {
  const [mouth, setMouth] = useState<ExamMouth>({ status: "loading", step: "Procurando a pintura salva do exame…" });
  const set = paint.status === "ready" ? paint.paint.set : null;
  const signature = paint.status === "loading" || paint.status === "error" ? null : `${set === null ? "sem-pintura" : `${set.gum}|${set.tooth}|${set.missing}|${String(paint.status === "ready" ? paint.paint.views.length : 0)}`}#${files.references.join(",")}`;
  const { upper, lower } = files;
  useEffect((): (() => void) => {
    let live = true;
    if (paint.status === "error") { setMouth({ status: "error", message: "Não foi possível ler a pintura salva. Reabra o exame." }); }
    if (signature === null) { return (): void => {}; }
    const started = performance.now();
    setMouth({ status: "loading", step: "Abrindo a arcada do exame…" });
    const onStep = (step: string): void => { if (live) { setMouth({ status: "loading", step }); } };
    const one = (jaw: SimJaw, file: string | undefined): Promise<MouthJaw | null> => (file === undefined ? Promise.resolve(null) : jawOf({ jaw, file, signature, paint, references: files.references, load, onStep }));
    void (async (): Promise<void> => {
      try {
        const [up, low] = await Promise.all([one("upper", upper), one("lower", lower)]);
        if (live) { setMouth({ status: "ready", upper: up, lower: low, cached: (up === null || up.cached) && (low === null || low.cached), seconds: (performance.now() - started) / 1000, set }); }
      } catch (error) {
        if (live) { setMouth({ status: "error", message: error instanceof Error ? error.message : "Não foi possível abrir a arcada." }); }
      }
    })();
    return (): void => { live = false; };
    // The paint object changes identity on every render; its signature is what the result depends on.
  }, [upper, lower, signature]);
  return mouth;
}

/**
 * Colours of one arch, triangle by triangle, from the painting's marks.
 * @param jaw Separated arch.
 * @param set Colours of the saved painted set.
 * @param showDoubt Whether triangles still in disagreement are drawn as uncertain.
 * @returns Colours and painted owner per part; null when the arch has no painting.
 */
export function jawColours(jaw: JawSeparation, set: PaintSet, showDoubt: boolean): JawColours | null {
  const { marks, uncertain } = jaw;
  if (marks === null) { return null; }
  const tone = { gum: new Color(set.gumColor), tooth: new Color(set.toothColor), cervical: new Color(CERVICAL), uncertain: new Color(UNCERTAIN), none: new Color(NO_VOTE) };
  const colors = new Map<number, Float32Array>();
  const owners = new Map<number, Uint8Array>();
  for (const part of jaw.compiled.parts) {
    const out = new Float32Array(part.positions.length);
    const owner = new Uint8Array(part.faces.length);
    for (let local = 0; local < part.faces.length; local += 1) {
      const face = part.faces[local] ?? 0;
      const mark = marks[face] ?? 0;
      owner[local] = mark === GINGIVA ? 0 : mark > 100 ? mark - 100 : mark;
      const c = showDoubt && uncertain?.[face] === 1 ? tone.uncertain : mark === 0 ? tone.none : mark === GINGIVA ? tone.gum : mark > 100 ? tone.cervical : tone.tooth;
      for (let k = 0; k < 3; k += 1) { out.set([c.r, c.g, c.b], local * 9 + k * 3); }
    }
    colors.set(part.label, out);
    owners.set(part.label, owner);
  }
  return { colors, owners };
}

/** Cervical vote of one tooth across both arches.
 * @param mouth Ready mouth.
 * @param fdi FDI number.
 * @returns The vote, or undefined when no source traced the tooth.
 */
export function voteOf(mouth: ExamMouth, fdi: number): ToothVote | undefined {
  if (mouth.status !== "ready") { return undefined; }
  return [...(mouth.upper?.votes ?? []), ...(mouth.lower?.votes ?? [])].find((vote): boolean => vote.tooth === fdi);
}
