import { webcrypto } from "node:crypto";
import { unzipSync } from "fflate";
import { Matrix4 } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDraft, exampleLockDefaults, setDecision, readCaseMap, toCaseMap } from "@/lib/case-map";
import type { ReviewInput } from "@/lib/review-delivery";
import { prepareReview } from "@/lib/review-package";
import { measureMeshMargin } from "@/lib/veneer-coverage";

function fixture(): ReviewInput {
  const mesh = {
    positions: Float32Array.from([0, 0, 0, 4, 0, 0, 4, 0, 6, 0, 0, 6, 0, 0.4, 0, 4, 0.4, 0, 4, 0.4, 6, 0, 0.4, 6]),
    index: Uint32Array.from([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 1, 0, 4, 1, 4, 5, 2, 1, 5, 2, 5, 6, 3, 2, 6, 3, 6, 7, 0, 3, 7, 0, 7, 4]),
  };
  const frame = new Matrix4().makeTranslation(3, 5, 7);
  return { mesh, toArch: frame.toArray(), tooth: 11, coverage: measureMeshMargin([[3, 5, 7], [7, 5, 7]], mesh, frame, []), warning: null, design: { mode: "preserve", strength: 0, contour: "natural", wrap: 0 }, thickness: 0.4, version: "V1", color: "#f8f6f0" };
}

async function manifestOf(input: ReviewInput): Promise<{ manifest: unknown; files: Record<string, Uint8Array> }> {
  const checked = await prepareReview({ input, action: { kind: "check" } });
  if ("error" in checked || checked.digest === null) { throw new Error("conferência falhou"); }
  const lab = await prepareReview({ input, action: { kind: "lab", confirmedDigest: checked.digest } });
  if ("error" in lab || lab.bytes === null) { throw new Error("pacote vazio"); }
  const files = unzipSync(lab.bytes);
  const manifest: unknown = JSON.parse(new TextDecoder().decode(files["manifesto.json"]));
  return { manifest, files };
}

describe("pacote da entrega com mapa do caso", (): void => {
  beforeEach((): void => { vi.stubGlobal("crypto", webcrypto); });
  afterEach((): void => { vi.unstubAllGlobals(); });

  it("sem mapa confirmado o pacote continua na v1, com três arquivos", async (): Promise<void> => {
    const { manifest, files } = await manifestOf(fixture());
    expect(manifest).toMatchObject({ schema: "paxmed.veneer.review.v1" });
    expect(manifest).not.toHaveProperty("designLock");
    expect(Object.keys(files)).toHaveLength(3);
  });

  it("com mapa confirmado vira v2 e leva a trava, os limites e o mesmo JSON do mapa", async (): Promise<void> => {
    const map = toCaseMap(setDecision(emptyDraft(), 11, "lente_nova", exampleLockDefaults), { versao: 3, criadoEm: "2026-12-28T10:00:00.000Z", confirmadoPeloDentista: true, origem: "dentista" });
    const { manifest, files } = await manifestOf({ ...fixture(), caseLock: { map, trava: "parcial", limites: { toleranciaMm: 0.1, trancados: ["margem", "cor"] } } });
    expect(manifest).toMatchObject({ schema: "paxmed.veneer.review.v2", toothFDI: 11, designLock: { caseMap: { contrato: "pax-mapa-caso/1", versao: 3, file: "mapa-do-caso.json" }, trava: "parcial", limites: { toleranciaMm: 0.1, trancados: ["margem", "cor"] } } });
    expect(readCaseMap(new TextDecoder().decode(files["mapa-do-caso.json"]))).toEqual({ ok: true, map });
  });

  it("mudar a trava depois da conferência invalida a liberação", async (): Promise<void> => {
    const map = toCaseMap(setDecision(emptyDraft(), 11, "lente_nova", exampleLockDefaults), { versao: 1, criadoEm: "2026-12-28T10:00:00.000Z", confirmadoPeloDentista: true, origem: "dentista" });
    const input: ReviewInput = { ...fixture(), caseLock: { map, trava: "parcial", limites: { toleranciaMm: 0.1, trancados: [] } } };
    const checked = await prepareReview({ input, action: { kind: "check" } });
    if ("error" in checked || checked.digest === null) { throw new Error("conferência falhou"); }
    const changed = await prepareReview({ input: { ...input, caseLock: { map, trava: "fechado", limites: null } }, action: { kind: "lab", confirmedDigest: checked.digest } });
    expect("error" in changed && changed.error).toContain("mudou");
  });
});
