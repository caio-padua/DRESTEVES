import { createFileRoute } from "@tanstack/react-router";
import { EngineRuns } from "@/components/EngineRuns";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/vistorias")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Vistorias do motor | Dr. Bruno Esteves" },
    { name: "description", content: "Registro datado das vistorias de separação, lente e coroa no escaneamento real." },
    { property: "og:title", content: "Vistorias do motor | Dr. Bruno Esteves" },
    { property: "og:description", content: "Registro datado das vistorias de separação, lente e coroa." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/vistorias") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: EngineRuns,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir as vistorias</h1><p>Recarregue a página.</p></main>,
});
