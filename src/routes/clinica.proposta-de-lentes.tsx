import { createFileRoute } from "@tanstack/react-router";
import { LensProposal } from "@/components/lens-proposal/LensProposal";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/proposta-de-lentes")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Proposição de lentes | Dr. Bruno Esteves" },
    { name: "description", content: "Três propostas de lentes por arcada: borda, face, largura, linha média e gengiva, dente a dente." },
    { property: "og:title", content: "Proposição de lentes | Dr. Bruno Esteves" },
    { property: "og:description", content: "Propostas de lentes com alinhamento, linha média e gengivoplastia opcional." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/proposta-de-lentes") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: LensProposal,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir a proposição de lentes</h1><p>Recarregue a página.</p></main>,
});
