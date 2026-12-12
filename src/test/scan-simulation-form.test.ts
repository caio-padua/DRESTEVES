import { describe, expect, it } from "vitest";
import { scanSimulationForm, scanSimulationPrompt } from "@/lib/scan-simulation-form";

function form(withMask = true): FormData {
  const data = new FormData();
  data.set("token", "a".repeat(64));
  data.set("photo", new File([new Uint8Array([1])], "arcada.png", { type: "image/png" }));
  if (withMask) { data.set("segmentation", new File([new Uint8Array([1])], "dent es.png", { type: "image/png" })); }
  data.set("gumColor", "#e8a9b2");
  data.set("toothColor", "#f7f4ec");
  data.set("gumName", "Rosa claro");
  data.set("toothName", "BL1");
  data.set("view", "frontal");
  data.set("missing", "");
  data.set("viewId", "frontal");
  return data;
}

describe("segmentação obrigatória antes da pintura", () => {
  it("aceita a foto acompanhada do mapa por dente", () => {
    const parsed = scanSimulationForm.parse(form());
    expect(parsed.segmentation.name).toBe("dent es.png");
  });

  it("recusa pintar sem a delimitação dos dentes", () => {
    expect(() => scanSimulationForm.parse(form(false))).toThrow();
  });

  it("ordena preservar margem gengival e contatos de cada dente", () => {
    const prompt = scanSimulationPrompt({ gumColor: "#e8a9b2", toothColor: "#f7f4ec", gumName: "Rosa claro", toothName: "BL1", view: "frontal", missing: "" });
    expect(prompt).toContain("second input image is the mandatory per-tooth segmentation map");
    expect(prompt).toContain("gingival margin and mesial/distal contacts");
  });
});
