import { createFileRoute } from "@tanstack/react-router";
import { ArchSplit } from "@/components/ArchSplit";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/separacao")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Gengiva e dentes separados | Dr. Bruno Esteves" },
    { name: "description", content: "A arcada escaneada do paciente em 3D, com a gengiva e cada dente separados, numerados e conferidos." },
    { property: "og:title", content: "Gengiva e dentes separados | Dr. Bruno Esteves" },
    { property: "og:description", content: "Arcada escaneada em 3D com gengiva e dentes separados." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/separacao") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: ArchSplit,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir a arcada separada</h1><p>Recarregue a página e abra o exame novamente.</p></main>,
});
