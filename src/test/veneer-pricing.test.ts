import { describe, expect, it } from "vitest";
import { cardPlans, defaultCardConfig, mirroredTeeth, paymentPlans, quote, volumeDiscount } from "@/lib/veneer-pricing";

describe("lentes espelhadas", () => {
  it("2 superiores são os incisivos centrais", () => {
    expect(mirroredTeeth("superior", 2)).toEqual([11, 21]);
  });
  it("4 superiores incluem os laterais", () => {
    expect(mirroredTeeth("superior", 4)).toEqual([11, 12, 21, 22]);
  });
  it("ambas as arcadas dobram os dentes", () => {
    expect(mirroredTeeth("ambas", 2)).toEqual([11, 21, 31, 41]);
  });
});

describe("desconto por volume", () => {
  it("2 dentes não têm desconto", () => { expect(volumeDiscount(2)).toBe(0); });
  it("mais dentes, desconto maior", () => {
    expect(volumeDiscount(4)).toBeLessThan(volumeDiscount(8));
    expect(volumeDiscount(28)).toBe(0.2);
  });
  it("economia é a diferença para o preço cheio", () => {
    const q = quote(8, 100_000);
    expect(q.total).toBe(704_000);
    expect(q.saving).toBe(96_000);
  });
});

describe("forma de pagamento do modelo", () => {
  it("reproduz o DAO: 5% com entrada de 30% e saldo em 6x", () => {
    const p = paymentPlans(1_581_500)[0];
    expect(p?.entry).toBe(450_800);
    expect(p?.installment).toBe(175_300);
    expect(p?.total).toBe(1_502_600);
    expect(p?.perWeek).toBe(40_500);
    expect(p?.perDay).toBe(5900);
  });
  it("à vista tem 20% e sem parcelas", () => {
    const p = paymentPlans(1_581_500)[3];
    expect(p?.total).toBe(1_265_200);
    expect(p?.installment).toBe(0);
  });
});

describe("cartão de crédito", () => {
  it("clínica assume a taxa até 3x, sem juros e arredondado para cima", () => {
    const p = cardPlans(1_000_000)[2];
    expect(p?.feeFree).toBe(true);
    expect(p?.installment).toBe(333_400);
    expect(p?.total).toBe(1_000_200);
  });
  it("repassa a taxa ao paciente depois do limite assumido", () => {
    const p = cardPlans(1_000_000)[11];
    expect(p?.feeFree).toBe(false);
    expect(p?.installment).toBe(95_200);
    expect(p?.total).toBe(1_142_400);
  });
  it("sem repasse, 12x fica sem juros para o paciente", () => {
    const p = cardPlans(1_000_000, { ...defaultCardConfig, passFee: false })[11];
    expect(p?.feeFree).toBe(true);
    expect(p?.installment).toBe(83_400);
  });
});
