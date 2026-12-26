import { createFileRoute } from "@tanstack/react-router";
import { OralScanBridge } from "@/components/OralScanBridge";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/oral-scan")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Oral Scan · ponte de captura | Dr. Bruno Esteves" },
    { name: "description", content: "Leituras do aparelho Oral Scan organizadas por dente e sensor, separando medida, estimada e não medida." },
    { property: "og:title", content: "Oral Scan · ponte de captura | Dr. Bruno Esteves" },
    { property: "og:description", content: "Leituras do aparelho por dente e sensor." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/oral-scan") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: OralScanBridge,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir a ponte de captura</h1><p>Recarregue a página e abra o arquivo novamente.</p></main>,
});
