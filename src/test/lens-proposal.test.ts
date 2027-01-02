import { describe, expect, it } from "vitest";
import { measureArch } from "@/lib/arch-measure";
import type { CrownInput } from "@/lib/arch-measure";
import { anchorsFromPhoto, exampleSettings, facialMidline, guideFromUpper, proposeArch } from "@/lib/lens-proposal";
import type { ToothInput, ToothProposal } from "@/lib/lens-proposal";

const widths = [7, 8.5, 6.5, 7.5, 7, 6.5];
function tooth(fdi: number, change: Partial<ToothInput> = {}): ToothInput {
  return { fdi, width: widths[fdi % 10] ?? 7, gapMesial: 0, incisal: 10, gingival: 0, facial: 0, role: "lente", ...change };
}
function mouth(role: ToothInput["role"]): Array<ToothInput> {
  return [41, 31, 42, 32].map((fdi): ToothInput => ({ fdi, width: 5.5, gapMesial: 0, incisal: fdi === 41 ? 7 : 7.6, gingival: 0, facial: 0, role }));
}
function arch(changes: Readonly<Record<number, Partial<ToothInput>>> = {}): Array<ToothInput> {
  return [15, 14, 13, 12, 11, 21, 22, 23, 24, 25].map((fdi): ToothInput => tooth(fdi, changes[fdi]));
}
function pick(teeth: ReadonlyArray<ToothProposal>, fdi: number): ToothProposal {
  const found = teeth.find((t): boolean => t.fdi === fdi);
  if (found === undefined) { throw new Error(`dente ${String(fdi)} ausente`); }
  return found;
}

const pieceOf = (out: ReturnType<typeof proposeArch>, fdi: number): ToothProposal | undefined => out.teeth.find((t): boolean => t.fdi === fdi);

describe("proposição de lentes", () => {
  it("só lente segue o dente: espessura mínima, sem gengiva, sem mudar largura", () => {
    const out = proposeArch(arch({ 21: { facial: -1, incisal: 9 } }), "conservadora", exampleSettings, 1.5, false);
    const t = pick(out.teeth, 21);
    expect(t.thickness).toBe(0.3);
    expect(t.gumCut).toBe(0);
    expect(t.width).toBe(8.5);
    expect(t.incisalAdd).toBe(0);
    expect(out.summary.midlineShift).toBe(0);
  });

  it("o dente mais para trás recebe mais lente e o mais curto recebe borda", () => {
    const out = proposeArch(arch({ 21: { facial: -0.8, incisal: 9 } }), "nivelada", exampleSettings, 0, false);
    expect(pick(out.teeth, 21).thickness).toBe(1.1);
    expect(pick(out.teeth, 11).thickness).toBe(0.3);
    expect(pick(out.teeth, 21).incisalAdd).toBe(1);
    expect(pick(out.teeth, 11).incisalAdd).toBe(0);
  });

  it("um dente muito à frente pede desgaste em vez de engrossar os outros sem limite", () => {
    const out = proposeArch(arch({ 12: { facial: 2.2 } }), "nivelada", exampleSettings, 0, false);
    expect(pick(out.teeth, 12).prepFacial).toBe(1.2);
    expect(pick(out.teeth, 11).thickness).toBe(1.3);
  });

  it("gengivoplastia sobe a gengiva do dente curto para dar proporção, sem passar de 2 mm", () => {
    const short = Object.fromEntries([15, 14, 13, 12, 11, 21, 22, 23, 24, 25].map((fdi): [number, Partial<ToothInput>] => [fdi, { incisal: 8 }]));
    const out = proposeArch(arch(short), "gengivoplastia", exampleSettings, 0, false);
    const central = pick(out.teeth, 11);
    // 8,45 mm de largura pedem 10,56 mm de altura; o dente tem 8: faltam 2,56, o limite entrega 2.
    expect(central.gumCut).toBe(2);
    expect(central.height).toBe(10);
    expect(out.teeth.every((t): boolean => t.gumCut <= 2)).toBe(true);
    expect(proposeArch(arch(short), "nivelada", exampleSettings, 0, false).summary.gumTeeth).toBe(0);
  });

  it("no par com uma cervical exposta, a gengiva do vizinho preservado desce até a linha do par", () => {
    const out = proposeArch(arch({ 21: { gingival: -1 } }), "nivelada", exampleSettings, 0, false);
    expect(pick(out.teeth, 11).gumCut).toBe(1);
    expect(pick(out.teeth, 21).gumCut).toBe(0);
    expect(pick(out.teeth, 11).height).toBe(pick(out.teeth, 21).height);
  });

  it("uma raiz muito exposta não arrasta os outros: fica coberta em parte e avisada", () => {
    const out = proposeArch(arch({ 13: { gingival: -5 }, 23: { gingival: -5 } }), "gengivoplastia", exampleSettings, 0, false);
    const canine = pick(out.teeth, 13);
    expect(canine.gumCut).toBe(0);
    expect(canine.cervicalCover).toBeGreaterThan(2);
    expect(canine.notes.join(" ")).toContain("decidida no ato");
    expect(pick(out.teeth, 11).gumCut).toBeLessThanOrEqual(2);
  });

  it("a linha média planejada desloca o encontro dos centrais, dentro do limite, fechando o diastema", () => {
    const gap = { 11: { gapMesial: 0.5 }, 21: { gapMesial: 0.5 } };
    const out = proposeArch(arch(gap), "nivelada", exampleSettings, 1, false);
    const right = pick(out.teeth, 11);
    const left = pick(out.teeth, 21);
    expect(out.summary.midlineShift).toBe(1);
    // O encontro vai 1 mm para a esquerda: o 11 cresce para mesial 1,5 (meio diastema + 1), o 21 perde 0,5.
    expect(right.mesialAdd).toBeCloseTo(1.47, 1);
    expect(left.mesialAdd).toBeCloseTo(-0.53, 1);
    expect(proposeArch(arch(gap), "nivelada", exampleSettings, 5, false).summary.midlineShift).toBe(2);
  });

  it("os pares ficam com a mesma largura dos dois lados", () => {
    const out = proposeArch(arch({ 11: { width: 9 }, 21: { width: 8 } }), "nivelada", exampleSettings, 0, false);
    expect(Math.abs(pick(out.teeth, 11).width - pick(out.teeth, 21).width)).toBeLessThan(0.3);
  });

  it("lente mantida não é trocada: vira referência de altura e prende a linha média", () => {
    const out = proposeArch(arch({ 11: { role: "mantida", incisal: 10.5 }, 21: { incisal: 9.5 } }), "nivelada", exampleSettings, 1.5, false);
    expect(pick(out.teeth, 11).piece).toBe("mantida");
    expect(pick(out.teeth, 21).incisalAdd).toBe(1);
    expect(out.summary.midlineShift).toBe(0);
    expect(out.midlineNote).toContain("presa");
    expect(out.summary.pieces).toBe(9);
  });

  it("dente em toco vira coroa com a altura do dente espelhado", () => {
    const out = proposeArch(arch({ 25: { incisal: 3 } }), "nivelada", exampleSettings, 0, false);
    const stump = pick(out.teeth, 25);
    expect(stump.piece).toBe("coroa");
    expect(stump.height).toBe(10);
    expect(pick(out.teeth, 15).piece).toBe("lente");
    expect(out.summary.crowns).toBe(1);
  });

  it("sem mordida medida a borda fica reta; com mordida livre ganha o gancho", () => {
    expect(pick(proposeArch(arch(), "nivelada", exampleSettings, 0, false).teeth, 11).edge.wrap).toBe("topo");
    expect(pick(proposeArch(arch(), "nivelada", exampleSettings, 0, true).teeth, 11).edge.wrap).toBe("envolve");
    expect(pick(proposeArch(arch(), "nivelada", exampleSettings, 0, true).teeth, 11).edge.lobes).toBe(3);
  });
});

describe("linha média pelas âncoras", () => {
  it("usa a média das âncoras que concordam e descarta a que foge", () => {
    const line = facialMidline([{ id: "comissuras", x: 1 }, { id: "filtro", x: 1.2 }, { id: "caninos_superiores", x: 0.8 }, { id: "queixo", x: 6 }], 2);
    expect(line.dropped).toEqual(["queixo"]);
    expect(line.target).toBe(1);
    expect(line.confidence).toBe("média");
  });

  it("nunca passa do limite da clínica", () => {
    expect(facialMidline([{ id: "comissuras", x: 3.4 }, { id: "filtro", x: 3 }], 2).target).toBe(2);
    expect(facialMidline([], 2).confidence).toBe("sem âncoras");
  });

  it("a foto ganha escala pela distância entre os caninos do escaneamento, mesmo com o rosto inclinado", () => {
    const marks = { canino_direito: { x: 0.3, y: 0.5 }, canino_esquerdo: { x: 0.7, y: 0.5 }, linha_dental: { x: 0.48, y: 0.5 }, canto_direito: { x: 0.2, y: 0.5 }, canto_esquerdo: { x: 0.8, y: 0.5 } };
    const anchors = anchorsFromPhoto(marks, 1, 35);
    // 0,4 da foto valem 35 mm; o meio dos cantos está 0,02 à esquerda do encontro dos centrais: 1,75 mm.
    expect(anchors.find((a): boolean => a.id === "comissuras")?.x).toBeCloseTo(1.75, 2);
    expect(anchorsFromPhoto({ canino_direito: { x: 0.3, y: 0.5 } }, 1, 35)).toEqual([]);
  });
});

function box(fdi: number, cx: number, cy: number, width: number, height: number, push: number): CrownInput {
  const points: Array<number> = [];
  for (let i = 0; i <= 10; i += 1) { for (let j = 0; j <= 6; j += 1) { for (let k = 0; k <= 10; k += 1) {
    points.push(cx - width / 2 + (width * i) / 10, cy + push - 3 + j, (height * k) / 10);
  } } }
  return { fdi, points, origin: [cx, cy, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
}
describe("medidas da arcada", () => {
  const xs: ReadonlyArray<[number, number]> = [[15, -26], [14, -19.5], [13, -13], [12, -6.5], [11, 0], [21, 8.5], [22, 15], [23, 21.5], [24, 28], [25, 34.5]];

  it("lê largura, altura, diastema e o dente recuado", () => {
    const crowns = xs.map(([fdi, x]): CrownInput => box(fdi, x - 4.25, -0.02 * (x - 4.25) ** 2, 6, fdi === 12 ? 8 : 10, fdi === 22 ? -1 : 0));
    const measures = measureArch(crowns);
    const of = (fdi: number): number => measures.findIndex((m): boolean => m.fdi === fdi);
    expect(measures).toHaveLength(10);
    expect(measures[of(11)]?.width).toBeCloseTo(6, 0);
    expect((measures[of(12)]?.incisal ?? 0) - (measures[of(12)]?.gingival ?? 0)).toBeCloseTo(8, 0);
    // Centros a 8,5 mm com coroas de 6: 2,5 mm de diastema, metade para cada central.
    expect(measures[of(11)]?.gapMesial).toBeCloseTo(1.25, 1);
    expect(measures[of(22)]?.facial ?? 0).toBeLessThan(-0.5);
    expect(Math.abs(measures[of(11)]?.facial ?? 9)).toBeLessThan(0.3);
  });
});

describe("leituras que pedem conferência", () => {
  it("avisa o dente largo e curto em vez de tratar a leitura como certa", () => {
    const out = proposeArch([11, 21, 12, 22].map((fdi): ToothInput => ({ fdi, width: 9, gapMesial: 0, incisal: 6, gingival: 0, facial: 0, role: "lente" })), "nivelada", exampleSettings, 0, false);
    expect(out.teeth[0]?.notes.join(" ")).toContain("conferir a linha da gengiva");
  });

  it("o canino mais comprido que o central guarda a própria ponta", () => {
    const out = proposeArch([13, 12, 11, 21, 22, 23].map((fdi): ToothInput => ({ fdi, width: 8, gapMesial: 0, incisal: fdi % 10 === 3 ? 11 : 10, gingival: 0, facial: 0, role: "lente" })), "nivelada", exampleSettings, 0, false);
    expect(out.teeth.find((t): boolean => t.fdi === 13)?.incisalCut).toBe(0);
  });

  it("leva a proporção dos dentes de cima para a arcada de baixo", () => {
    const upper = [11, 21, 12, 22].map((fdi) => ({ fdi, width: 8, gapMesial: 0, incisal: 10, gingival: 0, facial: 0 }));
    const guide = guideFromUpper(upper);
    expect(guide.get(1)).toBe(8.48);
    expect(guide.get(2)).toBe(11.68);
    const lower = mouth("lente");
    const out = proposeArch(lower, "nivelada", exampleSettings, 0, false, guide);
    const height = (fdi: number): number => out.teeth.find((t): boolean => t.fdi === fdi)?.height ?? 0;
    expect(height(41)).toBe(8.48);
    expect(height(31)).toBe(8.48);
    expect(proposeArch(lower, "conservadora", exampleSettings, 0, false, guide).teeth.every((t): boolean => t.incisalAdd === 0)).toBe(true);
    expect(proposeArch(mouth("mantida"), "nivelada", exampleSettings, 0, false, guide).summary.pieces).toBe(0);
  });

  it("perfil de homem deixa as quinas mais retas e o lateral mais perto do central", () => {
    const teeth = [13, 12, 11, 21, 22, 23].map((fdi): ToothInput => ({ fdi, width: 8, gapMesial: 0, incisal: fdi % 10 === 2 ? 8 : 10, gingival: 0, facial: 0, role: "lente" }));
    const woman = proposeArch(teeth, "nivelada", exampleSettings, 0, false, undefined, "feminino");
    const man = proposeArch(teeth, "nivelada", exampleSettings, 0, false, undefined, "masculino");
    const of = (out: typeof man, fdi: number): (typeof man.teeth)[number] | undefined => out.teeth.find((t): boolean => t.fdi === fdi);
    expect(of(woman, 11)?.edge.chamferDistal).toBe(0.6);
    expect(of(man, 11)?.edge.chamferDistal).toBe(0.3);
    expect(of(woman, 12)?.height).toBe(9.5);
    expect(of(man, 12)?.height).toBe(9.75);
    expect(of(man, 11)?.height).toBe(of(woman, 11)?.height);
  });

  it("modelo da lente muda as quinas e o degrau do lateral, sem mexer no central", () => {
    const teeth = [13, 12, 11, 21, 22, 23].map((fdi): ToothInput => ({ fdi, width: 8, gapMesial: 0, incisal: fdi % 10 === 2 ? 8 : 10, gingival: 0, facial: 0, role: "lente" }));
    const run = (model: "suave" | "natural" | "marcante" | "jovem"): ReturnType<typeof proposeArch> => proposeArch(teeth, "nivelada", exampleSettings, 0, false, undefined, "feminino", undefined, model);
    expect(pieceOf(run("natural"), 11)?.edge.chamferDistal).toBe(0.6);
    expect(pieceOf(run("marcante"), 11)?.edge.chamferDistal).toBe(0.45);
    expect(pieceOf(run("suave"), 11)?.edge.chamferDistal).toBe(0.69);
    expect(pieceOf(run("natural"), 12)?.height).toBe(9.5);
    expect(pieceOf(run("jovem"), 12)?.height).toBe(9.25);
    expect(pieceOf(run("jovem"), 11)?.height).toBe(pieceOf(run("natural"), 11)?.height);
  });
});
