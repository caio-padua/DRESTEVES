import { createFileRoute } from "@tanstack/react-router";
import { CaseMap } from "@/components/case-map/CaseMap";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/mapa-do-caso")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Mapa do caso | Dr. Bruno Esteves" },
    { name: "description", content: "Dente por dente: o que existe hoje, o que será feito, a trava do design, o orçamento e o arquivo do plano." },
    { property: "og:title", content: "Mapa do caso | Dr. Bruno Esteves" },
    { property: "og:description", content: "Plano dente por dente com orçamento e trava do design." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/mapa-do-caso") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: CaseMap,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir o mapa do caso</h1><p>Recarregue a página.</p></main>,
});
