import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import Module from "manifold-3d";
import { Matrix4, Vector3 } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { describe, expect, it } from "vitest";
import { compileScan } from "../lib/arch-compiler";
import type { ArchCompilation } from "../lib/arch-compiler";
import { buildCrownInArch } from "../lib/implant-crown-frame";
import { GINGIVA } from "../lib/scan-marking";
import { veneerFromTriangles, veneerProfiles } from "../lib/scan-restorations";
import type { SimJaw } from "../lib/scan-simulation";
import { transformSolid } from "../lib/stl-solid";
import { signedVolume, toLocal } from "../lib/tooth-reconstruction";
import type { SolidMesh, ToothFrame, ToothSolid } from "../lib/tooth-reconstruction";
import { measureMeshMargin } from "../lib/veneer-coverage";

// Vistoria de separação, lente e coroa no escaneamento real.
// PAXMIND_SCAN_DIR aponta para a pasta com upper.stl e lower.stl; nenhum arquivo de paciente fica no repositório.
// PAXMIND_VISTORIA_OUT recebe o relatório em JSON; PAXMIND_REVISION identifica o código que rodou.
const scanDir = process.env["PAXMIND_SCAN_DIR"];
const outFile = process.env["PAXMIND_VISTORIA_OUT"];
const revision = process.env["PAXMIND_REVISION"] ?? "não informada";

type Spread = { medianaMm: number; p95Mm: number; maxMm: number };
type LensRow = {
  dente: number;
  perfis: Array<{ perfil: string; espessuraMm: number; fechada: boolean; volumeMm3: number }>;
  assentamento: Spread | null;
  espessuraMaxMm: number | null;
  margem: { dentro: number; amostras: number; piorMm: number; completa: boolean } | null;
};
type CrownRow = {
  dente: number;
  fechada: boolean;
  volumeMm3: number;
  fidelidade: Spread | null;
  implante: { fechada: boolean; volumeAntesMm3: number; volumeDepoisMm3: number } | { erro: string } | null;
};
type JawRow = {
  arcada: SimJaw;
  sha256: string;
  triangulos: number;
  dentes: Array<number>;
  ausentes: Array<number>;
  solidosFechados: number;
  nota: number;
  aprovada: boolean;
  pendencias: Array<string>;
  segundos: number;
};
type Report = {
  versao: "pax-vistoria/1";
  executadoEm: string;
  revisao: string;
  arcadas: Array<JawRow>;
  lentes: Array<LensRow>;
  coroas: Array<CrownRow>;
};

const round = (value: number, digits = 2): number => {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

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

function soup(mesh: SolidMesh): Float32Array {
  const out = new Float32Array(mesh.index.length * 3);
  for (let i = 0; i < mesh.index.length; i += 1) {
    const v = (mesh.index[i] ?? 0) * 3;
    out[i * 3] = mesh.positions[v] ?? 0;
    out[i * 3 + 1] = mesh.positions[v + 1] ?? 0;
    out[i * 3 + 2] = mesh.positions[v + 2] ?? 0;
  }
  return out;
}

// Exact distance from points to a triangle soup (nine numbers per triangle), with a box reject.
function distances(points: ArrayLike<number>, triangles: Float32Array): Array<number> {
  const count = triangles.length / 9;
  const boxes = new Float32Array(count * 6);
  for (let t = 0; t < count; t += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      const a = triangles[t * 9 + axis] ?? 0;
      const b = triangles[t * 9 + 3 + axis] ?? 0;
      const c = triangles[t * 9 + 6 + axis] ?? 0;
      boxes[t * 6 + axis] = Math.min(a, b, c);
      boxes[t * 6 + 3 + axis] = Math.max(a, b, c);
    }
  }
  const p = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const ab = new Vector3();
  const ac = new Vector3();
  const ap = new Vector3();
  const closest = new Vector3();
  const out: Array<number> = [];
  for (let i = 0; i < points.length; i += 3) {
    p.set(points[i] ?? 0, points[i + 1] ?? 0, points[i + 2] ?? 0);
    let best = Infinity;
    for (let t = 0; t < count; t += 1) {
      let reject = 0;
      for (let axis = 0; axis < 3; axis += 1) {
        const v = p.getComponent(axis);
        const gap = Math.max((boxes[t * 6 + axis] ?? 0) - v, v - (boxes[t * 6 + 3 + axis] ?? 0), 0);
        reject += gap * gap;
      }
      if (reject >= best) {
        continue;
      }
      a.fromArray(triangles, t * 9);
      b.fromArray(triangles, t * 9 + 3);
      c.fromArray(triangles, t * 9 + 6);
      ab.subVectors(b, a);
      ac.subVectors(c, a);
      ap.subVectors(p, a);
      const d1 = ab.dot(ap);
      const d2 = ac.dot(ap);
      const d00 = ab.dot(ab);
      const d01 = ab.dot(ac);
      const d11 = ac.dot(ac);
      const denom = d00 * d11 - d01 * d01;
      let u = denom === 0 ? 0 : (d11 * d1 - d01 * d2) / denom;
      let v = denom === 0 ? 0 : (d00 * d2 - d01 * d1) / denom;
      if (u < 0 || v < 0 || u + v > 1) {
        // Outside the face: the closest point lies on one of the three edges.
        let edgeBest = Infinity;
        const edges: ReadonlyArray<readonly [Vector3, Vector3]> = [[a, b], [b, c], [c, a]];
        for (const [from, to] of edges) {
          const dir = ab.subVectors(to, from);
          const len = dir.dot(dir);
          const s = len === 0 ? 0 : Math.min(1, Math.max(0, ac.subVectors(p, from).dot(dir) / len));
          closest.copy(from).addScaledVector(dir, s);
          edgeBest = Math.min(edgeBest, closest.distanceToSquared(p));
        }
        best = Math.min(best, edgeBest);
        continue;
      }
      u = Math.max(0, u);
      v = Math.max(0, v);
      closest.copy(a).addScaledVector(ab, u).addScaledVector(ac, v);
      best = Math.min(best, closest.distanceToSquared(p));
    }
    out.push(Math.sqrt(best));
  }
  return out;
}

function spread(values: Array<number>): Spread | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = values.toSorted((x, y): number => x - y);
  const at = (q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
  return { medianaMm: round(at(0.5), 3), p95Mm: round(at(0.95), 3), maxMm: round(sorted.at(-1) ?? 0, 3) };
}

function frameMatrix(frame: ToothFrame): Matrix4 {
  return new Matrix4()
    .makeBasis(new Vector3(...frame.x), new Vector3(...frame.y), new Vector3(...frame.z))
    .setPosition(...frame.origin);
}

type Loaded = { positions: Float32Array; normals: Float32Array; sha256: string };
function load(dir: string, jaw: SimJaw): Loaded {
  const file = readFileSync(path.join(dir, jaw + ".stl"));
  const geometry = new STLLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  geometry.computeVertexNormals();
  return {
    positions: Float32Array.from(geometry.getAttribute("position").array),
    normals: Float32Array.from(geometry.getAttribute("normal").array),
    sha256: createHash("sha256").update(file).digest("hex"),
  };
}

// Original scan triangles of one tooth, expressed in that tooth's frame.
function scanTooth(scan: Loaded, compiled: ArchCompilation, solid: ToothSolid): Float32Array {
  const faces = compiled.parts.find((part): boolean => part.label === solid.tooth)?.faces ?? [];
  const arch = new Float32Array(faces.length * 9);
  faces.forEach((face, i): void => {
    arch.set(scan.positions.subarray(face * 9, face * 9 + 9), i * 9);
  });
  return toLocal(arch, solid.frame);
}

function lensRow(scan: Loaded, compiled: ArchCompilation, solid: ToothSolid): LensRow {
  const crown = soup(solid.crown);
  const original = scanTooth(scan, compiled, solid);
  const row: LensRow = { dente: solid.tooth, perfis: [], assentamento: null, espessuraMaxMm: null, margem: null };
  for (const profile of veneerProfiles) {
    const lens = veneerFromTriangles(crown, profile.thicknessMm);
    if (lens === null) {
      continue;
    }
    row.perfis.push({
      perfil: profile.label,
      espessuraMm: profile.thicknessMm,
      fechada: openEdges(lens) === 0,
      volumeMm3: round(Math.abs(signedVolume(lens)), 1),
    });
    if (profile.id !== "porcelana") {
      continue;
    }
    const toCrown = distances(lens.positions, crown);
    row.espessuraMaxMm = round(Math.max(...toCrown), 3);
    // Inner face: lens vertices lying on the crown the lens was grown from.
    const inner: Array<number> = [];
    toCrown.forEach((d, i): void => {
      if (d < 0.01) {
        inner.push(lens.positions[i * 3] ?? 0, lens.positions[i * 3 + 1] ?? 0, lens.positions[i * 3 + 2] ?? 0);
      }
    });
    // Independent check: that inner face against the triangles the scanner actually captured.
    row.assentamento = original.length === 0 ? null : spread(distances(inner, original));
    const inspection = compiled.inspections.get(solid.tooth);
    const cover =
      inspection === undefined
        ? null
        : measureMeshMargin(inspection.margin, lens, frameMatrix(solid.frame), inspection.marginBreaks);
    row.margem =
      cover === null
        ? null
        : { dentro: cover.within, amostras: cover.sampled, piorMm: round(cover.worstMm, 2), completa: cover.complete };
  }
  return row;
}

// Stand-in component: a 2.4 mm cylinder, 4 mm tall, starting 1 mm below the platform.
// The manufacturer's real interface file was not available for this run.
async function standInInterface(): Promise<SolidMesh> {
  const api = await Module();
  api.setup();
  const raw = api.Manifold.cylinder(4, 1.2, 1.2, 48);
  const cavity = raw.translate([0, 0, -1]);
  const mesh = cavity.getMesh();
  const out = { positions: Float32Array.from(mesh.vertProperties), index: Uint32Array.from(mesh.triVerts) };
  cavity.delete();
  raw.delete();
  return out;
}

async function crownRow(scan: Loaded, compiled: ArchCompilation, solid: ToothSolid, tool: SolidMesh): Promise<CrownRow> {
  // Only what the scanner captured above the cervical plane is compared with the crown.
  const all = scanTooth(scan, compiled, solid);
  const kept: Array<number> = [];
  for (let i = 0; i < all.length; i += 9) {
    if (((all[i + 2] ?? 0) + (all[i + 5] ?? 0) + (all[i + 8] ?? 0)) / 3 >= 0) {
      kept.push(...all.subarray(i, i + 9));
    }
  }
  const original = Float32Array.from(kept);
  const row: CrownRow = {
    dente: solid.tooth,
    fechada: openEdges(solid.crown) === 0,
    volumeMm3: round(Math.abs(signedVolume(solid.crown)), 1),
    // How far the captured enamel sits from the filled crown built over it.
    fidelidade: original.length === 0 ? null : spread(distances(original, soup(solid.crown))),
    implante: null,
  };
  const seat = compiled.seats.get(solid.tooth);
  if (seat === undefined) {
    return row;
  }
  const matrix = frameMatrix(solid.frame);
  const toArch = matrix.clone().multiply(new Matrix4().makeTranslation(0, 0, seat.baseZ));
  try {
    const built = await buildCrownInArch(transformSolid(solid.crown, matrix), tool, seat.seat, toArch, 1.6, 0);
    row.implante = {
      fechada: openEdges(built) === 0,
      volumeAntesMm3: row.volumeMm3,
      volumeDepoisMm3: round(Math.abs(signedVolume(built)), 1),
    };
  } catch (error) {
    row.implante = { erro: error instanceof Error ? error.message : "falha sem mensagem" };
  }
  return row;
}

const veneerTeeth = new Set([15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 35, 34, 33, 32, 31, 41, 42, 43, 44, 45]);

describe("vistoria de separação, lente e coroa no escaneamento real", (): void => {
  if (scanDir === undefined) {
    it.skip("defina PAXMIND_SCAN_DIR para rodar em upper.stl e lower.stl");
    return;
  }
  it("separa, gera lente e coroa e grava as medidas", { timeout: 900_000 }, async (): Promise<void> => {
    const report: Report = {
      versao: "pax-vistoria/1",
      executadoEm: new Date().toISOString(),
      revisao: revision,
      arcadas: [],
      lentes: [],
      coroas: [],
    };
    const tool = await standInInterface();
    const pending: Array<Promise<CrownRow>> = [];
    const jaws: ReadonlyArray<SimJaw> = ["upper", "lower"];
    for (const jaw of jaws) {
      const scan = load(scanDir, jaw);
      const started = performance.now();
      const compiled = compileScan({ positions: scan.positions, normals: scan.normals, jaw, gumLine: 0.45 });
      const seconds = (performance.now() - started) / 1000;
      const solids = [...compiled.solids.values()].toSorted((x, y): number => x.tooth - y.tooth);
      report.arcadas.push({
        arcada: jaw,
        sha256: scan.sha256,
        triangulos: scan.positions.length / 9,
        dentes: compiled.parts
          .map((part): number => part.label)
          .filter((label): boolean => label !== GINGIVA && label !== 0)
          .toSorted((x, y): number => x - y),
        ausentes: compiled.seg.missing,
        solidosFechados: solids.filter((solid): boolean => openEdges(solid.full) === 0).length,
        nota: compiled.seg.audit.score,
        aprovada: compiled.seg.audit.approved,
        pendencias: compiled.seg.audit.issues,
        segundos: round(seconds, 1),
      });
      for (const solid of solids) {
        if (veneerTeeth.has(solid.tooth)) {
          report.lentes.push(lensRow(scan, compiled, solid));
        }
        pending.push(crownRow(scan, compiled, solid, tool));
      }
    }
    report.coroas = await Promise.all(pending);
    if (outFile !== undefined) {
      mkdirSync(path.dirname(outFile), { recursive: true });
      writeFileSync(outFile, JSON.stringify(report, null, 2));
    }
    // The run is a measurement: it only fails when the engine produced nothing to measure.
    expect(report.arcadas).toHaveLength(2);
    expect(report.lentes.length).toBeGreaterThan(0);
    expect(report.coroas.length).toBeGreaterThan(0);
  });
});
