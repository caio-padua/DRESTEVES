import { createFileRoute } from "@tanstack/react-router";
import { ArchPhotos } from "@/components/ArchPhotos";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/fotos")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Fotos da arcada | Dr. Bruno Esteves" },
    { name: "description", content: "Fotos clínicas privadas organizadas por vista para o planejamento da arcada." },
    { property: "og:title", content: "Fotos da arcada | Dr. Bruno Esteves" },
    { property: "og:description", content: "Fotos clínicas organizadas por vista." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/fotos") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: ArchPhotos,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir as fotos</h1><p>Verifique se o link privado está correto e dentro da validade.</p></main>,
});
