/** What a pipeline file is built from: the patient's own material, never an atlas or avatar. */
export type ArchInput = "scan" | "intraoral" | "face";
/** One file of the arch pipeline. STL carries measurement and fabrication; GLB carries presentation only. */
export type ArchFile = { id: string; kind: "STL" | "GLB"; title: string; purpose: string; reader: string; inputs: ReadonlyArray<ArchInput>; after: ReadonlyArray<string> };

/** Build order. Teeth are separated from the scan shape alone; photographs only add colour and the patient-facing comparison. Each file names the patient material it needs and the files that must exist first. */
export const archPipeline: ReadonlyArray<ArchFile> = [
  { id: "stl1", kind: "STL", title: "Arcada original", purpose: "Superior e inferior como vieram do scanner · nunca alterada", reader: "Toda medida", inputs: ["scan"], after: [] },
  { id: "glb1", kind: "GLB", title: "Arcada para girar", purpose: "Cópia leve da arcada original", reader: "Dentista e paciente", inputs: [], after: ["stl1"] },
  { id: "stl2", kind: "STL", title: "Dentes separados", purpose: "Um arquivo fechado por dente, com o número de cada um · separado pela forma do escaneamento", reader: "Dentista e protético", inputs: [], after: ["stl1"] },
  { id: "glb2", kind: "GLB", title: "Arcada colorida", purpose: "Dentes perolados e gengiva úmida com a cor das suas fotos", reader: "Dentista e paciente", inputs: ["intraoral"], after: ["glb1", "stl2"] },
  { id: "glb3", kind: "GLB", title: "Dentes clicáveis", purpose: "Tocar, girar e retirar cada dente · acidentes anatômicos", reader: "Dentista", inputs: [], after: ["stl2"] },
  { id: "stl3", kind: "STL", title: "Margem por dente", purpose: "Linha da gengiva e cervical exposta de cada dente", reader: "Protético", inputs: [], after: ["stl2"] },
  { id: "stl4", kind: "STL", title: "Lente ou coroa", purpose: "Peça por dente · face interna copia o dente, só a externa é desenhada", reader: "Protético · fabricação", inputs: [], after: ["stl3"] },
  { id: "stl5", kind: "STL", title: "Raiz e implante", purpose: "Raiz prolongada pela anatomia do dente e implante no eixo", reader: "Dentista", inputs: [], after: ["stl2"] },
  { id: "glb4", kind: "GLB", title: "Projeto sobre a arcada", purpose: "Lentes, coroas e implantes no lugar, para conferir", reader: "Dentista e protético", inputs: [], after: ["stl4"] },
  { id: "glb5", kind: "GLB", title: "Antes e depois", purpose: "Sorriso atual e planejado para o paciente", reader: "Paciente", inputs: ["face"], after: ["glb4"] },
];

const inputLabel: Readonly<Record<ArchInput, string>> = { scan: "escaneamento superior e inferior", intraoral: "foto de dentes e gengiva", face: "foto de rosto ou sorriso" };

/** Patient material available in the private space. */
export type ArchMaterial = { scan: boolean; intraoral: number; face: number };
/** Whether a file can be built from what the patient already sent. */
export type ArchFileStatus = { file: ArchFile; ready: boolean; missing: ReadonlyArray<string> };

/** Says which files have every input they depend on, directly or through earlier files. It never claims a file was generated.
 * @param material What the patient sent.
 * @returns One status per file, in build order.
 */
export function archPipelineStatus(material: ArchMaterial): Array<ArchFileStatus> {
  const has: Readonly<Record<ArchInput, boolean>> = { scan: material.scan, intraoral: material.intraoral > 0, face: material.face > 0 };
  const needs = new Map<string, ReadonlySet<ArchInput>>();
  return archPipeline.map((file) => {
    const all = new Set<ArchInput>(file.inputs);
    for (const parent of file.after) { for (const input of needs.get(parent) ?? []) { all.add(input); } }
    needs.set(file.id, all);
    const missing = [...all].flatMap((input) => (has[input] ? [] : [inputLabel[input]]));
    return { file, ready: missing.length === 0, missing };
  });
}
