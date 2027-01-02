import { describe, expect, it } from "vitest";
import { alignArch } from "@/lib/aligned-arch";
import type { CrownInput } from "@/lib/arch-measure";
import { edgeFor } from "@/lib/lens-proposal";
import type { ToothProposal } from "@/lib/lens-proposal";

type Box = { fdi: number; x: number; y: number; width: number; top: number };

// A block of loose triangles standing on the gum plane: its front face is the facial face, turned toward +y.
function crown({ fdi, x, y, width, top }: Box): CrownInput {
  const points: Array<number> = [];
  const steps = 8;
  for (let i = 0; i < steps; i += 1) {
    for (let j = 0; j < steps; j += 1) {
      for (const depth of [0, -1.5]) {
        const x0 = x + (i / steps) * width;
        const x1 = x + ((i + 1) / steps) * width;
        const z0 = (j / steps) * top;
        const z1 = ((j + 1) / steps) * top;
        points.push(x0, y + depth, z0, x1, y + depth, z0, x1, y + depth, z1, x0, y + depth, z0, x1, y + depth, z1, x0, y + depth, z1);
      }
    }
  }
  return { fdi, points, origin: [x + width / 2, y, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
}

function piece(fdi: number, change: Partial<ToothProposal>): ToothProposal {
  return { fdi, piece: "lente", widthNow: 5, heightNow: 8, width: 5, height: 8, incisalAdd: 0, incisalCut: 0, gumCut: 0, cervicalCover: 0, thickness: 0.3, prepFacial: 0, mesialAdd: 0, distalAdd: 0, prepProximal: 0, edge: edgeFor(fdi, false, "masculino"), notes: [], ...change };
}

// Ten lower teeth on a gentle horseshoe: 41 stands 1 mm behind its place and is 1 mm shorter than its mirror.
const order = [45, 44, 43, 42, 41, 31, 32, 33, 34, 35];
const boxes = order.map((fdi, i): Box => {
  const x = (i - 5) * 5;
  const middle = x + 2.5;
  return { fdi, x, y: -0.004 * middle * middle - (fdi === 41 ? 1 : 0), width: 5, top: fdi === 41 ? 7 : 8 };
});
const crowns = boxes.map((box): CrownInput => crown(box));
const plan = order.map((fdi): ToothProposal => piece(fdi, fdi === 41 ? { thickness: 1.3, incisalAdd: 1 } : {}));

function faceAt(points: Float32Array, low: number, high: number): number {
  let front = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < points.length; i += 3) { if ((points[i + 2] ?? 0) > low && (points[i + 2] ?? 0) < high) { front = Math.max(front, points[i + 1] ?? 0); } }
  return front;
}
const topOf = (points: Float32Array): number => points.reduce((max, v, i): number => (i % 3 === 2 ? Math.max(max, v) : max), Number.NEGATIVE_INFINITY);

// Extent, across the arch, of the piece itself: the triangles the alignment marks as piece.
function shellRange(out: ReturnType<typeof alignArch>, fdi: number): [number, number] {
  const points = out.pieces.get(fdi) ?? new Float32Array(0);
  const tone = out.tones.get(fdi) ?? new Uint8Array(0);
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < points.length; i += 3) { if (tone[Math.floor(i / 9)] === 2) { low = Math.min(low, points[i] ?? 0); high = Math.max(high, points[i] ?? 0); } }
  return [low, high];
}


describe("peças alinhadas na arcada do exame", () => {
  it("a lente não fica desalinhada: o dente recuado e curto chega à face e à borda dos vizinhos", () => {
    const out = alignArch(crowns, plan);
    const face = (fdi: number): number => faceAt(out.pieces.get(fdi) ?? new Float32Array(0), 4, 6);
    const tops = [41, 31, 42, 32].map((fdi): number => topOf(out.pieces.get(fdi) ?? new Float32Array(0)));
    expect(out.pieces.size).toBe(10);
    expect(Math.abs(face(41) - face(31))).toBeLessThan(0.3);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(0.1);
    expect(out.report.edgeBefore).toBeGreaterThan(0.9);
    expect(out.report.edgeAfter).toBeLessThan(0.1);
    expect(out.report.faceBefore).toBeGreaterThan(0.7);
    expect(out.report.faceAfter).toBeLessThan(0.3);
  });

  it("a peça mantida não se mexe e não vira peça", () => {
    const kept = plan.map((t): ToothProposal => (t.fdi === 32 ? { ...t, piece: "mantida" } : t));
    const out = alignArch(crowns, kept);
    expect(out.pieces.has(32)).toBe(false);
    expect(out.report.pieces).toBe(9);
  });

  it("nada muda na linha da gengiva, onde a peça termina", () => {
    const out = alignArch(crowns, plan);
    const moved = out.pieces.get(41);
    const source = crowns.find((c): boolean => c.fdi === 41)?.points ?? [];
    let drift = 0;
    for (let i = 0; i < (moved?.length ?? 0); i += 3) { if ((source[i + 2] ?? 1) === 0) { drift = Math.max(drift, Math.abs((moved?.[i + 1] ?? 0) - (source[i + 1] ?? 0))); } }
    expect(drift).toBeLessThan(0.05);
  });

  it("não sobra espaço entre uma peça e a seguinte: as duas terminam no mesmo contato", () => {
    const out = alignArch(crowns, plan);
    for (const [left, right] of [[42, 41], [41, 31], [31, 32], [32, 33]] as const) {
      expect(Math.abs(shellRange(out, left)[1] - shellRange(out, right)[0])).toBeLessThan(0.15);
    }
  });

  it("abaixo da linha da gengiva da peça, na face, a superfície é gengiva", () => {
    const out = alignArch(crowns, plan);
    const points = out.pieces.get(31) ?? new Float32Array(0);
    const tone = out.tones.get(31) ?? new Uint8Array(0);
    const gum = [...tone.keys()].filter((f): boolean => tone[f] === 1);
    expect(gum.length).toBeGreaterThan(0);
    // The gum line rises from the middle of the tooth to the papilla at each contact, never above 2.8 mm.
    expect(Math.max(...gum.map((f): number => ((points[f * 9 + 2] ?? 0) + (points[f * 9 + 5] ?? 0) + (points[f * 9 + 8] ?? 0)) / 3))).toBeLessThan(2.9);
  });

  it("a coroa sobre toco vem do dente do outro lado, espelhado, e fica na altura dele", () => {
    const stump = boxes.map((box): CrownInput => crown({ fdi: box.fdi, x: box.x, y: box.y, width: box.width, top: box.fdi === 35 ? 3 : box.top }));
    const withCrown = order.map((fdi): ToothProposal => piece(fdi, fdi === 35 ? { piece: "coroa" } : {}));
    const out = alignArch(stump, withCrown);
    const own = stump.find((c): boolean => c.fdi === 35)?.points.length ?? 0;
    expect(out.report.pieces).toBe(10);
    expect((out.pieces.get(35)?.length ?? 0)).toBeGreaterThan(own);
    expect(Math.abs(topOf(out.pieces.get(35) ?? new Float32Array(0)) - topOf(out.pieces.get(45) ?? new Float32Array(0)))).toBeLessThan(0.1);
    // It stands in its own place, on the left side of the arch.
    expect(shellRange(out, 35)[0]).toBeGreaterThan(shellRange(out, 34)[0]);
  });
});
