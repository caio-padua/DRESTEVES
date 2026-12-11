import { describe, expect, it } from "vitest";
import { nearestView, RENDER_YAWS, rootWording } from "@/lib/tooth-render";

describe("tooth render views", () => {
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
