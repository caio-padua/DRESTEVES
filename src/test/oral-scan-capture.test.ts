import { describe, expect, it } from "vitest";
import { defaultAccess, featureAccess } from "@/lib/device-access";
import { CAPTURE_CONTRACT, coverage, isFdiTooth, originOf, parsePacket, resolveReading, simulatedPacket } from "@/lib/oral-scan-capture";
import type { CapturePacket, Reading } from "@/lib/oral-scan-capture";

const reading = (over: Partial<Reading>): Reading => ({ id: "r1", sensor: "ultrasound", origin: "measured", tooth: 11, face: "vestibular", quantity: "thickness", value: 1.2, unit: "mm", uncertainty: 0.1, position: [0, 0, 0], direction: [0, 1, 0], at: 0, ...over });
const packet = (over: Partial<CapturePacket>): CapturePacket => ({ contract: CAPTURE_CONTRACT, device: { model: "Oral Scan", serial: "A1" }, capturedAt: "2026-12-26T12:00:00Z", simulated: false, calibration: { id: "cal-1", date: "2026-12-20" }, frame: "arch", readings: [reading({})], ...over });

describe("contrato de captura do Oral Scan", () => {
  it("aceita uma captura completa e recusa contrato, sensor ou dente fora da regra", () => {
    expect(parsePacket(JSON.stringify(packet({}))).packet?.readings).toHaveLength(1);
    expect(parsePacket("{").errors).toEqual(["O arquivo não é um JSON válido."]);
    expect(parsePacket(JSON.stringify({ ...packet({}), contract: "outro/9" })).packet).toBeNull();
    expect(parsePacket(JSON.stringify(packet({ readings: [reading({ tooth: 19 })] }))).packet).toBeNull();
    expect(parsePacket(JSON.stringify({ ...packet({}), readings: [{ ...reading({}), sensor: "raio-x" }] })).packet).toBeNull();
    expect(isFdiTooth(48)).toBe(true); expect(isFdiTooth(51)).toBe(false);
  });
  it("só conta como medida a leitura com valor, calibração, posição, direção e incerteza", () => {
    expect(resolveReading(reading({}), packet({}))).toEqual({ origin: "measured", reason: null });
    expect(resolveReading(reading({}), packet({ calibration: null })).origin).toBe("estimated");
    expect(resolveReading(reading({ position: null }), packet({})).origin).toBe("estimated");
    expect(resolveReading(reading({ direction: null }), packet({})).origin).toBe("estimated");
    expect(resolveReading(reading({ uncertainty: null }), packet({})).origin).toBe("estimated");
    expect(resolveReading(reading({ value: null }), packet({})).origin).toBe("unmeasured");
    expect(resolveReading(reading({ origin: "estimated" }), packet({}))).toEqual({ origin: "estimated", reason: null });
  });
  it("leitura simulada nunca vira medida", () => {
    const sim = simulatedPacket();
    expect(parsePacket(JSON.stringify(sim)).packet).not.toBeNull();
    expect(coverage(sim).totals.measured).toBe(0);
    expect(resolveReading(reading({}), packet({ simulated: true }))).toEqual({ origin: "estimated", reason: "Leitura simulada" });
  });
  it("junta por dente e sensor, fica com a melhor origem e o que não chegou é não medido", () => {
    const cover = coverage(packet({ readings: [reading({ id: "a", origin: "estimated" }), reading({ id: "b" }), reading({ id: "c", tooth: null }), reading({ id: "d", tooth: 21, sensor: "green-laser", value: null })] }));
    expect(originOf(cover, 11, "ultrasound")).toBe("measured");
    expect(originOf(cover, 21, "green-laser")).toBe("unmeasured");
    expect(originOf(cover, 36, "red-laser")).toBe("unmeasured");
    expect(cover.unplaced).toHaveLength(1);
    expect(cover.totals).toEqual({ measured: 2, estimated: 1, unmeasured: 1 });
  });
});

describe("celular e computador", () => {
  it("o celular mostra o que não é cobrado e manda arquivo e pedido pelo sistema", () => {
    expect(featureAccess(defaultAccess, "live-readings", "phone")).toBe("open");
    expect(featureAccess(defaultAccess, "arch-3d", "phone")).toBe("open");
    expect(featureAccess(defaultAccess, "stl", "phone")).toBe("system");
    expect(featureAccess(defaultAccess, "lab-order", "phone")).toBe("system");
    expect(featureAccess(defaultAccess, "stl", "computer")).toBe("open");
    expect(featureAccess(defaultAccess, "inexistente", "phone")).toBeNull();
  });
  it("com autonomia oferecida, gerar no celular vira adicional pago e o resto não muda", () => {
    const policy = { ...defaultAccess, phoneAutonomy: true };
    expect(featureAccess(policy, "stl", "phone")).toBe("extra");
    expect(featureAccess(policy, "live-readings", "phone")).toBe("open");
  });
});
