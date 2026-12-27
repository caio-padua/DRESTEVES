import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useFitPlanning } from "@/lib/fit-planning";
import { fitDefaultOrigins } from "@/lib/fit-defaults";
const mm = (value: number): string => value.toFixed(3).replace(".", ",");

/** Shows planning targets separately from measured results.
 * @returns Active planning values and their origin.
 */
export function FitPlanSummary(): ReactNode {
  const { plan } = useFitPlanning();
  return <section aria-label="Padrões ativos de geração" className="pax-well pax-stack my-3 p-3 text-sm">
    <strong>Planejado · {plan.clinicReference ?? "valores iniciais"}</strong>
    <p>Folga {mm(plan.settings.cementMm)} mm · contato {mm(plan.settings.contactMm)} mm</p>
    <p className="pax-hint">{fitDefaultOrigins[plan.settings.origin]}</p>
    <p className="pax-hint">Novas peças usam estes alvos. Medidas e peças salvas não são reescritas. Contato é separação mínima, não força; o gerador não aumenta uma peça para fechar um espaço existente.</p>
    <p className="pax-hint">Contatos usam envolventes convexas de vizinhos reconstruídos: proteção conservadora, não leitura clínica do contato real. O afastamento facetado pode exceder ligeiramente o alvo.</p>
    <Link to="/clinica/configuracao" className="pax-key">Ajustar padrões de geração</Link>
  </section>;
}