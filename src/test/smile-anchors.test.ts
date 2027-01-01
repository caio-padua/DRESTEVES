import { describe, expect, it } from "vitest";
import { marksFromAnswer } from "@/lib/smile-anchors";

describe("pontos da foto", () => {
  it("só aceita ponto visível dentro da imagem", () => {
    const points = { nariz: { x: 0.5, y: 0.3, visible: true }, filtro: { x: 1.2, y: 0.4, visible: true }, queixo_direito: { x: 0.2, y: 0.8, visible: false } };
    expect(marksFromAnswer(JSON.stringify(points))).toEqual({ nariz: { x: 0.5, y: 0.3 } });
  });
  it("recusa resposta incompleta ou inválida", () => {
    expect(marksFromAnswer("texto livre")).toBeNull();
    expect(marksFromAnswer('{"nariz":{"x":0.5,"y":0.3}}')).toBeNull();
  });
});
