import { describe, expect, it } from "vitest";
import { settleIslands } from "@/lib/painted-tissue";
import { GINGIVA } from "@/lib/scan-marking";

// A flat sheet of 8 by 8 squares, two triangles each, one millimetre per square.
const SIZE = 8;
function sheet(): Float32Array {
  const points: Array<number> = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) { points.push(x, y, 0, x + 1, y, 0, x + 1, y + 1, 0, x, y, 0, x + 1, y + 1, 0, x, y + 1, 0); }
  }
  return Float32Array.from(points);
}
const square = (x: number, y: number): [number, number] => [(y * SIZE + x) * 2, (y * SIZE + x) * 2 + 1];

describe("ilhas depois que a pintura refina as coroas do motor", () => {
  it("dente que não encosta em coroa do motor volta a ser gengiva", () => {
    const marks = new Uint8Array(SIZE * SIZE * 2).fill(GINGIVA);
    const crown = new Uint8Array(marks.length);
    for (const f of [...square(1, 1), ...square(2, 1)]) { marks[f] = 11; crown[f] = 1; }
    for (const f of square(6, 6)) { marks[f] = 11; }
    settleIslands(sheet(), marks, crown, 30);
    expect(marks[square(6, 6)[0]]).toBe(GINGIVA);
    expect(marks[square(1, 1)[0]]).toBe(11);
  });

  it("gengiva pequena fechada dentro de dente vira dente; a gengiva grande fica", () => {
    const marks = new Uint8Array(SIZE * SIZE * 2).fill(GINGIVA);
    const crown = new Uint8Array(marks.length);
    for (let y = 1; y <= 5; y += 1) { for (let x = 1; x <= 5; x += 1) { for (const f of square(x, y)) { marks[f] = 11; crown[f] = 1; } } }
    for (const f of square(3, 3)) { marks[f] = GINGIVA; crown[f] = 0; }
    settleIslands(sheet(), marks, crown, 30);
    expect(marks[square(3, 3)[0]]).toBe(11);
    expect(marks[square(0, 0)[0]]).toBe(GINGIVA);
  });
});

describe("cervical exposta só onde é cervical", () => {
  it("cervical solta no meio da coroa volta a esmalte; a faixa junto da gengiva fica", async () => {
    const { settleCervical } = await import("@/lib/painted-tissue");
    const marks = new Uint8Array(SIZE * SIZE * 2).fill(11);
    for (let x = 0; x < SIZE; x += 1) { for (const f of square(x, 0)) { marks[f] = GINGIVA; } for (const f of square(x, 1)) { marks[f] = 111; } }
    for (const f of square(4, 6)) { marks[f] = 111; }
    settleCervical(sheet(), marks, 0.8);
    expect(marks[square(4, 6)[0]]).toBe(11);
    expect(marks[square(3, 1)[0]]).toBe(111);
  });
});
