import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { compileScan } from "../lib/arch-compiler";
import type { ArchCompilation, ScanJob } from "../lib/arch-compiler";
import type { SimJaw } from "../lib/scan-simulation";
import { GINGIVA } from "../lib/scan-marking";
import { signedVolume } from "../lib/tooth-reconstruction";
import type { SolidMesh } from "../lib/tooth-reconstruction";

// Vistoria da base: roda o motor inteiro num escaneamento real e confere se as contas fecham.
// PAXMIND_SCAN_DIR aponta para a pasta com upper.stl e lower.stl; nenhum arquivo de paciente fica no repositório.
// PAXMIND_VISTORIA_OUT, opcional, recebe o relatório em JSON.
const scanDir = process.env["PAXMIND_SCAN_DIR"];
const outFile = process.env["PAXMIND_VISTORIA_OUT"];

type ToothRow = {
  fdi: number;
  triangulos: number;
  solido: boolean;
  volumeMm3: number | null;
  bordasAbertas: number | null;
  assentoImplante: boolean;
};
type JawReport = {
  arcada: SimJaw;
  triangulosOriginais: number;
  descartados: number;
  gengiva: number;
  semIdentificacao: number;
  emDentes: number;
  dentes: Array<ToothRow>;
  ausentes: Array<number>;
  etapas: Array<{ name: string; detail: string }>;
  auditoria: { aprovada: boolean; nota: number; pendencias: Array<string> };
  segundos: number;
};

// Edges not shared by exactly two triangles; zero means the solid is watertight.
function openEdges(mesh: SolidMesh): number {
  const uses = new Map<number, number>();
  const count = mesh.positions.length / 3;
  for (let i = 0; i < mesh.index.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = mesh.index[i + k] ?? 0;
      const b = mesh.index[i + ((k + 1) % 3)] ?? 0;
      const key = Math.min(a, b) * count + Math.max(a, b);
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const n of uses.values()) {
    if (n !== 2) {
      open += 1;
    }
  }
  return open;
}

type ScanBuffers = Pick<ScanJob, "positions" | "normals">;

function load(dir: string, jaw: SimJaw): ScanBuffers {
  const file = readFileSync(path.join(dir, jaw + ".stl"));
  const geometry = new STLLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  geometry.computeVertexNormals();
  return {
    positions: Float32Array.from(geometry.getAttribute("position").array),
    normals: Float32Array.from(geometry.getAttribute("normal").array),
  };
}

function report(jaw: SimJaw, total: number, compiled: ArchCompilation, seconds: number): JawReport {
  const dentes = compiled.parts
    .filter((part): boolean => part.label !== GINGIVA && part.label !== 0)
    .map((part): ToothRow => {
      const solid = compiled.solids.get(part.label);
      return {
        fdi: part.label,
        triangulos: part.faces.length,
        solido: solid !== undefined,
        volumeMm3: solid === undefined ? null : Math.round(signedVolume(solid.full) * 10) / 10,
        bordasAbertas: solid === undefined ? null : openEdges(solid.full),
        assentoImplante: compiled.seats.has(part.label),
      };
    })
    .toSorted((a, b): number => a.fdi - b.fdi);
  const size = (label: number): number =>
    compiled.parts.find((part): boolean => part.label === label)?.faces.length ?? 0;
  return {
    arcada: jaw,
    triangulosOriginais: total,
    descartados: compiled.discarded,
    gengiva: size(GINGIVA),
    semIdentificacao: size(0),
    emDentes: dentes.reduce((sum, row): number => sum + row.triangulos, 0),
    dentes,
    ausentes: compiled.seg.missing,
    etapas: compiled.seg.stages,
    auditoria: {
      aprovada: compiled.seg.audit.approved,
      nota: compiled.seg.audit.score,
      pendencias: compiled.seg.audit.issues,
    },
    segundos: Math.round(seconds * 10) / 10,
  };
}

describe("vistoria da base no escaneamento real", (): void => {
  if (scanDir === undefined) {
    it.skip("defina PAXMIND_SCAN_DIR para rodar o motor em upper.stl e lower.stl");
    return;
  }
  const reports: Array<JawReport> = [];
  const jaws: ReadonlyArray<SimJaw> = ["upper", "lower"];
  for (const jaw of jaws) {
    it("fecha as contas da arcada " + jaw, { timeout: 600_000 }, (): void => {
      const scan = load(scanDir, jaw);
      const total = scan.positions.length / 9;
      const started = performance.now();
      const compiled = compileScan({ ...scan, jaw, gumLine: 0.45 });
      const row = report(jaw, total, compiled, (performance.now() - started) / 1000);
      reports.push(row);
      if (outFile !== undefined) {
        mkdirSync(path.dirname(outFile), { recursive: true });
        writeFileSync(outFile, JSON.stringify(reports, null, 2));
      }
      // Encanamento: nenhum triângulo some nem aparece duas vezes.
      const seen = new Set<number>();
      for (const part of compiled.parts) {
        for (const face of part.faces) {
          seen.add(face);
        }
      }
      expect(row.gengiva + row.semIdentificacao + row.emDentes + row.descartados).toBe(total);
      expect(seen.size).toBe(total - row.descartados);
      // Fiação: os rótulos devolvidos falam do arquivo original, não do arquivo limpo.
      expect(compiled.seg.faceTooth.length).toBe(total);
      // Energia: todo dente reconstruído é um sólido fechado com volume.
      for (const tooth of row.dentes) {
        if (tooth.solido) {
          expect(tooth.bordasAbertas, "dente " + String(tooth.fdi)).toBe(0);
          expect(tooth.volumeMm3 ?? 0, "dente " + String(tooth.fdi)).toBeGreaterThan(0);
        }
      }
    });
  }
});
