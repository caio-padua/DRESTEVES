import { describe, expect, it } from "vitest";
import { nearestView, RENDER_YAWS, rootWording, toothViewPlanKey } from "@/lib/tooth-render";

describe("tooth render views", () => {
  it("uma imagem antiga não cobre um implante ou uma lente diferente", () => {
    const original = toothViewPlanKey(11, false, false);
    const implant = { type: "conico", material: "ti4", crown: true };
    const implanted = toothViewPlanKey(11, false, false, implant);
    expect(implanted).not.toBe(original);
    expect(toothViewPlanKey(11, false, false, null, "ultrafina")).not.toBe(original);
    expect(toothViewPlanKey(11, false, true, implant)).not.toBe(implanted);
    expect(toothViewPlanKey(11, false, false, { ...implant, crown: false })).not.toBe(implanted);
    expect(toothViewPlanKey(11, false, false, { ...implant, material: "zirconia" })).not.toBe(implanted);
    expect(toothViewPlanKey(11, false, false, { ...implant, type: "cilindrico" })).not.toBe(implanted);
  });
  it("has one subdivision every 90 degrees (8 views)", () => { expect(RENDER_YAWS).toHaveLength(8); });
  it("picks the closest view, wrapping around", () => {
    expect(nearestView(20)).toBe(0);
    expect(nearestView(30)).toBe(1);
    expect(nearestView(350)).toBe(0);
    expect(nearestView(-50)).toBe(7);
    expect(nearestView(540)).toBe(4);
  });
  it("describes three roots on upper molars and two on lower molars", () => {
    expect(rootWording(16)).toContain("three");
    expect(rootWording(36)).toContain("two");
    expect(rootWording(11)).toContain("single");
  });
});

describe("isolated tooth views chosen by the owner", () => {
  it("has 10 views: 8 around every 45°, crown top and root tip", async () => {
    const { TOOTH_VIEWS, nearestToothView } = await import("@/lib/tooth-render");
    expect(TOOTH_VIEWS).toHaveLength(10);
    expect(TOOTH_VIEWS.slice(0, 8).map((v) => v.yaw)).toEqual([0, 45, 90, 135, 180, 225, 270, 315]);
    expect(TOOTH_VIEWS[8]?.label).toBe("Topo da coroa");
    expect(TOOTH_VIEWS[9]?.label).toBe("Ponta da raiz");
    expect(nearestToothView(10, 70)).toBe(8);
    expect(nearestToothView(10, -70)).toBe(9);
    expect(nearestToothView(90, 0)).toBe(2);
  });
  it("renders the tooth in pearl white and shows the red canal only when asked", async () => {
    const { toothRenderPrompt } = await import("@/lib/tooth-render");
    expect(toothRenderPrompt(16, false)).toContain("pearl-white");
    expect(toothRenderPrompt(16, false)).not.toContain("red root canals");
    expect(toothRenderPrompt(16, true)).toContain("red root canals");
  });
  it("limpa falhas do STL sem trocar a coroa real por um dente genérico", async () => {
    const { toothRenderPrompt } = await import("@/lib/tooth-render");
    const prompt = toothRenderPrompt(16, false);
    expect(prompt).toContain("remove only STL scan holes");
    expect(prompt).toContain("Do not substitute a generic stock crown");
  });
});
