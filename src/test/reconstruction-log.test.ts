import { describe, expect, it } from "vitest";
import { jawTrend, readReconstruction, reconstructionExams, reconstructionFile, shouldStore } from "../lib/reconstruction-log";
import type { Reconstruction, ReconstructionJaw } from "../lib/reconstruction-log";

const jaw = (change: Partial<ReconstructionJaw> = {}): ReconstructionJaw => ({ arcada: "upper", arquivo: "a", triangulos: 100, dentes: [11, 21], ausentes: [], preenchidos: 2, nota: 80, aprovada: true, revisada: false, pendencias: [], ...change });
const item = (feitoEm: string, arcadas: Array<ReconstructionJaw>): Reconstruction => ({ versao: "pax-reconstrucao/1", feitoEm, motor: "m", tela: "Odontograma", arcadas });
const exam = (file_name: string, created_at: string, status = "received"): Parameters<typeof reconstructionExams>[0][number] => ({ id: file_name, category: "report", title: file_name, file_name, storage_path: "p", byte_size: 1, status, notes: "", created_at, photo_view: null });

describe("registro datado das reconstruções", () => {
  it("guarda o primeiro, o resultado diferente e o primeiro de outro dia; não repete o mesmo resultado no mesmo dia", () => {
    const first = item("2026-12-28T10:00:00.000Z", [jaw()]);
    expect(shouldStore(null, first)).toBe(true);
    expect(shouldStore(first, item("2026-12-28T11:00:00.000Z", [jaw()]))).toBe(false);
    expect(shouldStore(first, item("2026-12-28T11:00:00.000Z", [jaw({ nota: 70 })]))).toBe(true);
    expect(shouldStore(first, item("2026-12-29T09:00:00.000Z", [jaw()]))).toBe(true);
  });

  it("diz se a arcada melhorou ou piorou contra o registro anterior", () => {
    expect(jawTrend(undefined, jaw())).toBe("primeiro");
    expect(jawTrend(jaw(), jaw())).toBe("igual");
    expect(jawTrend(jaw(), jaw({ nota: 90 }))).toBe("melhorou");
    expect(jawTrend(jaw(), jaw({ preenchidos: 1 }))).toBe("piorou");
    expect(jawTrend(jaw(), jaw({ dentes: [11] }))).toBe("piorou");
    expect(jawTrend(jaw(), jaw({ pendencias: ["vão"] }))).toBe("piorou");
    expect(jawTrend(jaw(), jaw({ nota: 90, preenchidos: 1 }))).toBe("misto");
  });

  it("lê só o próprio formato e lista os registros do mais novo ao mais antigo", () => {
    const stored = item("2026-12-28T10:00:00.000Z", [jaw()]);
    expect(readReconstruction(JSON.stringify(stored))).toEqual(stored);
    expect(readReconstruction("{")).toBeNull();
    expect(readReconstruction(JSON.stringify({ ...stored, versao: "outro" }))).toBeNull();
    const name = reconstructionFile("2026-12-28T10:00:00.000Z");
    expect(name).toBe("reconstrucao-2026-12-28T10-00-00-000Z.json");
    const list = reconstructionExams([exam(name, "2026-12-28"), exam("mapa-do-caso-v1.json", "2026-12-29"), exam(reconstructionFile("2026-12-29T10:00:00.000Z"), "2026-12-29"), exam(reconstructionFile("2026-12-30T10:00:00.000Z"), "2026-12-30", "requested")]);
    expect(list.map((e) => e.created_at)).toEqual(["2026-12-29", "2026-12-28"]);
  });
});
