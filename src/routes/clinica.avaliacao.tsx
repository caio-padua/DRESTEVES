import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { z } from "zod";
import { ClinicalEvaluation } from "@/components/ClinicalEvaluation";
import type { EvaluationPreset } from "@/components/ClinicalEvaluation";
import { mirrorCounts } from "@/lib/veneer-pricing";
import { simulationOptions } from "@/lib/treatment-plan";
import { veneerMaterials } from "@/lib/veneer-materials";
import { canonicalURL } from "@/lib/seo";

const searchSchema = z.object({
  cor: z.string().optional(),
  arcada: z.string().optional(),
  dentes: z.coerce.number().optional(),
  material: z.string().optional(),
});

export const Route = createFileRoute("/clinica/avaliacao")({
  validateSearch: searchSchema,
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Avaliação clínica e plano de tratamento | Dr. Bruno Esteves" },
      { name: "description", content: "Área clínica para escolher uma simulação e preparar o plano de tratamento do paciente." },
      { property: "og:title", content: "Avaliação clínica | Dr. Bruno Esteves" },
      { property: "og:description", content: "Comparação de simulações e preparação do plano de tratamento." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/clinica/avaliacao") },
      { name: "robots", content: "noindex, nofollow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/clinica/avaliacao") }],
  }),
  component: EvaluationPage,
});

function EvaluationPage(): ReactNode {
  const search = Route.useSearch();
  const preset: EvaluationPreset = {
    cor: simulationOptions.find((o) => o.shade === search.cor)?.shade,
    arcada: search.arcada === "superior" || search.arcada === "inferior" || search.arcada === "ambas" ? search.arcada : undefined,
    dentes: mirrorCounts.find((c) => c === search.dentes),
    material: veneerMaterials.find((m) => m.name === search.material)?.name,
  };
  return <ClinicalEvaluation preset={preset} />;
}
