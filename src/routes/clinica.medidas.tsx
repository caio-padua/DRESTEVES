import { createFileRoute } from "@tanstack/react-router";
import { PeriodontalMeasures } from "@/components/PeriodontalMeasures";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/medidas")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Medidas com sonda periodontal | Dr. Bruno Esteves" },
      { name: "description", content: "Área clínica para registrar medidas com sonda e calcular recorte gengival e lentes." },
      { property: "og:title", content: "Medidas periodontais | Dr. Bruno Esteves" },
      { property: "og:description", content: "Registro de sondagem e planejamento de gengivoplastia e lentes." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/clinica/medidas") },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/clinica/medidas") }],
  }),
  component: PeriodontalMeasures,
});
