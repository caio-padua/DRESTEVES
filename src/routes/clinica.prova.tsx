import { createFileRoute } from "@tanstack/react-router";
import { FitProof } from "@/components/FitProof";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/prova")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Prova na boca | Dr. Bruno Esteves" },
    { name: "description", content: "A arcada escaneada do paciente em 3D, com a peça proposta encaixada, a boca fechada e a peça vista por dentro." },
    { property: "og:title", content: "Prova na boca | Dr. Bruno Esteves" },
    { property: "og:description", content: "Arcada escaneada em 3D com a peça proposta encaixada." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/prova") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: FitProof,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir a prova na boca</h1><p>Recarregue a página e abra o exame novamente.</p></main>,
});
