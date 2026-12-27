import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { compileScan } from "../lib/arch-compiler";
import type { ArchCompilation, ScanJob } from "../lib/arch-compiler";
import { benchLimits, seatProven } from "../lib/lens-fit";
import type { LensFit } from "../lib/lens-fit";
import { nearest, surfaceTree } from "../lib/mesh-query";
import type { SimJaw } from "../lib/scan-simulation";
import { toothSurfaces } from "../lib/seated-lens";
import type { SeatedLens } from "../lib/seated-lens";
import { signedVolume, toLocal } from "../lib/tooth-reconstruction";
import type { ToothSolid } from "../lib/tooth-reconstruction";
import { measureMeshMargin } from "../lib/veneer-coverage";
import { distances, frameMatrix, load, openEdges, round, soup, spread } from "./support/real-scan";
import type { Loaded, Spread } from "./support/real-scan";
import { referenceMarks } from "./support/reference-scan";
import { cleanFaceIndices } from "../lib/scan-inspection";

// Vistoria da lente assentada (com espaço de cimento) no escaneamento real.
// PAXMIND_SCAN_DIR aponta para a pasta com upper.stl e lower.stl; PAXMIND_LENTE_OUT recebe resultado.json e um STL por lente.
// Nenhum arquivo de paciente fica no repositório.
const scanDir = process.env["PAXMIND_SCAN_DIR"];
const outDir = process.env["PAXMIND_LENTE_OUT"];
const referenceDir = process.env["PAXMIND_SPLIT_DIR"];
const revision = process.env["PAXMIND_REVISION"] ?? "não informada";

// Perfil e receita de exemplo de bancada, os mesmos da comparação de 27/12/2026. Sem aval clínico.
const profile = { cementMm: 0.05, edgeCementMm: 0.01, edgeBandMm: 0.6 };
const recipe = { cervicalMm: 0.3, middleMm: 0.5, incisalMm: 0.6 };
const order: ReadonlyArray<number> = [15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35];

type Row = {
  dente: number;
  construida: boolean;
  motivo: string | null;
  fechada: boolean | null;
  volumeMm3: number | null;
  areaMm2: number | null;
  inclinacaoGraus: number | null;
  pontes: number | null;
  recuados: number | null;
  elevados: number | null;
  interna: Spread | null;
  prova: LensFit | null;
  margem: { dentro: number; amostras: number; piorMm: number; completa: boolean } | null;
  segundos: number;
};
type Built = { tooth: number; lens: SeatedLens };

function binaryStl(lens: SeatedLens): Buffer {
  const { positions, index } = lens.mesh;
  const faces = index.length / 3;
  const out = Buffer.alloc(84 + faces * 50);
  out.write(`PAX lente assentada ${String(lens.tooth)}`, 0, "latin1");
  out.writeUInt32LE(faces, 80);
  for (let f = 0; f < faces; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      const v = (index[f * 3 + k] ?? 0) * 3;
      for (let axis = 0; axis < 3; axis += 1) { out.writeFloatLE(positions[v + axis] ?? 0, 84 + f * 50 + 12 + k * 12 + axis * 4); }
    }
  }
  return out;
}

function ownTriangles(scan: Loaded, compiled: ArchCompilation, tooth: number): Float32Array {
  const faces = compiled.parts.find((part): boolean => part.label === tooth)?.faces ?? [];
  const out = new Float32Array(faces.length * 9);
  faces.forEach((face, i): void => {
    out.set(scan.positions.subarray(face * 9, face * 9 + 9), i * 9);
  });
  return out;
}

function row(scan: Loaded, compiled: ArchCompilation, solid: ToothSolid, built: Array<Built>): Row {
  const started = performance.now();
  const base: Row = {
    dente: solid.tooth, construida: false, motivo: null, fechada: null, volumeMm3: null, areaMm2: null, inclinacaoGraus: null,
    pontes: null, recuados: null, elevados: null, interna: null, prova: null, margem: null, segundos: 0,
  };
  const surfaces = toothSurfaces(scan.positions, compiled.seg.faceTooth, solid.tooth);
  if (surfaces === null) { return { ...base, motivo: "Dente com poucas faces na separação." }; }
  const result = seatProven(surfaces, solid.frame, profile, recipe, benchLimits);
  if (!result.ok) { return { ...base, motivo: result.reason, segundos: round((performance.now() - started) / 1000, 1) }; }
  const { lens, fit } = result.proven;
  built.push({ tooth: solid.tooth, lens });
  // Régua independente: os vértices da face interna contra os triângulos originais do dente, por força bruta.
  const inner = lens.mesh.positions.subarray(0, lens.mesh.positions.length / 2);
  const inspection = compiled.inspections.get(solid.tooth);
  const local = { positions: toLocal(lens.mesh.positions, solid.frame), index: lens.mesh.index };
  const cover = inspection === undefined ? null : measureMeshMargin(inspection.margin, local, frameMatrix(solid.frame), inspection.marginBreaks);
  return {
    ...base,
    construida: true,
    fechada: openEdges(lens.mesh) === 0,
    volumeMm3: round(signedVolume(lens.mesh), 2),
    areaMm2: round(lens.areaMm2, 1),
    inclinacaoGraus: round(lens.tiltDeg, 1),
    pontes: lens.bridged,
    recuados: lens.retreated,
    elevados: lens.lifted,
    interna: spread(distances(inner, ownTriangles(scan, compiled, solid.tooth))),
    prova: fit,
    margem: cover === null ? null : { dentro: cover.within, amostras: cover.sampled, piorMm: round(cover.worstMm, 2), completa: cover.complete },
    segundos: round((performance.now() - started) / 1000, 1),
  };
}

// Menor distância entre duas lentes vizinhas, dos vértices de uma à superfície da outra.
function clearance(a: SeatedLens, b: SeatedLens): number {
  const tree = surfaceTree(soup(b.mesh));
  let best = Infinity;
  for (let i = 0; i < a.mesh.positions.length; i += 3) {
    best = Math.min(best, nearest(tree, a.mesh.positions[i] ?? 0, a.mesh.positions[i + 1] ?? 0, a.mesh.positions[i + 2] ?? 0).distance);
  }
  return best;
}

describe("vistoria da lente assentada no escaneamento real", (): void => {
  if (scanDir === undefined) {
    it.skip("defina PAXMIND_SCAN_DIR para rodar em upper.stl e lower.stl");
    return;
  }
  it("assenta a lente nos 20 dentes, prova o encaixe e grava as medidas", { timeout: 1_800_000 }, (): void => {
    const rows: Array<Row> = [];
    const neighbours: Array<{ dentes: [number, number]; folgaMm: number }> = [];
    const arcadas: Array<{ arcada: SimJaw; sha256: string; triangulos: number }> = [];
    const jaws: ReadonlyArray<SimJaw> = ["upper", "lower"];
    for (const jaw of jaws) {
      const scan = load(scanDir, jaw);
      const reviewed = referenceDir === undefined ? undefined : referenceMarks(readFileSync(path.join(referenceDir, jaw, "separacao-claude.json"), "utf8"), scan.sha256, scan.positions.length / 9, jaw);
      const job: ScanJob = { positions: scan.positions, normals: scan.normals, jaw, gumLine: 0.45 };
      if (reviewed !== undefined) { job.reviewed = reviewed; }
      const compiled = compileScan(job);
      if (reviewed !== undefined) {
        for (const face of cleanFaceIndices(scan.positions)) {
          expect(compiled.seg.faceTooth[face]).toBe(reviewed[face] === 1 ? 0 : reviewed[face]);
        }
      }
      if (outDir !== undefined) {
        mkdirSync(outDir, { recursive: true });
        writeFileSync(path.join(outDir, `${jaw}-labels.bin`), compiled.seg.faceTooth);
      }
      arcadas.push({ arcada: jaw, sha256: scan.sha256, triangulos: scan.positions.length / 9 });
      const built: Array<Built> = [];
      for (const tooth of order) {
        const solid = compiled.solids.get(tooth);
        if (solid === undefined) {
          if ((jaw === "upper" && tooth < 30) || (jaw === "lower" && tooth > 30)) {
            rows.push({ dente: tooth, construida: false, motivo: "Dente não presente na separação.", fechada: null, volumeMm3: null, areaMm2: null, inclinacaoGraus: null, pontes: null, recuados: null, elevados: null, interna: null, prova: null, margem: null, segundos: 0 });
          }
          continue;
        }
        const result = row(scan, compiled, solid, built);
        rows.push(result);
        const lens = built.at(-1);
        if (outDir !== undefined && result.construida && lens !== undefined) {
          mkdirSync(outDir, { recursive: true });
          writeFileSync(path.join(outDir, `lente-${String(tooth)}.stl`), binaryStl(lens.lens));
        }
      }
      for (let i = 0; i + 1 < built.length; i += 1) {
        const a = built[i], b = built[i + 1];
        if (a !== undefined && b !== undefined && Math.abs(order.indexOf(a.tooth) - order.indexOf(b.tooth)) === 1) {
          neighbours.push({ dentes: [a.tooth, b.tooth], folgaMm: round(clearance(a.lens, b.lens), 3) });
        }
      }
    }
    if (outDir !== undefined) {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(path.join(outDir, "resultado.json"), JSON.stringify({ executadoEm: new Date().toISOString(), revisao: revision, separacao: referenceDir === undefined ? "motor atual" : "referência Python R12", origemMargem: "linha da própria separação · concordância, não acerto clínico", perfil: profile, receita: recipe, limites: benchLimits, arcadas, lentes: rows, vizinhas: neighbours }, null, 2));
    }
    // A vistoria é uma medição: só falha quando o motor não entregou nada para medir.
    expect(arcadas).toHaveLength(2);
    expect(rows.map((item): number => item.dente)).toEqual(order);
  });
});
