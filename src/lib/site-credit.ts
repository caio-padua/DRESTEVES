import paxSymbol from "@/assets/pax-symbol-champagne.webp.asset.json";
import paxmedLogo from "@/assets/paxmed-logo-champagne.webp.asset.json";
import paxmktLogo from "@/assets/paxmkt-logo-champagne.webp.asset.json";

/**
 * Credit links shown in the site footer. Both destinations belong to the
 * project's creator, so the footer keeps them in one shared module.
 */
export const siteCredit = {
  paxmed: {
    brand: "PAXMED",
    label: "Designed by PAXMED",
    subtitle: "Clinical Intelligent System",
    url: "https://paxmed.com.br",
    symbol: paxSymbol.url,
    logo: paxmedLogo.url,
  },
  paxmkt: {
    brand: "PAXMKT",
    label: "Designed by PAXMKT",
    subtitle: "Marketing Intelligence & Growth Strategy",
    url: "https://paxmkt.com.br",
    symbol: paxSymbol.url,
    logo: paxmktLogo.url,
  },
};
