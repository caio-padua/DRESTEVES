import { describe, expect, it } from "vitest";
import { CLINICAL_VIEWS, paintKey } from "@/lib/clinical-views";

describe("clinical views", () => {
  it("has the 7 views the owner chose: front, two 45°, two 90°, both occlusals", () => {
    expect(CLINICAL_VIEWS.map((v) => v.id)).toEqual(["frente", "dir45", "dir90b", "esq45", "esq90b", "sup", "inf"]);
  });
  it("shows the upper occlusal from below and the lower from above, one jaw each", () => {
    const sup = CLINICAL_VIEWS.find((v) => v.id === "sup");
    const inf = CLINICAL_VIEWS.find((v) => v.id === "inf");
    expect(sup?.jaw).toBe("upper");
    expect(inf?.jaw).toBe("lower");
    expect(Math.sign(sup?.pitch ?? 0)).toBe(-Math.sign(inf?.pitch ?? 0));
  });
  it("keys a painted set by colours and missing teeth regardless of order", () => {
    expect(paintKey("x", "Rosa", "BL1", [36, 11])).toBe(paintKey("x", "Rosa", "BL1", [11, 36]));
    expect(paintKey("x", "Rosa", "BL1", [])).not.toBe(paintKey("x", "Rosa", "A2", []));
  });
});

describe("paint request limits", () => {
  it("accepts the description of every one of the 7 views, so painting never stops after the front", async () => {
    const { SCAN_LABEL_MAX } = await import("@/lib/scan-simulation-form");
    for (const v of CLINICAL_VIEWS) { expect(v.prompt.length).toBeLessThanOrEqual(SCAN_LABEL_MAX); }
  });
  it("offers only the two gums the owner chose", async () => {
    const { gumSwatches } = await import("@/lib/scan-simulation");
    expect(gumSwatches.map((g) => g.label)).toEqual(["Rosa intenso", "Rosa claro"]);
  });
});

describe("painted set folder", () => {
  it("keeps each gum, shade and missing-teeth set in its own folder", async () => {
    const { paintFolder } = await import("@/lib/scan-simulation-form");
    expect(paintFolder("Rosa claro", "BL2", "")).toBe("paint/rosa-claro_bl2_completa");
    expect(paintFolder("Rosa intenso", "BL2", "")).not.toBe(paintFolder("Rosa claro", "BL2", ""));
    expect(paintFolder("Rosa claro", "BL2", "11,36")).not.toBe(paintFolder("Rosa claro", "BL2", ""));
  });
});
