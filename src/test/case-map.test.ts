import { describe, expect, it } from "vitest";
import { allowedDecisions, allowsLens, applyPatientReport, assembleBridges, confirmReported, decisions, draftIssues, emptyDraft, exampleLockDefaults, isAllowed, keepAndComplete, referenceTeeth, replaceAllLenses, setDecision, setLock, setState, teethInPlan, toCaseMap, toothOf, toothStates, checkCaseMap, readCaseMap, cervicalCheckOf, confirmCervical, fromCaseMap, hasTestCheck } from "@/lib/case-map";
import type { CaseDraft, Decision, ToothState } from "@/lib/case-map";
import { caseQuoteItems, caseTotals, defaultCaseChoice } from "@/lib/case-map-quote";
import { defaultCatalogPrices } from "@/lib/treatment-catalog";
import { defaultToothPrices } from "@/lib/veneer-pricing";

const locks = exampleLockDefaults;
const meta = { versao: 1, criadoEm: "2026-12-28T10:00:00.000Z", confirmadoPeloDentista: true, origem: "dentista" } as const;
const withStates = (states: Readonly<Record<number, ToothState>>): CaseDraft => Object.entries(states).reduce((d, [fdi, s]): CaseDraft => setState(d, Number(fdi), s), emptyDraft());
const decide = (draft: CaseDraft, picks: Readonly<Record<number, Decision>>): CaseDraft => Object.entries(picks).reduce((d, [fdi, x]): CaseDraft => setDecision(d, Number(fdi), x, locks), draft);

describe("mapa do caso · decisão permitida por estado", () => {
  it("segue a tabela da carta", () => {
    expect(allowedDecisions.natural).toEqual(["nao_mexer", "lente_nova", "coroa", "pilar_ponte", "ortodontia"]);
    expect(allowedDecisions.lente).toEqual(["manter", "trocar_lente", "coroa"]);
    expect(allowedDecisions.coroa).toEqual(["manter", "trocar_coroa"]);
    expect(allowedDecisions.restauracao).toEqual(["manter", "coroa", "lente_nova"]);
    expect(allowedDecisions.implante).toEqual(["manter", "trocar_coroa"]);
    expect(allowedDecisions.ausente).toEqual(["implante", "pontico", "deixar_espaco"]);
  });
  it("recusa toda combinação fora da tabela", () => {
    for (const s of toothStates) {
      for (const d of decisions) { expect(isAllowed(s, d)).toBe(allowedDecisions[s].includes(d)); }
    }
    const draft = emptyDraft();
    expect(setDecision(draft, 11, "trocar_lente", locks)).toBe(draft);
    expect(setDecision(withStates({ 11: "ausente" }), 11, "lente_nova", locks).teeth.find((t) => t.fdi === 11)?.decisao).toBe("deixar_espaco");
  });
  it("mudar o estado volta a decisão para a que não mexe", () => {
    const d = setState(decide(emptyDraft(), { 11: "lente_nova" }), 11, "lente");
    expect(toothOf(d, 11)).toMatchObject({ estadoAtual: "lente", decisao: "manter", trava: null, limites: null });
  });
});

describe("mapa do caso · três botões", () => {
  const mouth = withStates({ 11: "lente", 21: "lente", 12: "lente", 16: "coroa", 36: "ausente" });
  it("trocar todas: todo dente com lente vira trocar_lente e só eles entram no plano", () => {
    expect(teethInPlan(replaceAllLenses(mouth, locks))).toEqual([12, 11, 21]);
  });
  it("manter e completar: lente fica, natural da zona do sorriso ganha lente nova", () => {
    const d = keepAndComplete(mouth, locks);
    expect(referenceTeeth(d)).toEqual([12, 11, 21]);
    expect(teethInPlan(d)).toEqual([15, 14, 13, 22, 23, 24, 25, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35]);
    expect(toothOf(d, 16)?.decisao).toBe("manter");
    expect(toothOf(d, 26)?.decisao).toBe("nao_mexer");
  });
  it("completar não desfaz o que o dentista já decidiu num dente natural", () => {
    const d = keepAndComplete(decide(withStates({ 45: "ausente" }), { 44: "pilar_ponte", 45: "pontico", 46: "pilar_ponte" }), locks);
    expect(toothOf(d, 44)?.decisao).toBe("pilar_ponte");
    expect(assembleBridges(d.teeth).bridges).toHaveLength(1);
  });
  it("a zona do sorriso é a que o dentista escolheu", () => {
    const d = keepAndComplete({ ...mouth, smileZone: [13, 23] }, locks);
    expect(teethInPlan(d)).toEqual([13, 23]);
  });
});

describe("mapa do caso · ponte", () => {
  it("pôntico sem pilar avisa o que falta e bloqueia", () => {
    const d = decide(withStates({ 46: "ausente" }), { 46: "pontico", 45: "pilar_ponte" });
    expect(assembleBridges(d.teeth).bridges).toEqual([]);
    expect(draftIssues(d)).toContain("Pôntico 46: marque o 47 como pilar ou implante.");
  });
  it("pilares e pônticos viram um item só", () => {
    const d = decide(withStates({ 45: "ausente", 46: "ausente" }), { 44: "pilar_ponte", 45: "pontico", 46: "pontico", 47: "pilar_ponte" });
    expect(assembleBridges(d.teeth)).toEqual({ bridges: [{ pilares: [47, 44], ponticos: [46, 45] }], issues: [] });
    const items = caseQuoteItems(d, defaultCaseChoice);
    expect(items.map((i) => i.kind)).toEqual(["bridge"]);
  });
  it("implante novo serve de apoio e é cobrado sem coroa", () => {
    const d = decide(withStates({ 36: "ausente", 37: "ausente" }), { 35: "pilar_ponte", 36: "pontico", 37: "implante" });
    expect(assembleBridges(d.teeth).bridges).toEqual([{ pilares: [35, 37], ponticos: [36] }]);
    const implant = caseQuoteItems(d, defaultCaseChoice).find((i) => i.kind === "implant");
    expect(implant?.kind === "implant" && implant.implant.crown).toBe(false);
  });
  it("pilar sem pôntico vizinho bloqueia", () => {
    expect(draftIssues(decide(emptyDraft(), { 14: "pilar_ponte" }))).toContain("Pilar 14: falta um pôntico vizinho para formar a ponte.");
  });
  it("último dente da arcada não tem vizinho para apoiar", () => {
    const d = decide(withStates({ 18: "ausente" }), { 18: "pontico", 17: "pilar_ponte" });
    expect(draftIssues(d)[0]).toContain("não há dente vizinho na arcada");
  });
});

const price = (d: CaseDraft): ReturnType<typeof caseTotals> => caseTotals(d, defaultCaseChoice, defaultToothPrices, defaultCatalogPrices);

describe("mapa do caso · orçamento", () => {
  it("lentes novas nas duas arcadas excluem as lentes mantidas do plano e orçamento", () => {
    const draft = decide(withStates({ 21: "lente", 41: "lente" }), { 11: "lente_nova", 31: "lente_nova" });
    const map = toCaseMap(draft, meta);
    expect(teethInPlan(map)).toEqual([11, 31]);
    expect(referenceTeeth(map)).toEqual([21, 41]);
    expect([11, 31].map((fdi) => allowsLens(map, fdi))).toEqual([true, true]);
    expect([21, 41].map((fdi) => allowsLens(map, fdi))).toEqual([false, false]);
    expect(price(draft).lines.map((line) => line.tooth)).toEqual([11, 31]);
  });
  it("dente fora do plano nunca gera linha", () => {
    expect(price(withStates({ 11: "lente", 16: "coroa", 36: "implante", 46: "ausente" })).lines).toEqual([]);
  });
  it("trocar_lente gera duas linhas: remoção e lente nova", () => {
    const t = price(decide(withStates({ 11: "lente" }), { 11: "trocar_lente" }));
    expect(t.lines.map((l) => l.title)).toEqual(["Lente", "Remoção da lente existente"]);
    expect(t.pieces).toBe(1);
  });
  it("preço novo começa em 0 e é marcado para definir, não como valor final", () => {
    expect(defaultCatalogPrices.lensRemoval).toBe(0);
    expect(defaultCatalogPrices.bridge).toEqual({ abutment: 0, pontic: 0 });
    const t = price(decide(withStates({ 11: "lente", 45: "ausente" }), { 11: "trocar_lente", 44: "pilar_ponte", 45: "pontico", 46: "pilar_ponte" }));
    expect(t.unpriced).toBe(2);
    const defined = caseTotals(decide(withStates({ 45: "ausente" }), { 44: "pilar_ponte", 45: "pontico", 46: "pilar_ponte" }), defaultCaseChoice, defaultToothPrices, { ...defaultCatalogPrices, bridge: { abutment: 100_000, pontic: 80_000 } });
    expect(defined).toMatchObject({ total: 280_000, unpriced: 0, pieces: 1 });
  });
  it("ortodontia entra no plano sem peça nem linha", () => {
    const d = decide(emptyDraft(), { 13: "ortodontia" });
    expect(teethInPlan(d)).toEqual([13]);
    expect(price(d).lines).toEqual([]);
  });
});

describe("mapa do caso · trava e contrato", () => {
  it("peça nova recebe a trava padrão do tipo; dente sem peça não tem trava", () => {
    const d = decide(emptyDraft(), { 11: "lente_nova", 13: "ortodontia" });
    expect(toothOf(d, 11)).toMatchObject({ trava: "parcial", limites: { toleranciaMm: 0.1, trancados: ["margem", "cor"] } });
    expect(toothOf(d, 13)?.trava).toBeNull();
    expect(toothOf(setLock(d, 11, { trava: "fechado", limites: { toleranciaMm: 0.1, trancados: [] } }), 11)).toMatchObject({ trava: "fechado", limites: null });
    expect(setLock(d, 12, { trava: "fechado", limites: { toleranciaMm: 0.1, trancados: [] } })).toEqual(d);
  });
  it("gera pax-mapa-caso/1 válido e o validador aceita", () => {
    const d = decide(withStates({ 11: "lente", 45: "ausente" }), { 11: "trocar_lente", 44: "pilar_ponte", 45: "pontico", 46: "pilar_ponte" });
    const map = toCaseMap(d, meta);
    expect(map).toMatchObject({ contrato: "pax-mapa-caso/1", versao: 1, pontes: [{ pilares: [46, 44], ponticos: [45] }] });
    expect(readCaseMap(JSON.stringify(map))).toEqual({ ok: true, map });
    expect(allowsLens(map, 11)).toBe(true);
    expect(allowsLens(map, 12)).toBe(false);
  });
  it("validador recusa combinação inválida, ponte sem pilar e ponte que não corresponde aos dentes", () => {
    const map = toCaseMap(decide(emptyDraft(), { 11: "lente_nova" }), meta);
    const invalid = { ...map, dentes: map.dentes.map((t) => (t.fdi === 21 ? { ...t, decisao: "trocar_lente" } : t)) };
    expect(readCaseMap(JSON.stringify(invalid))).toMatchObject({ ok: false, errors: ["Dente 21: trocar_lente não vale para natural.", "Dente 21: escolha a trava do design."] });
    const noPillar = toCaseMap(decide(withStates({ 45: "ausente" }), { 45: "pontico" }), meta);
    expect(checkCaseMap(noPillar)).toMatchObject({ ok: false });
    expect(readCaseMap("{")).toEqual({ ok: false, errors: ["O arquivo não é um JSON válido."] });
    expect(checkCaseMap({ ...map, pontes: [{ pilares: [14, 16], ponticos: [15] }] })).toMatchObject({ ok: false, errors: ["As pontes informadas não correspondem aos pilares e pônticos dos dentes."] });
    expect(readCaseMap(JSON.stringify({ ...map, contrato: "outro" }))).toMatchObject({ ok: false });
  });
  it("trava parcial exige tolerância", () => {
    const d = setLock(decide(emptyDraft(), { 11: "lente_nova" }), 11, { trava: "parcial", limites: { toleranciaMm: 0, trancados: [] } });
    expect(draftIssues(d)).toEqual(["Dente 11: informe a tolerância entre 0,01 e 2 mm."]);
  });
});

describe("mapa do caso · informado pelo paciente", () => {
  it("chega marcado para confirmar e bloqueia até o dentista conferir", () => {
    const d = applyPatientReport(emptyDraft(), [{ fdi: 11, estado: "lente" }, { fdi: 36, estado: "ausente" }]);
    expect(toothOf(d, 11)).toMatchObject({ estadoAtual: "lente", decisao: "manter" });
    expect(d.reported).toEqual([11, 36]);
    expect(draftIssues(d)).toEqual(["Informado pelo paciente, confirmar: 11, 36."]);
    expect(draftIssues(confirmReported(d))).toEqual([]);
    expect(setState(d, 11, "natural").reported).toEqual([36]);
  });
});

describe("conferência da cervical no mapa", () => {
  it("guarda quem conferiu e quando, viaja no mapa confirmado e volta ao reabrir", () => {
    const check = { fdi: 13, por: "dentista", em: "2026-12-28T09:00:00.000Z", teste: false };
    const map = toCaseMap(confirmCervical(emptyDraft(), check), { versao: 1, criadoEm: "2026-12-28T10:00:00.000Z", confirmadoPeloDentista: true, origem: "dentista" });
    expect(cervicalCheckOf(map, 13)).toEqual(check);
    expect(cervicalCheckOf(map, 11)).toBeUndefined();
    expect(hasTestCheck(map)).toBe(false);
    const read = readCaseMap(JSON.stringify(map));
    expect(read.ok && fromCaseMap(read.map, []).cervical).toEqual([check]);
  });
  it("mudar o estado do dente derruba a conferência dele; mapa antigo sem o campo continua válido", () => {
    const draft = confirmCervical(emptyDraft(), { fdi: 13, por: "dentista", em: "2026-12-28T09:00:00.000Z", teste: true });
    expect(hasTestCheck(toCaseMap(draft, { versao: 1, criadoEm: "2026-12-28T10:00:00.000Z", confirmadoPeloDentista: true, origem: "dentista" }))).toBe(true);
    expect(setState(draft, 13, "coroa").cervical).toEqual([]);
    const old = toCaseMap(emptyDraft(), { versao: 1, criadoEm: "2026-12-28T10:00:00.000Z", confirmadoPeloDentista: true, origem: "dentista" });
    expect(old).not.toHaveProperty("cervicalConferida");
    expect(readCaseMap(JSON.stringify(old)).ok).toBe(true);
  });
});

