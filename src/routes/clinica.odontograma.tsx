import { createFileRoute } from "@tanstack/react-router";
import { Odontogram } from "@/components/odontogram/Odontogram";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/odontograma")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Odontograma 3D | Dr. Bruno Esteves" },
      { name: "description", content: "Área clínica com arcadas em 3D, anatomia de cada dente e plano por prioridade." },
      { property: "og:title", content: "Odontograma 3D | Dr. Bruno Esteves" },
      { property: "og:description", content: "Arcadas 3D, ficha do dente e orçamento por prioridade." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/clinica/odontograma") },
      { name: "referrer", content: "no-referrer" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "canonical", href: canonicalURL("/clinica/odontograma") },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" },
    ],
  }),
  component: Odontogram,
});
