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
