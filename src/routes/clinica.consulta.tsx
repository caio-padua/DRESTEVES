import { createFileRoute } from "@tanstack/react-router";
import { ClinicalConsultation } from "@/components/ClinicalConsultation";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/consulta")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Consulta clínica | Dr. Bruno Esteves" },
      { name: "description", content: "Área clínica para simular gengiva e lentes a partir da foto do paciente." },
      { property: "og:title", content: "Consulta clínica | Dr. Bruno Esteves" },
      { property: "og:description", content: "Simulação de gengiva e lentes na consulta." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/clinica/consulta") },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/clinica/consulta") }],
  }),
  component: ClinicalConsultation,
});
