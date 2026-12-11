import type { ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Odontogram } from "@/components/odontogram/Odontogram";
import { canonicalURL } from "@/lib/seo";
import { defaultSimulation } from "@/lib/scan-simulation";
import type { Simulation } from "@/lib/scan-simulation";

const flag = z.coerce.string().pipe(z.enum(["0", "1"]));

const searchSchema = z.object({
  simulacao: flag.optional(),
  linha: z.coerce.number().min(0.15).max(0.85).optional(),
  gengiva: z.string().regex(/^#[0-9a-f]{6}$/iu).optional(),
  dentes: z.string().regex(/^#[0-9a-f]{6}$/iu).optional(),
  raizes: flag.optional(),
  polpa: flag.optional(),
  dente: z.coerce.number().int().optional(),
});

function toSimulation(search: z.infer<typeof searchSchema>): Simulation {
  return {
    enabled: search.simulacao === "1",
    gumLine: search.linha ?? defaultSimulation.gumLine,
    gumColor: search.gengiva ?? defaultSimulation.gumColor,
    toothColor: search.dentes ?? defaultSimulation.toothColor,
    roots: search.raizes === "1",
    pulp: search.polpa === "1",
  };
}

export const Route = createFileRoute("/clinica/odontograma")({
  staticData: { sitemap: "exclude-subtree" },
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Odontograma 3D | Dr. Bruno Esteves" },
      { name: "description", content: "Área clínica com arcadas em 3D, anatomia de cada dente e plano por prioridade." },
      { property: "og:title", content: "Odontograma 3D | Dr. Bruno Esteves" },
      { property: "og:description", content: "Arcadas 3D, ficha do dente e orçamento por prioridade." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/clinica/odontograma") },
      { name: "referrer", content: "no-referrer" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "canonical", href: canonicalURL("/clinica/odontograma") },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;600;800&display=swap" },
    ],
  }),
  component: OdontogramaPage,
});

function OdontogramaPage(): ReactNode {
  const search = Route.useSearch();
  const tooth = search.dente !== undefined && search.dente >= 11 && search.dente <= 48 ? search.dente : undefined;
  return <Odontogram initialSimulation={toSimulation(search)} initialTooth={tooth} />;
}
