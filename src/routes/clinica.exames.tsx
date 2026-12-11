import { createFileRoute } from "@tanstack/react-router";
import { ExamCenter } from "@/components/ExamCenter";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/exames")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Central de fotos e exames | Dr. Bruno Esteves" },
    { name: "description", content: "Central privada de exames odontológicos, escaneamentos e solicitações." },
    { property: "og:title", content: "Central de fotos e exames | Dr. Bruno Esteves" },
    { property: "og:description", content: "Recebimento e organização de exames odontológicos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/exames") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: ExamCenter,
  errorComponent: () => <main className="pax-console min-h-screen p-6"><h1 className="pax-title">Não foi possível abrir este espaço</h1><p>Verifique se o link privado está correto e dentro da validade.</p></main>,
});
