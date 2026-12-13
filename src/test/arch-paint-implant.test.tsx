import { describe, expect, it } from "vitest";
import { paintedPhotoVisible } from "@/components/odontogram/ArchPaint";

describe("foto pintada durante o modo de implante", () => {
  it("cede a frente ao 3D somente enquanto o modo de implante estiver ligado", () => {
    expect(paintedPhotoVisible(false, false, null)).toBe(true);
    expect(paintedPhotoVisible(true, false, null)).toBe(false);
    expect(paintedPhotoVisible(false, false, null)).toBe(true);
  });

  it("mantém a foto oculta durante a pintura ou uma escolha manual pelo 3D", () => {
    expect(paintedPhotoVisible(false, true, null)).toBe(false);
    expect(paintedPhotoVisible(false, false, 1)).toBe(false);
  });
});
