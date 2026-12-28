import { describe, expect, it } from "vitest";
import { PAINT_SIZE } from "@/lib/paint-frame";
import { doubtfulTeeth, paintDoubt, projectPaint, rasterFaceIds } from "@/lib/painted-tissue";

// Placa inventada: dois triângulos formando um quadrado de 20 mm de frente para a câmera. Nenhuma geometria de paciente.
const square = new Float32Array([-10, -10, 0, 10, -10, 0, 10, 10, 0, -10, -10, 0, 10, 10, 0, -10, 10, 0]);
// Câmera ortográfica: x e y de -10..10 ocupam o quadro; z maior fica mais perto.
const mvp = [0.1, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, -0.01, 0, 0, 0, 0, 1];
const camera = { width: 1536, height: 1024, upper: mvp };

function picture(colour: (x: number, y: number) => [number, number, number]): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(PAINT_SIZE.width * PAINT_SIZE.height * 4);
  for (let y = 0; y < PAINT_SIZE.height; y += 1) {
    for (let x = 0; x < PAINT_SIZE.width; x += 1) {
      const [r, g, b] = colour(x, y);
      pixels.set([r, g, b, 255], (y * PAINT_SIZE.width + x) * 4);
    }
  }
  return pixels;
}
const pink: [number, number, number] = [208, 107, 124];
const enamel: [number, number, number] = [247, 244, 236];

describe("pintura salva levada aos triângulos", () => {
  it("cada pixel enxerga o triângulo da frente, com as linhas contadas de cima", () => {
    const behind = square.map((v, i) => (i % 3 === 2 ? -5 : v));
    const ids = rasterFaceIds([{ positions: behind, mvp, offset: 100 }, { positions: square, mvp, offset: 0 }], 40, 40);
    // O triângulo 0 tem o canto de baixo à direita; o 1, o de cima à esquerda. Nada do plano de trás aparece.
    expect(ids[39 * 40 + 39]).toBe(1);
    expect(ids[0]).toBe(2);
    expect([...ids].every((id) => id === 1 || id === 2)).toBe(true);
  });
  it("triângulo pintado de rosa vira gengiva, o pintado na cor do esmalte vira o dente do motor", () => {
    // Na foto, a diagonal separa: abaixo-direita (triângulo 0) rosa; acima-esquerda (triângulo 1) esmalte.
    const pixels = picture((x, y) => (x / PAINT_SIZE.width > 1 - y / PAINT_SIZE.height ? pink : enamel));
    const out = projectPaint({ upper: { positions: square, auto: Uint8Array.of(0, 11) } }, [{ pixels, camera }], "#f7f4ec");
    expect([...(out.upper?.marks ?? [])]).toEqual([1, 11]);
    expect(out.upper).toMatchObject({ faces: 2, voted: 2, unvoted: 0, gum: 1 });
  });
  it("sem câmera para a arcada, nenhum triângulo recebe voto", () => {
    const out = projectPaint({ lower: { positions: square, auto: Uint8Array.of(0, 41) } }, [{ pixels: picture(() => pink), camera }], "#f7f4ec");
    expect(out.lower).toMatchObject({ voted: 0, unvoted: 2 });
  });
  it("pintura e geometria discordando viram faixa INCERTA, contada por dente", () => {
    // Motor: triângulo 0 é dente 11, triângulo 1 é gengiva. Pintura: o contrário.
    const doubt = paintDoubt(square, Uint8Array.of(11, 0), Uint8Array.of(1, 11));
    expect([...doubt.uncertain]).toEqual([1, 1]);
    expect(doubt.areaMm2).toBeCloseTo(400, 3);
    expect(doubt.teeth).toEqual([{ tooth: 11, paintOnlyMm2: 200, geometryOnlyMm2: 200 }]);
    expect(doubtfulTeeth(doubt)).toEqual([11]);
  });
  it("triângulo sem voto e triângulo em que as duas concordam não entram na faixa", () => {
    const doubt = paintDoubt(square, Uint8Array.of(11, 0), Uint8Array.of(0, 1));
    expect(doubt.faces).toBe(0);
    expect(doubtfulTeeth(doubt)).toEqual([]);
  });
});

describe("vizinhança e conjunto salvo", () => {
  it("triângulo sem voto herda a pintura do vizinho; região inteira sem vista continua sem voto", async () => {
    const { fillUnvoted } = await import("@/lib/painted-tissue");
    const far = square.map((v, i) => (i % 3 === 0 ? v + 500 : v));
    const positions = new Float32Array([...square, ...far]);
    const marks = Uint8Array.of(11, 0, 0, 0);
    expect(fillUnvoted(positions, marks)).toBe(1);
    expect([...marks]).toEqual([11, 11, 0, 0]);
  });
  it("lê as cores do conjunto pelo nome da pasta e recusa pasta desconhecida", async () => {
    const { paintSetOf } = await import("@/lib/painted-arch");
    expect(paintSetOf("cam-rosa-claro_bl2_completa")).toEqual({ gum: "Rosa claro", tooth: "BL2", gumColor: "#e8a9b2", toothColor: "#f2ead8", missing: "" });
    expect(paintSetOf("cam-rosa-intenso_a1_11-21")?.missing).toBe("11,21");
    expect(paintSetOf("rosa-claro_bl2_completa")).toBeNull();
    expect(paintSetOf("cam-rosa-claro_bl2_../x")).toBeNull();
  });
});

describe("limpeza do salpico da pintura", () => {
  // Faixa inventada de 12 quadrados de 1 mm (dois triângulos cada), em linha.
  const strip = Float32Array.from(Array.from({ length: 12 }, (_, i) => [i, 0, 0, i + 1, 0, 0, i + 1, 1, 0, i, 0, 0, i + 1, 1, 0, i, 1, 0]).flat());
  it("ilha de gengiva de 1 mm² cercada de dente vira dente; a divisa grande não se move", async () => {
    const { cleanSpeckle } = await import("@/lib/painted-tissue");
    const marks = Uint8Array.from({ length: 24 }, (_, f) => (f < 8 ? 1 : 11));
    marks[16] = 1; marks[17] = 1;
    expect(cleanSpeckle(strip, marks)).toBe(2);
    expect([...marks]).toEqual(Array.from({ length: 24 }, (_, f) => (f < 8 ? 1 : 11)));
  });
  it("ilha encostada em triângulo sem voto não é mexida", async () => {
    const { cleanSpeckle } = await import("@/lib/painted-tissue");
    const marks = Uint8Array.from({ length: 24 }, () => 11);
    marks[16] = 1; marks[17] = 1; marks[19] = 0;
    expect(cleanSpeckle(strip, marks)).toBe(0);
  });
});
