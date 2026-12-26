import { describe, expect, it } from "vitest";
import { anteriorGaps } from "../lib/arch-teeth";
import type { ArchSite } from "../lib/arch-teeth";

function site(tooth: number, x: number, y: number): ArchSite {
  return { tooth, position: [x, y, 0], theta: 0, width: 8, volume: 1 };
}

describe("espaço sem dono entre vizinhos anteriores", (): void => {
  it("acusa o par 11/21 quando há um incisivo central sem separar entre eles", (): void => {
    const sites = [site(12, -9.9, -21.8), site(11, -2.2, -25.1), site(21, 11.2, -22.3), site(22, 16, -18.4)];
    expect(anteriorGaps(sites, 1)).toEqual([[11, 21]]);
  });

  it("aceita incisivos centrais encostados, em cima e embaixo", (): void => {
    const upper = [site(12, -10.5, -21.8), site(11, -3.7, -25.1), site(21, 4.9, -25.1), site(22, 11.7, -21.8)];
    const lower = [site(42, -6.3, -21.4), site(41, -1.7, -23.2), site(31, 3.2, -23.1), site(32, 8, -21.5)];
    expect(anteriorGaps([...upper, ...lower], 1)).toEqual([]);
  });

  it("não acusa quando o vizinho não foi identificado", (): void => {
    expect(anteriorGaps([site(11, -4, -25), site(22, 12, -21)], 1)).toEqual([]);
  });
});
