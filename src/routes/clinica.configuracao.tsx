import { createFileRoute } from "@tanstack/react-router";
import { PricingSettings } from "@/components/PricingSettings";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/configuracao")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Configuração de preços | Dr. Bruno Esteves" },
      { name: "description", content: "Preço por dente, desconto por volume e desconto por forma de pagamento." },
      { property: "og:title", content: "Configuração | Dr. Bruno Esteves" },
      { property: "og:description", content: "Tabela de preços e regras de desconto da clínica." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/clinica/configuracao") },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/clinica/configuracao") }],
  }),
  component: PricingSettings,
});
