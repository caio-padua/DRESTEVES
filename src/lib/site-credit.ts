import paxSymbol from "@/assets/pax-symbol-brushed-gold.webp.asset.json";
import paxOdontoLogo from "@/assets/pax-odonto-wordmark-gold.webp.asset.json";
import paxmktLogo from "@/assets/paxmkt-wordmark-gold.webp.asset.json";

/**
 * Credit links shown in the site footer. Both destinations belong to the
 * project's creator, so the footer keeps them in one shared module.
 */
export const siteCredit = {
  paxodonto: {
    brand: "PAX ODONTO",
    label: "Designed by PAX ODONTO",
    subtitle: "Clinical Intelligent System",
    subtitleLines: ["Clinical Intelligent System"],
    url: "https://paxmed.com.br",
    symbol: paxSymbol.url,
    logo: paxOdontoLogo.url,
  },
  paxmkt: {
    brand: "PAXMKT",
    label: "Designed by PAXMKT",
    subtitle: "Marketing Intelligence & Growth Strategy",
    subtitleLines: ["Marketing Intelligence", "& Growth Strategy"],
    url: "https://paxmkt.com.br",
    symbol: paxSymbol.url,
    logo: paxmktLogo.url,
  },
};
