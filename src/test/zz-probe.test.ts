import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { compileScan } from "../lib/arch-compiler";
import { load } from "./support/real-scan";

it("probe", { timeout: 600_000 }, (): void => {
  for (const jaw of ["upper", "lower"] as const) {
    const scan = load("/tmp/scan", jaw);
    const compiled = compileScan({ positions: scan.positions, normals: scan.normals, jaw, gumLine: 0.45 });
    writeFileSync(`/tmp/scan/${jaw}.labels`, compiled.seg.faceTooth);
    const labels = new Map<number, number>();
    for (const l of compiled.seg.labels) { labels.set(l, (labels.get(l) ?? 0) + 1); }
    console.log(jaw, "labels", [...labels.entries()].slice(0, 12), "discarded", compiled.discarded);
    for (const tooth of jaw === "upper" ? [11, 21, 13] : [41, 44, 35]) {
      const solid = compiled.solids.get(tooth);
      if (solid === undefined) { continue; }
      const f = solid.frame;
      const h = (x: number, y: number, z: number): number => (x - f.origin[0]) * f.z[0] + (y - f.origin[1]) * f.z[1] + (z - f.origin[2]) * f.z[2];
      const r = (x: number, y: number, z: number): number => (x - f.origin[0]) * f.y[0] + (y - f.origin[1]) * f.y[1] + (z - f.origin[2]) * f.y[2];
      let lo = Infinity, hi = -Infinity, n = 0;
      const hist = new Array<number>(14).fill(0);
      for (let face = 0; face < compiled.seg.faceTooth.length; face += 1) {
        if (compiled.seg.faceTooth[face] !== tooth) { continue; }
        const z = h(scan.positions[face * 9] ?? 0, scan.positions[face * 9 + 1] ?? 0, scan.positions[face * 9 + 2] ?? 0);
        const out = r(scan.positions[face * 9] ?? 0, scan.positions[face * 9 + 1] ?? 0, scan.positions[face * 9 + 2] ?? 0);
        lo = Math.min(lo, z); hi = Math.max(hi, z); n += 1;
        if (out > 0) { hist[Math.max(0, Math.min(13, Math.floor(z + 3)))] = (hist[Math.max(0, Math.min(13, Math.floor(z + 3)))] ?? 0) + 1; }
      }
      const m = compiled.inspections.get(tooth)?.margin ?? [];
      const mz = m.map((p): number => h(p[0], p[1], p[2]));
      console.log(tooth, "faces", n, "altura dente", lo.toFixed(2), hi.toFixed(2), "hist facial por mm desde -3", hist.join(","), "margem z", Math.min(...mz).toFixed(2), Math.max(...mz).toFixed(2), "pts", m.length);
    }
  }
});
