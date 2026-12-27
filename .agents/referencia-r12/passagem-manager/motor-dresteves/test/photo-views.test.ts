import { describe, expect, it } from "vitest";
import { archPipeline, archPipelineStatus } from "@/motor-dresteves/lib/arch-pipeline";
import { photoCoverage, photoGroups, photoViewSchema } from "@/motor-dresteves/lib/photo-views";
import type { PhotoRecord } from "@/motor-dresteves/lib/photo-views";

const photo = (view: string | null, status = "received", category = "photo", file_name = "foto.jpeg"): PhotoRecord => ({ category, status, photo_view: view, file_name });

describe("vistas das fotos da arcada", () => {
  it("mantém os doze nomes de vista do Manager", () => {
    const ids = photoGroups.flatMap((g) => g.views.map((v) => v.id));
    for (const id of ["frontal-oclusao", "lateral-direita", "lateral-esquerda", "oclusal-superior", "oclusal-inferior", "rosto-repouso", "sorriso-posado", "sorriso-largo", "perfil-direito", "perfil-esquerdo", "giro-direito", "giro-esquerdo"]) { expect(ids).toContain(id); }
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("imagem pintada a partir do escaneamento não conta como foto do paciente", () => { expect(photoCoverage([photo(null, "received", "photo", "arcada-pintada-ia.webp"), photo("sorriso-largo")]).total).toBe(1); });
  it("recusa vista inventada", () => { expect(photoViewSchema.safeParse("atlas").success).toBe(false); expect(photoViewSchema.safeParse("inferior-afastado").success).toBe(true); });
  it("conta por vista e não adivinha foto sem vista", () => {
    const c = photoCoverage([photo("frontal-oclusao"), photo("frontal-oclusao"), photo("sorriso-largo"), photo(null), photo("desconhecida"), photo("fora-da-arcada"), photo("lateral-direita", "requested"), photo("lateral-direita", "received", "scan")]);
    expect(c.total).toBe(6); expect(c.unassigned).toBe(2); expect(c.intraoral).toBe(2); expect(c.face).toBe(1);
    expect(c.byView.get("frontal-oclusao")).toBe(2);
    expect(c.missing.map((v) => v.id)).toEqual(["lateral-direita", "lateral-esquerda", "oclusal-superior", "oclusal-inferior"]);
  });
});

const status = (scan: boolean, intraoral: number, face: number): Record<string, boolean> => Object.fromEntries(archPipelineStatus({ scan, intraoral, face }).map((s) => [s.file.id, s.ready]));

describe("esteira de arquivos da arcada", () => {
  it("tem cinco STL e cinco GLB, cada um depois dos arquivos de que depende", () => {
    expect(archPipeline.filter((f) => f.kind === "STL")).toHaveLength(5); expect(archPipeline.filter((f) => f.kind === "GLB")).toHaveLength(5);
    archPipeline.forEach((f, i) => { for (const parent of f.after) { expect(archPipeline.findIndex((p) => p.id === parent)).toBeLessThan(i); } });
  });
  it("sem escaneamento nada fica pronto", () => { expect(Object.values(status(false, 9, 9)).some(Boolean)).toBe(false); });
  it("sem foto nenhuma, os dentes separados, a margem, a lente e o implante seguem só com o escaneamento", () => {
    const s = status(true, 0, 0);
    for (const id of ["stl1", "glb1", "stl2", "glb3", "stl3", "stl4", "stl5", "glb4"]) { expect(s[id]).toBe(true); }
    expect(s["glb2"]).toBe(false); expect(s["glb5"]).toBe(false);
    expect(archPipelineStatus({ scan: true, intraoral: 0, face: 0 }).find((x) => x.file.id === "glb2")?.missing).toEqual(["foto de dentes e gengiva"]);
  });
  it("a foto de dentes e gengiva só libera a arcada colorida; o antes e depois pede só a foto de rosto", () => {
    expect(status(true, 3, 0)["glb2"]).toBe(true);
    expect(archPipelineStatus({ scan: true, intraoral: 0, face: 2 }).find((x) => x.file.id === "glb5")?.ready).toBe(true);
  });
  it("lente e coroa não dependem de foto de rosto; o antes e depois depende", () => { const s = status(true, 1, 0); expect(s["stl4"]).toBe(true); expect(s["glb5"]).toBe(false); expect(status(true, 1, 1)["glb5"]).toBe(true); });
});
