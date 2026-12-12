import { describe, expect, it } from "vitest";
import { Object3D } from "three";
import { hierarchyVisible } from "@/lib/scan-capture";

describe("captura da segmentação", () => {
  it("não inclui uma arcada escondida por qualquer grupo pai", () => {
    const jaw = new Object3D();
    const mesh = new Object3D();
    jaw.add(mesh);
    expect(hierarchyVisible(mesh)).toBe(true);
    jaw.visible = false;
    expect(hierarchyVisible(mesh)).toBe(false);
  });

  it("aceita a arcada quando toda a hierarquia está visível", () => {
    const root = new Object3D();
    const jaw = new Object3D();
    const mesh = new Object3D();
    root.add(jaw);
    jaw.add(mesh);
    expect(hierarchyVisible(mesh)).toBe(true);
  });
});
