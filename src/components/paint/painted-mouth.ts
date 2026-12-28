import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { BufferAttribute, BufferGeometry, Color } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { ArchCompilation } from "@/lib/arch-compiler";
import { isFdi } from "@/lib/arch-split";
import { PAINT_SIZE } from "@/lib/paint-frame";
import { loadSavedPaint } from "@/lib/painted-arch.functions";
import type { PaintStatus } from "@/lib/painted-arch";
import { doubtfulTeeth, fillUnvoted, paintDoubt, projectPaint } from "@/lib/painted-tissue";
import type { PaintJaw, PaintSet, PaintView } from "@/lib/painted-tissue";
import { GINGIVA } from "@/lib/scan-marking";

/** A saved painted set decoded for projection. */
export type ReadyPaint = { set: PaintSet; views: Array<PaintView> };
export type PaintState = { status: "loading" } | { status: "error" } | { status: "none"; balance: number; perExam: number } | { status: "ready"; paint: ReadyPaint; balance: number };
/** Vote count of one arch: triangles a painted pixel reached, those left out, those coloured from their neighbours and those still without colour. */
export type JawNumbers = { faces: number; voted: number; unvoted: number; filled: number; blank: number; uncertain: number; uncertainMm2: number; doubtful: Array<number> };
/** Per part: the painted colours and, per triangle, the tooth the painting gives it to (0 = gum or none). */
export type PaintedJaw = { colors: Map<number, Float32Array>; owners: Map<number, Uint8Array>; numbers: JawNumbers };
export type PaintedMouth = Partial<Record<PaintJaw, PaintedJaw>>;

export const UNCERTAIN = "#ffb454";
export const NO_VOTE = "#bdb9b1";
const CERVICAL = "#d8b88c";

async function pixelsOf(url: string): Promise<Uint8ClampedArray | null> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = PAINT_SIZE.width;
  canvas.height = PAINT_SIZE.height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (pen === null) { return null; }
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return pen.getImageData(0, 0, canvas.width, canvas.height).data;
}

async function decode(status: PaintStatus): Promise<PaintState> {
  if (status.paint === null) { return { status: "none", balance: status.balance, perExam: status.perExam }; }
  const decoded = await Promise.all(status.paint.views.map(async (view): Promise<PaintView | null> => {
    const pixels = await pixelsOf(view.image);
    return pixels === null ? null : { pixels, camera: view.camera };
  }));
  const views = decoded.filter((view): view is PaintView => view !== null);
  return views.length === 0 ? { status: "none", balance: status.balance, perExam: status.perExam } : { status: "ready", paint: { set: status.paint.set, views }, balance: status.balance };
}

/** Loads the painted set already saved in the open exam. Reading it never paints and never charges.
 * @param token Private exam access.
 * @returns Loading, the saved set, or that the exam was never painted.
 */
export function useSavedPaint(token: string): PaintState {
  const load = useServerFn(loadSavedPaint);
  const query = useQuery({ queryKey: ["saved-paint", token], queryFn: async (): Promise<PaintState> => decode(await load({ data: { token } })), staleTime: Infinity, gcTime: 0, retry: false });
  if (query.isError) { return { status: "error" }; }
  return query.data ?? { status: "loading" };
}

function paintJaw(name: PaintJaw, compiled: ArchCompilation, paint: ReadyPaint, showDoubt: boolean): PaintedJaw {
  const total = compiled.parts.reduce((sum, part) => sum + part.positions.length, 0);
  const positions = new Float32Array(total);
  const auto = new Uint8Array(total / 9);
  let at = 0;
  for (const part of compiled.parts) {
    positions.set(part.positions, at);
    if (isFdi(part.label)) { auto.fill(part.label, at / 9, (at + part.positions.length) / 9); }
    at += part.positions.length;
  }
  const projected = projectPaint({ [name]: { positions, auto } }, paint.views, paint.set.toothColor)[name];
  const marks = projected?.marks ?? new Uint8Array(auto.length);
  const filled = fillUnvoted(positions, marks);
  const doubt = paintDoubt(positions, auto, marks);
  const tone = { gum: new Color(paint.set.gumColor), tooth: new Color(paint.set.toothColor), cervical: new Color(CERVICAL), uncertain: new Color(UNCERTAIN), none: new Color(NO_VOTE) };
  const colors = new Map<number, Float32Array>();
  const owners = new Map<number, Uint8Array>();
  let blank = 0;
  let face = 0;
  for (const part of compiled.parts) {
    const out = new Float32Array(part.positions.length);
    const owner = new Uint8Array(part.positions.length / 9);
    for (let local = 0; local * 9 < part.positions.length; local += 1, face += 1) {
      const mark = marks[face] ?? 0;
      if (mark === 0) { blank += 1; }
      owner[local] = mark === GINGIVA ? 0 : mark > 100 ? mark - 100 : mark;
      const c = showDoubt && doubt.uncertain[face] === 1 ? tone.uncertain : mark === 0 ? tone.none : mark === GINGIVA ? tone.gum : mark > 100 ? tone.cervical : tone.tooth;
      for (let k = 0; k < 3; k += 1) { out.set([c.r, c.g, c.b], local * 9 + k * 3); }
    }
    colors.set(part.label, out);
    owners.set(part.label, owner);
  }
  const voted = projected?.voted ?? 0;
  return { colors, owners, numbers: { faces: auto.length, voted, unvoted: auto.length - voted, filled, blank, uncertain: doubt.faces, uncertainMm2: doubt.areaMm2, doubtful: doubtfulTeeth(doubt) } };
}

/** Takes the saved painting to the separated arches, off the first frame so the scan shows before the colours.
 * @param upper Separated upper arch.
 * @param lower Separated lower arch.
 * @param paint Saved painted set, or null.
 * @param showDoubt Whether the band where painting and geometry disagree is drawn as uncertain.
 * @returns Colours per part and the vote numbers, or null while there is nothing to show.
 */
export function usePaintedMouth(upper: ArchCompilation | null, lower: ArchCompilation | null, paint: ReadyPaint | null, showDoubt: boolean): PaintedMouth | null {
  const [mouth, setMouth] = useState<PaintedMouth | null>(null);
  useEffect((): (() => void) => {
    setMouth(null);
    if (paint === null || (upper === null && lower === null)) { return (): void => {}; }
    const timer = setTimeout((): void => {
      const next: PaintedMouth = {};
      if (upper !== null) { next.upper = paintJaw("upper", upper, paint, showDoubt); }
      if (lower !== null) { next.lower = paintJaw("lower", lower, paint, showDoubt); }
      setMouth(next);
    }, 30);
    return (): void => { clearTimeout(timer); };
  }, [upper, lower, paint, showDoubt]);
  return mouth;
}

/** A part's surface with smooth shading and, when given, one painted colour per triangle.
 * @param positions Nine numbers per triangle.
 * @param colors Painted colour per corner; left out for an unpainted surface.
 * @returns Geometry ready to draw.
 */
export function partGeometry(positions: Float32Array, colors?: Float32Array): BufferGeometry {
  const soup = new BufferGeometry();
  soup.setAttribute("position", new BufferAttribute(positions, 3));
  const welded = mergeVertices(soup, 1e-4);
  welded.computeVertexNormals();
  soup.dispose();
  if (colors === undefined) {
    welded.computeBoundingBox();
    return welded;
  }
  // Welding keeps the triangle order, so the unwelded copy takes the colours triangle by triangle and keeps the smooth normals.
  const flat = welded.toNonIndexed();
  welded.dispose();
  flat.setAttribute("color", new BufferAttribute(colors, 3));
  flat.computeBoundingBox();
  return flat;
}

/** Stable memo of one part's geometry.
 * @param positions Nine numbers per triangle.
 * @param colors Painted colours; left out for an unpainted surface.
 * @returns Geometry.
 */
export function usePartGeometry(positions: Float32Array, colors?: Float32Array): BufferGeometry {
  return useMemo((): BufferGeometry => partGeometry(positions, colors), [positions, colors]);
}
