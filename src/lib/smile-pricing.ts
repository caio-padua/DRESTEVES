export const simulationCostSamplesCredits = [0.09308, 0.071064, 0.07452] as const;
export const simulationPriceMultiplier = 10;
export const simulationCreditUsdRate = 1;
export const simulationUsdBrlRate = 5.6887;
export const simulationAverageCostCredits =
  simulationCostSamplesCredits.reduce((total, cost) => total + cost, 0) / simulationCostSamplesCredits.length;
export const simulationPriceCents = Math.round(
  simulationAverageCostCredits * simulationPriceMultiplier * simulationCreditUsdRate * simulationUsdBrlRate * 100,
);
export const simulationPriceLabel = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
}).format(simulationPriceCents / 100);
// Gum simulation runs two image edits, so it costs twice the single-edit price.
export const gumSimulationEditCount = 2;
export const gumSimulationPriceCents = simulationPriceCents * gumSimulationEditCount;
export const gumSimulationPriceLabel = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
}).format(gumSimulationPriceCents / 100);
