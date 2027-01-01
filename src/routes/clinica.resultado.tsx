import { createFileRoute } from "@tanstack/react-router";
import { ProposalResult } from "@/components/lens-proposal/ProposalResult";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/resultado")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Resultado na arcada | Dr. Bruno Esteves" },
    { name: "description", content: "A proposta de lentes gravada no exame, em antes e depois e na arcada escaneada." },
    { property: "og:title", content: "Resultado na arcada | Dr. Bruno Esteves" },
    { property: "og:description", content: "Antes e depois da proposta de lentes gravada." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/resultado") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: ProposalResult,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir o resultado</h1><p>Recarregue a página.</p></main>,
});
