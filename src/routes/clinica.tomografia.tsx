import { createFileRoute } from "@tanstack/react-router";
import { Tomography } from "@/components/Tomography";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/clinica/tomografia")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: [
    { title: "Simulação de tomografia | Dr. Bruno Esteves" },
    { name: "description", content: "Importação local de cortes DICOM, reconstrução 3D e comparação anatômica." },
    { property: "og:title", content: "Simulação de tomografia | Dr. Bruno Esteves" },
    { property: "og:description", content: "Visualização de tomografia odontológica e referência anatômica." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ], links: [{ rel: "canonical", href: canonicalURL("/clinica/tomografia") }, { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" }] }),
  component: Tomography,
});
