import { createFileRoute } from "@tanstack/react-router";
import { ClinicalEvaluation } from "@/components/ClinicalEvaluation";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/avaliacao")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Avaliação clínica e plano de tratamento | Dr. Bruno Esteves" },
      { name: "description", content: "Demonstração da área clínica para escolher uma simulação e preparar o plano de tratamento do paciente." },
      { property: "og:title", content: "Avaliação clínica | Dr. Bruno Esteves" },
      { property: "og:description", content: "Comparação de simulações e preparação do plano de tratamento." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/clinica/avaliacao") },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/clinica/avaliacao") }],
  }),
  component: ClinicalEvaluation,
});
