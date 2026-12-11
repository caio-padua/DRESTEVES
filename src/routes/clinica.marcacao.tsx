import { createFileRoute } from "@tanstack/react-router";
import { ToothMarking } from "@/components/odontogram/ToothMarking";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/marcacao")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Marcação dos dentes | Dr. Bruno Esteves" },
      { name: "description", content: "Área clínica para delimitar gengiva e cada dente no escaneamento." },
      { property: "og:title", content: "Marcação dos dentes | Dr. Bruno Esteves" },
      { property: "og:description", content: "Delimitação manual de dentes e gengiva." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/clinica/marcacao") },
      { name: "referrer", content: "no-referrer" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "canonical", href: canonicalURL("/clinica/marcacao") },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" },
    ],
  }),
  component: ToothMarking,
});
