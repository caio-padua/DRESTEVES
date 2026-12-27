import { describe, expect, it } from "vitest";
import { caseExams, cutPlane, jawLift, liftLabel, OPEN_MM, readCase, viewPose } from "@/motor-dresteves/lib/fit-case";
import type { ViewFrame } from "@/motor-dresteves/lib/fit-case";

const valid = {
  formato: "pax-prova/1", titulo: "Ponte 45, 46 e 47", subtitulo: "Três dentes em uma peça", origem: "R11", data: "2026-12-27",
  substitui: "lower", arcada: { gengiva: "arcada-gengiva", dentes: "arcada-dentes", preparos: ["preparo-45"] },
  pecas: [{ no: "peca-ponte", rotulo: "Ponte", arcada: "lower", eixo: [0, 0, 1], dentes: [45, 46, 47] }],
  linhas: [], medidas: [{ rotulo: "Espaço de cimento", valor: "0,05 mm", origem: "exemplo" }], limites: ["Sem liberação para fabricação"],
};

function glb(extras: string): ArrayBuffer {
  let json = `{"asset":{"version":"2.0"},"scenes":[{"nodes":[],"extras":${extras}}]}`;
  while (new TextEncoder().encode(json).length % 4 !== 0) { json += " "; }
  const body = new TextEncoder().encode(json);
  const bytes = new Uint8Array(20 + body.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x46_54_6c_67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, bytes.length, true);
  view.setUint32(12, body.length, true);
  view.setUint32(16, 0x4e_4f_53_4a, true);
  bytes.set(body, 20);
  return bytes.buffer;
}

const exam = (file: string, status = "received", created = "2026-12-27T00:00:00Z"): Parameters<typeof caseExams>[0][number] => ({
  id: file, category: "report", title: file, file_name: file, storage_path: `w/${file}`, byte_size: 1, status, notes: "", created_at: created, photo_view: null,
});

describe("caso de prova na boca", () => {
  it("aceita o formato pax-prova/1 e recusa o que foge dele", () => {
    expect(readCase(glb(JSON.stringify(valid))).pecas[0]?.dentes).toEqual([45, 46, 47]);
    expect(() => readCase(glb(JSON.stringify({ ...valid, formato: "outro" })))).toThrow(/pax-prova/u);
    expect(() => readCase(glb(JSON.stringify({ ...valid, pecas: [] })))).toThrow(/pax-prova/u);
    expect(() => readCase(glb(JSON.stringify({ ...valid, arcada: null })))).toThrow(/pax-prova/u);
    expect(() => readCase(glb(JSON.stringify({ ...valid, medidas: [{ rotulo: "x", valor: "1", origem: "inventado" }] })))).toThrow(/pax-prova/u);
  });

  it("lê a descrição guardada dentro do modelo 3D", () => {
    expect(readCase(glb(JSON.stringify(valid))).titulo).toBe("Ponte 45, 46 e 47");
    expect(() => readCase(new ArrayBuffer(8))).toThrow(/modelo 3D/u);
    expect(() => readCase(glb(JSON.stringify({ formato: "pax-prova/1" })))).toThrow(/pax-prova/u);
  });

  it("lista só os casos recebidos, do mais novo ao mais antigo", () => {
    const list = caseExams([exam("upper.stl"), exam("prova-a.glb", "received", "2026-12-26T00:00:00Z"), exam("prova-b.glb"), exam("prova-c.glb", "requested"), exam("laudo.glb")]);
    expect(list.map((e) => e.file_name)).toEqual(["prova-b.glb", "prova-a.glb"]);
  });

  it("descreve a altura da peça e a abertura da boca", () => {
    expect(liftLabel(0)).toBe("assentada");
    expect(liftLabel(2.55)).toBe("2,5 mm");
    expect(jawLift(true, 1)).toBe(0);
    expect(jawLift(true, 0)).toBe(OPEN_MM);
    expect(jawLift(false, 0)).toBe(0);
  });

  it("abre a peça ao longo do lado mais comprido e guarda a metade de dentro", () => {
    const positions: Array<number> = [];
    for (let x = -14; x <= 14; x += 2) { for (const y of [-4, 4]) { for (const z of [0, 8]) { positions.push(x - 20, y, z); } } }
    const plane = cutPlane(positions, [0, 0, 1], [-1, -0.2, 0]);
    expect(Math.abs(plane.normal[1])).toBeCloseTo(1, 5);
    expect(plane.normal[0] * -1 + plane.normal[1] * -0.2).toBeLessThan(0);
    expect(plane.point[0]).toBeCloseTo(-20, 5);
    const lens = cutPlane([-4, -28, 0, -2, -28, 9, -6, -27.5, 4, -3, -27.6, 5], [-0.22, -0.97, 0.06], [-0.14, -0.99, 0]);
    expect(Math.abs(lens.normal[2])).toBeLessThan(0.05);
    expect(Math.abs(lens.normal[0])).toBeGreaterThan(0.9);
  });

  it("posiciona a câmera pelo lado da bochecha da peça em foco", () => {
    const frame: ViewFrame = { center: [0, 0, 0], front: [0, -1, 0], focus: [-20, 4, -3], up: [0, 0, 1], radius: 14, cut: [1, 0, 0] };
    const cheek = viewPose("lado", frame, 1.6);
    expect(cheek.target).toEqual(frame.focus);
    expect(cheek.position[0]).toBeLessThan(frame.focus[0]);
    expect(cheek.position[2]).toBeGreaterThan(frame.focus[2]);
    expect(viewPose("lingua", frame, 1.6).position[0]).toBeGreaterThan(frame.focus[0]);
    expect(viewPose("arcada", frame, 1.6).target).toEqual(frame.center);
    expect(viewPose("corte", frame, 1.6).position[0]).toBeLessThan(frame.focus[0]);
  });
});
