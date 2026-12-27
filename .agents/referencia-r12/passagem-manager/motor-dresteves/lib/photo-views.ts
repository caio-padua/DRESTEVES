import { z } from "zod";

/** One named framing of a clinical photograph. Manager view IDs are kept unchanged so both systems agree. */
export type PhotoView = { id: string; label: string; hint: string; essential: boolean };
/** A row of related framings on the photo board. */
export type PhotoGroup = { id: string; label: string; use: string; views: ReadonlyArray<PhotoView> };

export const photoGroups: ReadonlyArray<PhotoGroup> = [
  { id: "dentes-gengiva", label: "Dentes e gengiva", use: "Cor da gengiva, do esmalte e da cervical", views: [
    { id: "frontal-oclusao", label: "Frontal em oclusão", hint: "Lábios afastados · dentes fechados", essential: true },
    { id: "lateral-direita", label: "Lateral direita", hint: "Bochecha direita afastada", essential: true },
    { id: "lateral-esquerda", label: "Lateral esquerda", hint: "Bochecha esquerda afastada", essential: true },
    { id: "oclusal-superior", label: "Oclusal superior", hint: "Arcada de cima vista por baixo", essential: true },
    { id: "oclusal-inferior", label: "Oclusal inferior", hint: "Arcada de baixo vista por cima", essential: true },
    { id: "superior-afastado", label: "Lábio superior afastado", hint: "Gengiva e colo dos dentes de cima", essential: false },
    { id: "inferior-afastado", label: "Lábio inferior afastado", hint: "Gengiva e colo dos dentes de baixo", essential: false },
    { id: "detalhe-dente", label: "Detalhe de um dente", hint: "Dente apontado ou em close", essential: false },
  ] },
  { id: "rosto-sorriso", label: "Rosto e sorriso", use: "Desenho do sorriso e apresentação", views: [
    { id: "rosto-repouso", label: "Rosto em repouso", hint: "De frente · lábios relaxados", essential: false },
    { id: "sorriso-posado", label: "Sorriso posado", hint: "De frente · sorriso natural", essential: false },
    { id: "sorriso-largo", label: "Sorriso largo", hint: "De frente · sorriso aberto", essential: false },
  ] },
  { id: "perfis-giro", label: "Perfis e giro", use: "Apoio do lábio e perfil", views: [
    { id: "perfil-direito", label: "Perfil direito", hint: "Lado direito do rosto", essential: false },
    { id: "perfil-esquerdo", label: "Perfil esquerdo", hint: "Lado esquerdo do rosto", essential: false },
    { id: "giro-direito", label: "Giro 45° direito", hint: "Meio perfil direito", essential: false },
    { id: "giro-esquerdo", label: "Giro 45° esquerdo", hint: "Meio perfil esquerdo", essential: false },
  ] },
  { id: "outras", label: "Outras", use: "Guardadas · sem uso na arcada", views: [
    { id: "fora-da-arcada", label: "Sem uso na arcada", hint: "Nuca, cabelo e outras", essential: false },
  ] },
];

const allViews = photoGroups.flatMap((g) => g.views);
const intraoral = new Set(photoGroups[0]?.views.map((v) => v.id));
const faces = new Set([...(photoGroups[1]?.views ?? []), ...(photoGroups[2]?.views ?? [])].map((v) => v.id));

export const photoViewSchema = z.string().refine((v) => allViews.some((view) => view.id === v), "Vista inválida");

/** A stored photo reduced to what the board needs. */
export type PhotoRecord = { category: string; status: string; photo_view: string | null; file_name: string | null };
/** How many photos each framing holds and what is still missing. */
export type PhotoCoverage = { total: number; unassigned: number; intraoral: number; face: number; byView: ReadonlyMap<string, number>; missing: ReadonlyArray<PhotoView> };

/** Photos taken of the patient; renders painted from the scan are stored as images but are not clinical photographs.
 * @param exam Workspace record.
 * @returns Whether it is a received patient photograph.
 */
export function isPatientPhoto(exam: PhotoRecord): boolean {
  return exam.category === "photo" && exam.status === "received" && exam.file_name !== "arcada-pintada-ia.webp";
}

/** Counts received photos per framing; an unknown or empty view is never guessed.
 * @param exams Workspace records.
 * @returns Totals, per-view counts and the essential framings without any photo.
 */
export function photoCoverage(exams: ReadonlyArray<PhotoRecord>): PhotoCoverage {
  const photos = exams.filter((e) => isPatientPhoto(e));
  const byView = new Map<string, number>();
  let unassigned = 0;
  let mouth = 0;
  let face = 0;
  for (const p of photos) {
    const view = allViews.find((v) => v.id === p.photo_view);
    if (view === undefined) { unassigned += 1; continue; }
    byView.set(view.id, (byView.get(view.id) ?? 0) + 1);
    if (intraoral.has(view.id)) { mouth += 1; }
    if (faces.has(view.id)) { face += 1; }
  }
  return { total: photos.length, unassigned, intraoral: mouth, face, byView, missing: allViews.filter((v) => v.essential && !byView.has(v.id)) };
}
