import { webcrypto, createHash } from "node:crypto";
import { fireEvent, render } from "@testing-library/react";
import { unzipSync } from "fflate";
import { Box3, Matrix4 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewDelivery } from "@/components/odontogram/ReviewDelivery";
import { closedCrown } from "@/lib/basal-cap";
import { confirmCervical, emptyDraft, exampleLockDefaults, setDecision, toCaseMap } from "@/lib/case-map";
import type { CaseMap } from "@/lib/case-map";
import { NO_CERVICAL_CHECK } from "@/lib/review-delivery";
import type { ReviewInput } from "@/lib/review-delivery";
import { validateDeliveryMesh } from "@/lib/review-geometry";
import { prepareReview } from "@/lib/review-package";
import { solidFromStl } from "@/lib/stl-solid";
import { measureMeshMargin } from "@/lib/veneer-coverage";

// Mapa confirmado inventado: lentes no 11 e no 21, com a cervical dos dois conferida. O 12 está no plano, mas sem conferência.
function checkedMap(): CaseMap {
  const planned = [11, 21, 12].reduce((draft, fdi) => setDecision(draft, fdi, "lente_nova", exampleLockDefaults), emptyDraft());
  const draft = [11, 21].reduce((d, fdi) => confirmCervical(d, { fdi, por: "dentista", em: "2026-12-28T09:00:00.000Z", teste: false }), planned);
  return toCaseMap(draft, { versao: 1, criadoEm: "2026-12-28T10:00:00.000Z", confirmadoPeloDentista: true, origem: "dentista" });
}

function fixture(): ReviewInput {
  const mesh = {
    positions: Float32Array.from([
      0, 0, 0, 4, 0, 0, 4, 0, 6, 0, 0, 6, 0, 0.4, 0, 4, 0.4, 0, 4, 0.4, 6, 0, 0.4, 6,
    ]),
    index: Uint32Array.from([
      0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 1, 0, 4, 1, 4, 5, 2, 1, 5, 2, 5, 6, 3, 2, 6, 3, 6, 7, 0,
      3, 7, 0, 7, 4,
    ]),
  };
  const frame = new Matrix4().makeTranslation(3, 5, 7);
  const coverage = measureMeshMargin(
    [
      [3, 5, 7],
      [7, 5, 7],
    ],
    mesh,
    frame,
    [],
  );
  return {
    mesh,
    toArch: frame.toArray(),
    tooth: 11,
    coverage,
    warning: null,
    design: { mode: "preserve", strength: 0, contour: "natural", wrap: 0 },
    thickness: 0.4,
    version: "V1",
    color: "#f8f6f0",
    caseLock: { map: checkedMap(), trava: exampleLockDefaults.lens.trava, limites: exampleLockDefaults.lens.limites },
  };
}

async function check(input: ReviewInput): Promise<string> {
  const response = await prepareReview({ input, action: { kind: "check" } });
  if ("error" in response) {
    throw new Error(response.error);
  }
  if (response.digest === null) {
    throw new Error(response.blocker ?? "Falta a impressão digital.");
  }
  return response.digest;
}

describe("Pacote local de revisão", (): void => {
  beforeEach((): void => {
    vi.stubGlobal("crypto", webcrypto);
  });
  afterEach((): void => {
    vi.unstubAllGlobals();
  });
  it("reabre os três arquivos e compara escala, posição, cor e integridade", async (): Promise<void> => {
    const input = fixture();
    const confirmedDigest = await check(input);
    const lab = await prepareReview({ input, action: { kind: "lab", confirmedDigest } });
    if ("error" in lab || !lab.bytes) {
      throw new Error("error" in lab ? lab.error : "ZIP vazio");
    }
    const files = unzipSync(lab.bytes);
    expect(Object.keys(files)).toHaveLength(4);
    const stl = files["lente-11.stl"];
    const glb = files["lente-11.glb"];
    if (!stl || !glb) {
      throw new Error("Faltam arquivos.");
    }
    const review = await prepareReview({ input, action: { kind: "review" } });
    expect("bytes" in review && review.bytes).toEqual(stl);
    const mesh = solidFromStl(Uint8Array.from(stl).buffer);
    expect(validateDeliveryMesh(mesh)).toBeNull();
    expect(mesh.index).toHaveLength(36);
    expect(mesh.positions.slice(0, 3)).toEqual(Float32Array.from([3, 5, 7]));
    expect(input.mesh.positions.slice(0, 3)).toEqual(Float32Array.from([0, 0, 0]));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer, "");
    const box = new Box3().setFromObject(scene);
    expect(box.min.x).toBeCloseTo(0.003, 7);
    expect(box.max.x).toBeCloseTo(0.007, 7);
    expect(box.min.y).toBeCloseTo(0.007, 7);
    expect(box.max.y).toBeCloseTo(0.013, 7);
    expect(box.min.z).toBeCloseTo(-0.0054, 7);
    expect(box.max.z).toBeCloseTo(-0.005, 7);
    const model = scene.children[0];
    expect(model).toHaveProperty("material.color");
    expect(model).toHaveProperty("material.clearcoat", 1);
    expect(model).toHaveProperty("material.clearcoatRoughness", 0.1);
    expect(model).toHaveProperty("material.roughness", 0.18);
    const length = new DataView(Uint8Array.from(glb).buffer).getUint32(12, true);
    const json: unknown = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + length)));
    expect(json).toHaveProperty(
      "materials.0.pbrMetallicRoughness.baseColorFactor.0",
      expect.closeTo(0.9387, 3),
    );
    const manifest: unknown = JSON.parse(new TextDecoder().decode(files["manifesto.json"]));
    expect(manifest).toMatchObject({
      toothFDI: 11,
      version: "V1",
      colorSRGB: "#f8f6f0",
      design: input.design,
      review: { userConfirmed: true, revisionSha256: confirmedDigest },
      cervical: { method: "estimated-shared-facial-edges", coverage: input.coverage },
      files: {
        "lente-11.stl": { sha256: createHash("sha256").update(stl).digest("hex") },
        "lente-11.glb": { sha256: createHash("sha256").update(glb).digest("hex") },
      },
    });
  });
  it("rejeita autorização antiga depois de trocar a malha, o dente, a cor ou a versão", async (): Promise<void> => {
    const input = fixture();
    const confirmedDigest = await check(input);
    const { mesh } = fixture();
    mesh.positions[19] = 0.5;
    await Promise.all(
      [{ mesh }, { tooth: 21 }, { color: "#ffffff" }, { version: "V2" }].map(
        async (changed): Promise<void> => {
          const response = await prepareReview({
            input: { ...input, ...changed },
            action: { kind: "lab", confirmedDigest },
          });
          expect("error" in response && response.error).toContain("mudou");
        },
      ),
    );
  });
  it("dente sem a cervical conferida continua bloqueado, mesmo com uma autorização antiga em mãos", async (): Promise<void> => {
    const input = fixture();
    const confirmedDigest = await check(input);
    const unchecked = { ...input, tooth: 12 };
    const review = await prepareReview({ input: unchecked, action: { kind: "check" } });
    expect(review).toMatchObject({ bytes: null, digest: null, blocker: NO_CERVICAL_CHECK });
    const lab = await prepareReview({ input: unchecked, action: { kind: "lab", confirmedDigest } });
    expect("error" in lab && lab.error).toBe(NO_CERVICAL_CHECK);
  });
  it("impede liberação de sobreposições, lacunas e avisos, mantendo o STL de revisão", async (): Promise<void> => {
    const input = fixture();
    const c = input.coverage;
    if (c === null) {
      throw new Error("Sem traçado de teste.");
    }
    const confirmedDigest = await check(input);
    const { mesh } = fixture();
    mesh.positions[19] = -0.4;
    expect(closedCrown(mesh)).toBe(true);
    expect(validateDeliveryMesh(mesh)).toContain("Autointerseção");
    await Promise.all(
      [
        { mesh },
        { coverage: null },
        { version: "Rascunho" },
        { coverage: { ...c, perimeterMm: c.perimeterMm + 1 } },
        { coverage: { ...c, worstMm: 2.73 } },
        { coverage: { ...c, gapMm: 0.2 } },
        { coverage: { ...c, upperBoundMm: 0.251 } },
        { warning: "Reforma indisponível" },
      ].map(async (changed): Promise<void> => {
        const trial = { ...input, ...changed };
        const review = await prepareReview({ input: trial, action: { kind: "review" } });
        if ("error" in review) {
          throw new Error(review.error);
        }
        expect(review.digest).toBeNull();
        expect(review.blocker).toMatch(/.+/u);
        expect(review.bytes?.length).toBeGreaterThan(84);
        const blocked = await prepareReview({
          input: trial,
          action: { kind: "lab", confirmedDigest },
        });
        expect(blocked).toHaveProperty("error");
      }),
    );
  });
  it("detecta dobra coplanar e rejeita malhas inválidas e quadros que alteram a escala", async (): Promise<void> => {
    const input = fixture();
    const { mesh } = fixture();
    mesh.positions.set([3, 0, 1], 9);
    expect(closedCrown(mesh)).toBe(true);
    expect(validateDeliveryMesh(mesh)).toContain("sobreposição");
    const broken = fixture().mesh;
    broken.positions.set([0, 0, 0], 3);
    await Promise.all(
      [
        { mesh: broken },
        { mesh: { ...mesh, index: mesh.index.slice(3) } },
        { toArch: new Matrix4().makeScale(1, 1, 2).toArray() },
      ].map(async (changed): Promise<void> => {
        const response = await prepareReview({
          input: { ...input, ...changed },
          action: { kind: "review" },
        });
        expect(response).toHaveProperty("error");
      }),
    );
  });
  it("bloqueia o pacote quando a reimportação une vértices distintos da malha", async (): Promise<void> => {
    const input = fixture();
    input.mesh.positions[19] = 1e-6;
    expect(validateDeliveryMesh(input.mesh)).toBeNull();
    const reply = await prepareReview({ input, action: { kind: "check" } });
    expect("blocker" in reply && reply.blocker).toContain("reabrir o STL");
  });
  it("exige revisão explícita nesta versão e revoga a confirmação ao trocar", async (): Promise<void> => {
    const input = fixture();
    const props = { ...input, toArch: new Matrix4().fromArray(input.toArch) };
    const screen = render(<ReviewDelivery {...props} />);
    expect(screen.getByText("Liberar ao protético")).toBeDisabled();
    fireEvent.click(screen.getByText("Conferir malha"));
    const checkBox = await screen.findByRole("checkbox");
    expect(screen.getByText("Liberar ao protético")).toBeDisabled();
    fireEvent.click(checkBox);
    expect(screen.getByText("Liberar ao protético")).toBeEnabled();
    screen.rerender(<ReviewDelivery {...props} version="V2" />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getByText("Liberar ao protético")).toBeDisabled();
  });
});
