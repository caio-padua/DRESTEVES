import { webcrypto } from "node:crypto";
import { unzipSync } from "fflate";
import { Matrix4 } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { confirmCervical, emptyDraft, exampleLockDefaults, setDecision, readCaseMap, toCaseMap } from "@/lib/case-map";
import type { CaseDraft, CaseMap } from "@/lib/case-map";
import { NO_CERVICAL_CHECK } from "@/lib/review-delivery";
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

const meta = { versao: 3, criadoEm: "2026-12-28T10:00:00.000Z", confirmadoPeloDentista: true, origem: "dentista" } as const;
const planned = (): CaseDraft => setDecision(emptyDraft(), 11, "lente_nova", exampleLockDefaults);
const checkedMap = (teste: boolean): CaseMap => toCaseMap(confirmCervical(planned(), { fdi: 11, por: "dentista", em: "2026-12-28T09:00:00.000Z", teste }), meta);

describe("pacote da entrega com mapa do caso", (): void => {
  beforeEach((): void => { vi.stubGlobal("crypto", webcrypto); });
  afterEach((): void => { vi.unstubAllGlobals(); });

  it("sem mapa confirmado nenhum pacote sai: falta a conferência da cervical", async (): Promise<void> => {
    const checked = await prepareReview({ input: fixture(), action: { kind: "check" } });
    expect(checked).toMatchObject({ bytes: null, digest: null, blocker: NO_CERVICAL_CHECK });
  });

  it("mapa confirmado sem a cervical do dente conferida continua bloqueado", async (): Promise<void> => {
    const map = toCaseMap(confirmCervical(planned(), { fdi: 21, por: "dentista", em: "2026-12-28T09:00:00.000Z", teste: false }), meta);
    const checked = await prepareReview({ input: { ...fixture(), caseLock: { map, trava: "parcial", limites: { toleranciaMm: 0.1, trancados: [] } } }, action: { kind: "check" } });
    expect(checked).toMatchObject({ bytes: null, blocker: NO_CERVICAL_CHECK });
  });

  it("cervical fora do limite continua bloqueando mesmo com o dente conferido", async (): Promise<void> => {
    const base = fixture();
    const checked = await prepareReview({ input: { ...base, coverage: null, caseLock: { map: checkedMap(false), trava: "parcial", limites: null } }, action: { kind: "check" } });
    expect(checked).toMatchObject({ bytes: null, blocker: "Falta o traçado cervical de referência." });
  });

  it("dente conferido vira pacote v2 com a trava, os limites, quem conferiu e o mesmo JSON do mapa", async (): Promise<void> => {
    const map = checkedMap(false);
    const { manifest, files } = await manifestOf({ ...fixture(), caseLock: { map, trava: "parcial", limites: { toleranciaMm: 0.1, trancados: ["margem", "cor"] } } });
    expect(manifest).toMatchObject({ schema: "paxmed.veneer.review.v2", toothFDI: 11, designLock: { caseMap: { contrato: "pax-mapa-caso/1", versao: 3, file: "mapa-do-caso.json" }, trava: "parcial", limites: { toleranciaMm: 0.1, trancados: ["margem", "cor"] }, cervicalCheck: { por: "dentista", em: "2026-12-28T09:00:00.000Z", teste: false } } });
    expect(readCaseMap(new TextDecoder().decode(files["mapa-do-caso.json"]))).toEqual({ ok: true, map });
  });

  it("conferência de teste sai escrita como TESTE no pacote", async (): Promise<void> => {
    const { manifest } = await manifestOf({ ...fixture(), caseLock: { map: checkedMap(true), trava: "fechado", limites: null } });
    expect(manifest).toMatchObject({ designLock: { cervicalCheck: { teste: true, aviso: "CONFERÊNCIA DE TESTE · não é aval clínico" } } });
  });

  it("mudar a trava depois da conferência invalida a liberação", async (): Promise<void> => {
    const map = checkedMap(false);
    const input: ReviewInput = { ...fixture(), caseLock: { map, trava: "parcial", limites: { toleranciaMm: 0.1, trancados: [] } } };
    const checked = await prepareReview({ input, action: { kind: "check" } });
    if ("error" in checked || checked.digest === null) { throw new Error("conferência falhou"); }
    const changed = await prepareReview({ input: { ...input, caseLock: { map, trava: "fechado", limites: null } }, action: { kind: "lab", confirmedDigest: checked.digest } });
    expect("error" in changed && changed.error).toContain("mudou");
  });
});
