import { useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { clinicFitDraft, exampleFitDefaults, fitDefaultOrigins, updateClinicFitDraft } from "@/lib/fit-defaults";
import type { FitDefaults } from "@/lib/fit-defaults";
import { useFitPlanning } from "@/lib/fit-planning";
import { Link } from "@tanstack/react-router";

const field = "h-10 w-full rounded-md border border-border bg-background px-3 text-sm";
const mm = (value: number): string => value.toFixed(3).replace(".", ",") + " mm";

/** Clinic planning drafts; permanent authenticated clinic settings belong to PaxMed.
 * @returns Editor for session-only planning defaults.
 */
export function FitDefaultSettings(): ReactNode {
  const planning = useFitPlanning();
  const { drafts, plan } = planning;
  const [reference, setReference] = useState(plan.clinicReference ?? "");
  const [cement, setCement] = useState(String(plan.settings.cementMm));
  const [contact, setContact] = useState(String(plan.settings.contactMm));
  const [prescribed, setPrescribed] = useState(plan.settings.origin === "prescribed");
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState<FitDefaults | null>(plan.clinicReference === null ? null : plan.settings);
  function load(key: string): void {
    const values = clinicFitDraft(drafts, key);
    setCement(String(values.cementMm)); setContact(String(values.contactMm));
    setPrescribed(values.origin === "prescribed"); setApplied(drafts.get(key.trim()) ?? null); setError(null);
  }
  function apply(): void {
    if (cement.trim() === "" || contact.trim() === "") { setError("Preencha folga e contato em milímetros."); return; }
    try {
      const next = updateClinicFitDraft(drafts, reference, { cementMm: Number(cement), contactMm: Number(contact), origin: prescribed ? "prescribed" : "example" });
      const values = clinicFitDraft(next, reference);
      planning.apply(reference, values); setApplied(values); setError(null);
    } catch { setError("Informe a clínica, folga maior que 0 até 0,5 mm e contato de 0 até 0,5 mm. Limites técnicos, não critérios clínicos."); }
  }
  return (
    <section aria-labelledby="cfg-fit" className="bevel-panel rounded-lg bg-card/70 p-5 sm:p-6 lg:col-span-3">
      <h2 id="cfg-fit" className="font-display text-2xl">Folga e contato por clínica</h2>
      <p className="mt-2 text-sm text-muted-foreground">Padrões de planejamento ajustáveis. Não substituem as medidas do escaneamento nem liberam uma peça para fabricação.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="grid gap-1 text-sm">Referência da clínica (rascunho)<input className={field} maxLength={120} value={reference} onChange={(event): void => { const key = event.target.value; setReference(key); load(key); }} /></label>
        <label className="grid gap-1 text-sm">Folga de cimento (mm)<input className={field} type="number" min="0.001" max="0.5" step="0.001" value={cement} onChange={(event): void => { setCement(event.target.value); setApplied(null); }} /></label>
        <label className="grid gap-1 text-sm">Separação no contato proximal (mm)<input className={field} type="number" min="0" max="0.5" step="0.001" value={contact} onChange={(event): void => { setContact(event.target.value); setApplied(null); }} /></label>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Contato: 0 mm = alvo de encostar; positivo = espaço planejado entre superfícies vizinhas. Não representa força de contato nem ajuste oclusal.</p>
      <label className="mt-4 flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={prescribed} onChange={(event): void => { setPrescribed(event.target.checked); setApplied(null); }} />Usar como padrão informado pelo dentista</label>
      <p className="mt-2 text-sm text-primary">{fitDefaultOrigins[prescribed ? "prescribed" : "example"]}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="button" className={`bevel-button bevel-gold ${controlClass}`} onClick={apply}>Aplicar ao rascunho da clínica</Button>
        <Button type="button" variant="outline" className={`bevel-button ${controlClass}`} onClick={(): void => { setCement(String(exampleFitDefaults.cementMm)); setContact(String(exampleFitDefaults.contactMm)); setPrescribed(false); setApplied(null); setError(null); }}>Restaurar exemplos</Button>
        <Button asChild variant="outline" className={`bevel-button ${controlClass}`}><Link to="/clinica/prova">Ver padrões na prova</Link></Button>
      </div>
      {error === null ? null : <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <p role="status" className="mt-3 text-sm text-primary">{applied === null ? "Alterações ainda não aplicadas ao rascunho." : `Rascunho de ${reference.trim()} · folga ${mm(applied.cementMm)} · contato ${mm(applied.contactMm)} · ${fitDefaultOrigins[applied.origin]}`}</p>
      <p className="mt-2 text-sm">Perfil ativo nos geradores: {plan.clinicReference ?? "valores de exemplo iniciais"}. Editar os campos não altera o perfil até clicar em Aplicar.</p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="font-semibold">Valor de exemplo</dt><dd className="text-muted-foreground">Folga inicial 0,05 mm; contato inicial 0 mm. Referências editáveis, não recomendação clínica universal.</dd></div>
        <div><dt className="font-semibold">Parâmetro clínico informado</dt><dd className="text-muted-foreground">Alvo escolhido pelo dentista para planejar. Marcar a opção acima não transforma o número em medida.</dd></div>
        <div><dt className="font-semibold">Medida do exame</dt><dd className="text-muted-foreground">Resultado obtido na geometria, com origem e data em Prova na boca. Não é alterado por estes padrões.</dd></div>
      </dl>
      <p className="mt-4 text-xs text-muted-foreground">Rascunhos compartilhados durante a navegação nesta sessão; recarregar a página os descarta. A referência não autentica a clínica. Gravação permanente aguarda integração autenticada PaxMed. Lentes recebem a folga e o limite proximal; coroas recebem o limite proximal, e a folga somente quando o apoio bruto para cimentação é escolhido — encaixes de fabricante são preservados. As peças existentes permanecem inalteradas.</p>
    </section>
  );
}