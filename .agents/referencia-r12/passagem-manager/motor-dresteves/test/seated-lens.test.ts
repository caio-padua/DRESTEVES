import { describe, expect, it } from "vitest";
import { benchLimits, proveFit } from "../lib/lens-fit";
import type { LensFit } from "../lib/lens-fit";
import { firstHit, nearest, surfaceTree } from "../lib/mesh-query";
import { seatLens, toothSurfaces } from "../lib/seated-lens";
import type { SeatedLens, ToothSurfaces } from "../lib/seated-lens";
import type { ToothFrame } from "../lib/tooth-reconstruction";

// Dente inventado: uma saliência lisa de 8 × 9 mm sobre uma gengiva plana, voltada para +y. Não é paciente.
const frame: ToothFrame = { origin: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const profile = { cementMm: 0.05, edgeCementMm: 0.01, edgeBandMm: 0.6 };
const recipe = { cervicalMm: 0.3, middleMm: 0.5, incisalMm: 0.6 };

function bump(x: number, z: number): number {
  return 3 * Math.max(0, 1 - (x / 4) ** 2 - ((z - 4.5) / 4.5) ** 2);
}

type Scan = { positions: Float32Array; faceTooth: Uint8Array };
type Case = { lens: SeatedLens; surfaces: ToothSurfaces };

function invented(hole: boolean): Scan {
  const step = 0.2;
  const soup: Array<number> = [];
  const labels: Array<number> = [];
  for (let x = -8; x < 8 - 1e-9; x += step) {
    for (let z = -4; z < 12 - 1e-9; z += step) {
      const corner = (dx: number, dz: number): [number, number, number] => [x + dx, bump(x + dx, z + dz), z + dz];
      const cx = x + step / 2, cz = z + step / 2;
      if (hole && Math.abs(cx) < 0.3 && Math.abs(cz - 4.5) < 0.3) { continue; }
      const label = bump(cx, cz) > 0 ? 11 : 0;
      soup.push(...corner(0, 0), ...corner(0, step), ...corner(step, 0), ...corner(step, 0), ...corner(0, step), ...corner(step, step));
      labels.push(label, label);
    }
  }
  return { positions: Float32Array.from(soup), faceTooth: Uint8Array.from(labels) };
}

function build(hole: boolean): Case {
  const scan = invented(hole);
  const surfaces = toothSurfaces(scan.positions, scan.faceTooth, 11);
  if (surfaces === null) { throw new Error("dente inventado sem faces"); }
  const result = seatLens(surfaces, frame, profile, recipe);
  if (!result.ok) { throw new Error(result.reason); }
  return { lens: result.lens, surfaces };
}

function openEdges(lens: SeatedLens): number {
  const uses = new Map<string, number>();
  const { index } = lens.mesh;
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = index[i + k] ?? 0, b = index[i + ((k + 1) % 3)] ?? 0;
      const key = `${String(Math.min(a, b))}:${String(Math.max(a, b))}`;
      uses.set(key, (uses.get(key) ?? 0) + (a < b ? 1 : -1));
    }
  }
  return [...uses.values()].filter((n): boolean => n !== 0).length;
}

describe("régua de superfície", (): void => {
  const tree = surfaceTree([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  it("mede a distância com o lado em que o ponto está", (): void => {
    expect(nearest(tree, 0.2, 0.2, 0.5).signed).toBeCloseTo(0.5, 9);
    expect(nearest(tree, 0.2, 0.2, -0.5).signed).toBeCloseTo(-0.5, 9);
    expect(nearest(tree, 2, 0, 0).distance).toBeCloseTo(1, 9);
  });
  it("acha a primeira batida do raio e ignora o que passa por fora", (): void => {
    expect(firstHit(tree, [0.2, 0.2, 3], [0, 0, -1])?.t).toBeCloseTo(3, 9);
    expect(firstHit(tree, [2, 2, 3], [0, 0, -1])).toBeNull();
  });
});

describe("lente assentada com espaço de cimento", (): void => {
  const { lens, surfaces } = build(false);
  const fit = proveFit(lens, surfaces, benchLimits, profile.edgeBandMm);

  it("entrega uma peça fechada, com a face externa para fora", (): void => {
    expect(openEdges(lens)).toBe(0);
    expect(lens.outerFaces).toBeGreaterThan(500);
    expect(lens.bridged).toBe(0);
  });
  it("deixa a folga pedida de 0,05 mm no miolo e nunca toca o dente", (): void => {
    expect(fit.cement.p50Mm).toBeGreaterThan(0.045);
    expect(fit.cement.p50Mm).toBeLessThan(0.056);
    expect(fit.cement.p5Mm).toBeGreaterThan(0.04);
    expect(fit.cement.worstInterferenceMm).toBe(0);
    expect(fit.cement.verdict).toBe("ENCAIXA");
  });
  it("entra pelo eixo sem prender", (): void => {
    expect(fit.entry.retentionMm2).toBe(0);
    expect(fit.entry.verdict).toBe("ENCAIXA");
  });
  it("mantém a borda sobre o próprio dente, afastada da gengiva", (): void => {
    expect(fit.edge.offTooth).toBe(0);
    expect(fit.edge.openingP95Mm).toBeLessThan(0.05);
  });
  it("respeita a receita de 0,3 a 0,6 mm", (): void => {
    expect(fit.thicknessP5Mm).toBeGreaterThan(0.28);
    expect(fit.thicknessP50Mm).toBeGreaterThan(0.35);
    expect(fit.thicknessP50Mm).toBeLessThan(0.62);
  });
  it("faz a ponte sobre um furo do escaneamento sem tocar o dente e conta os pontos", (): void => {
    const holed = build(true);
    expect(holed.lens.bridged).toBeGreaterThan(0);
    expect(openEdges(holed.lens)).toBe(0);
    expect(proveFit(holed.lens, holed.surfaces, benchLimits, profile.edgeBandMm).cement.worstInterferenceMm).toBe(0);
  });
  it("nunca aprova uma lente de outro dente nem um perfil sem limites válidos", (): void => {
    expect((): LensFit => proveFit({ ...lens, tooth: 21 }, surfaces, benchLimits, profile.edgeBandMm)).toThrow("dentes diferentes");
    expect((): LensFit => proveFit(lens, surfaces, { ...benchLimits, cementMaxMm: Number.NaN }, profile.edgeBandMm)).toThrow("limites ausentes ou inválidos");
  });

  it("recusa folga da borda maior que a do miolo e espessura fora de 0,2 a 1,2 mm", (): void => {
    expect(seatLens(surfaces, frame, { ...profile, edgeCementMm: 0.2 }, recipe).ok).toBe(false);
    expect(seatLens(surfaces, frame, profile, { ...recipe, incisalMm: 1.5 }).ok).toBe(false);
  });
});
