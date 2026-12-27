import { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { JawScan } from "@/components/odontogram/real-tooth";
import {
  confirmsImplant,
  readDraft,
  writeDraft,
  draftVersion,
  pieces,
  available,
  defaultPiece,
} from "@/components/odontogram/piece-state";
import type { Draft } from "@/components/odontogram/piece-state";
import { BASE_REFORM } from "@/lib/veneer-reform";
import { loadDesignedLens } from "@/components/odontogram/reformed-lens";
import { crownSize } from "@/lib/implants";
import { inspectLabels, rehabilitationSites } from "@/lib/arch-compiler";
import type { FitPlan } from "@/lib/fit-planning";

function blankScan(): JawScan {
  return {
    jaw: "upper",
    geometry: new BufferGeometry(),
    bodies: new Map(),
    seg: {
      labels: new Uint8Array(),
      faceTooth: new Uint8Array(),
      sites: [],
      missing: [],
      stages: [],
      audit: { score: 94, approved: true, issues: [] },
    },
  };
}

describe("Área de projeto por exame", (): void => {
  it("mantém a janela de 700 ms da revisão 9cbed11 para o mesmo dente", (): void => {
    const tap = { id: 11, at: 10, scan: blankScan() };
    expect(confirmsImplant(tap, { ...tap, at: 610 })).toBe(true);
    expect(confirmsImplant(tap, { ...tap, at: 709 })).toBe(true);
    expect(confirmsImplant(tap, { ...tap, at: 710 })).toBe(false);
    expect(confirmsImplant(tap, { ...tap, at: 9 })).toBe(false);
  });

  it("não soma cliques de dentes diferentes nem de dois exames do mesmo FDI", (): void => {
    const tap = { id: 11, at: 10, scan: blankScan() };
    expect(confirmsImplant(null, tap)).toBe(false);
    expect(confirmsImplant(tap, { ...tap, id: 12, at: 150 })).toBe(false);
    expect(confirmsImplant(tap, { ...tap, scan: blankScan(), at: 150 })).toBe(false);
  });

  it("permite as sete vistas sem oferecer lente em espaço sem dente", (): void => {
    expect(pieces).toHaveLength(7);
    expect(pieces.filter(([p]): boolean => available(p, false)).map(([p]): string => p)).toEqual([
      "fixture",
      "assembly",
      "proposal",
    ]);
    expect(defaultPiece(false, undefined, false)).toBe("proposal");
    expect(defaultPiece(false, false, true)).toBe("fixture");
    expect(defaultPiece(true, true, false)).toBe("assembly");
    expect(defaultPiece(true, undefined, true)).toBe("layered");
    expect(defaultPiece(true, undefined, false)).toBe("root");
  });
  it("isola FDI, perfil e exame e conserva o retrato anterior", (): void => {
    const scan = blankScan();
    const current: Draft = {
      design: { ...BASE_REFORM, mode: "repair", strength: 100 },
      versions: [BASE_REFORM],
    };
    const first = writeDraft({}, scan, 11, "porcelana", current);
    const second = writeDraft(first, scan, 11, "porcelana", {
      ...current,
      versions: [...current.versions, current.design],
    });
    expect(draftVersion(readDraft(first, scan, 11, "porcelana"))).toBe("Rascunho");
    expect(draftVersion(readDraft(second, scan, 11, "porcelana"))).toBe("V2");
    expect(readDraft(second, scan, 11, "ultrafina").versions).toHaveLength(0);
    expect(readDraft(second, scan, 21, "porcelana").versions).toHaveLength(0);
    expect(readDraft(second, blankScan(), 11, "porcelana").versions).toHaveLength(0);
    expect(draftVersion({ ...current, design: BASE_REFORM })).toBe("V1");
  });
  it("deduplica a mesma solicitação e descarta o resultado indisponível", async (): Promise<void> => {
    const scan = blankScan();
    const pending = loadDesignedLens(scan, 11, 0.4);
    expect(loadDesignedLens(scan, 11, 0.4, { ...BASE_REFORM })).toBe(pending);
    expect(loadDesignedLens(scan, 11, 0.2)).not.toBe(pending);
    expect(loadDesignedLens(scan, 11, 0.4, { ...BASE_REFORM, contour: "round" })).not.toBe(pending);
    expect(loadDesignedLens(blankScan(), 11, 0.4)).not.toBe(pending);
    const plan: FitPlan = { clinicReference: "Clínica A", settings: { cementMm: 0.08, contactMm: 0.1, origin: "prescribed" } };
    const configured = loadDesignedLens(scan, 11, 0.4, BASE_REFORM, plan);
    expect(loadDesignedLens(scan, 11, 0.4, BASE_REFORM, plan)).toBe(configured);
    expect(loadDesignedLens(scan, 11, 0.4, BASE_REFORM, { ...plan, settings: { ...plan.settings, cementMm: 0.09 } })).not.toBe(configured);
    expect(loadDesignedLens(scan, 11, 0.4, BASE_REFORM, { ...plan, settings: { ...plan.settings, contactMm: 0.2 } })).not.toBe(configured);
    expect(loadDesignedLens(scan, 11, 0.4, BASE_REFORM, { ...plan, clinicReference: "Clínica B" })).not.toBe(configured);
    expect(await pending).toBeNull();
    expect(loadDesignedLens(scan, 11, 0.4)).not.toBe(pending);
  });
  it("uma nota de 94 não libera uma segmentação suspeita", (): void => {
    const { audit } = blankScan().seg;
    expect(inspectLabels(audit, new Map())).toBe(audit);
    const revised = inspectLabels(
      audit,
      new Map([[26, { markers: [], margin: [], signals: [], reviewLabel: true }]]),
    );
    expect(revised.approved).toBe(false);
    expect(revised.issues.join(" ")).toContain("26");
    expect(audit.approved).toBe(true);
  });
});

it("duas ausências não recebem o mesmo centro de rebordo", (): void => {
  const s = blankScan().seg;
  s.labels = Uint8Array.of(1);
  const w = [11, 12, 13, 14].map((i): number => crownSize(i).width);
  const a = 0.5 * (w[0] ?? 0) + 0.5 * (w[1] ?? 0);
  const b = a + 0.5 * (w[1] ?? 0) + 0.5 * (w[2] ?? 0);
  const c = b + 0.5 * (w[2] ?? 0) + 0.5 * (w[3] ?? 0);
  s.sites.push(
    { tooth: 11, position: [0, 0, 0], theta: 0, width: w[0] ?? 0, volume: 1 },
    { tooth: 14, position: [c, 0, 0], theta: 0, width: w[3] ?? 0, volume: 1 },
  );
  s.missing.push(12, 13);
  const slots = rehabilitationSites("upper", s, Float32Array.of((a + b) / 2, 0, 0));
  const first = slots.find((x): boolean => x.tooth === 12);
  const next = slots.find((x): boolean => x.tooth === 13);
  expect(first?.source).toBe("unlocated");
  expect(next?.source).toBe("unlocated");
  s.labels = Uint8Array.of(1, 1);
  const two = rehabilitationSites("upper", s, Float32Array.of(b, 0, 0, a, 0, 0));
  expect(two.find((x): boolean => x.tooth === 12)?.origin?.[0]).toBeCloseTo(a);
  expect(two.find((x): boolean => x.tooth === 13)?.origin?.[0]).toBeCloseTo(b);
});
