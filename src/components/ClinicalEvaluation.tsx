import { useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, CheckCircle2, ClipboardCheck, Eye, FileText, Send, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import logo from "@/assets/dr-esteves-logo.png.asset.json";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { evaluationFieldClass } from "@/components/EvaluationLocation";
import { controlClass } from "@/lib/control";
import { shadeImage } from "@/lib/shade-images";
import { createTreatmentPlanDraft, simulationOptions } from "@/lib/treatment-plan";
import { veneerMaterials } from "@/lib/veneer-materials";
import { mirrorCounts, mirroredTeeth } from "@/lib/veneer-pricing";
import type { Arch, MirrorCount } from "@/lib/veneer-pricing";
import { VeneerPricing } from "@/components/VeneerPricing";

const coverage: Record<MirrorCount, number> = { 2: 0.22, 4: 0.4, 6: 0.58, 8: 0.72, 10: 0.86, 14: 1 };
const arches: ReadonlyArray<{ id: Arch; label: string }> = [{ id: "superior", label: "Superior" }, { id: "inferior", label: "Inferior" }, { id: "ambas", label: "Ambas" }];

function clipFor(arch: Arch, count: MirrorCount): string {
  const side = `${String(((1 - coverage[count]) / 2) * 100)}%`;
  const top = arch === "inferior" ? "50%" : "0";
  const bottom = arch === "superior" ? "50%" : "0";
  return `inset(${top} ${side} ${bottom} ${side})`;
}

const beforeImage = shadeImage("smile-f", "natural-before-stained");
const initialMessage = "Olá! Analisei as simulações e preparei uma proposta inicial para conversarmos. A escolha do material e da cor depende da avaliação presencial e das características do seu sorriso.";

type SimulationChoiceProps = {
  shade: string;
  description: string;
  index: number;
  selected: boolean;
  onSelect: () => void;
};

function SimulationChoice({ shade, description, index, selected, onSelect }: SimulationChoiceProps): ReactNode {
  const afterImage = shadeImage("smile-f", `natural-${shade}`);
  return (
    <Button
      type="button"
      variant="ghost"
      aria-pressed={selected}
      aria-label={`Escolher simulação ${shade}`}
      onClick={onSelect}
      className={`bevel-panel relative block h-auto min-w-0 overflow-hidden whitespace-normal rounded-lg bg-background/50 p-3 text-left transition-all hover:-translate-y-1 hover:border-primary ${selected ? "border-primary shadow-panel" : ""}`}
    >
      {selected ? <span className="absolute top-2 right-2 z-10 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-floating" aria-hidden="true"><Check size={15} /></span> : null}
      <span className="mb-3 flex items-baseline justify-between gap-2 pr-8">
        <span className="font-display text-2xl text-gold">{shade}</span>
        <span className="text-[0.6rem] tracking-[0.14em] text-muted-foreground uppercase">Opção 0{index + 1}</span>
      </span>
      <span className="grid grid-cols-2 gap-2">
        <span className="min-w-0">
          <span className="mb-1 block text-[0.58rem] tracking-[0.12em] text-muted-foreground uppercase">Antes</span>
          <img src={beforeImage} alt="Modelo digital de sorriso antes do tratamento" className="aspect-[8/5] w-full rounded-md border border-border object-cover" />
        </span>
        <span className="min-w-0">
          <span className="mb-1 block text-[0.58rem] tracking-[0.12em] text-primary uppercase">Simulação</span>
          <img src={afterImage} alt={`Modelo digital de sorriso simulado na cor ${shade}`} className="aspect-[8/5] w-full rounded-md border border-primary/35 object-cover" />
        </span>
      </span>
      <span className="mt-3 block text-xs leading-relaxed text-muted-foreground">{description}</span>
      <span className={`mt-3 flex items-center gap-2 text-[0.62rem] font-medium tracking-[0.12em] uppercase ${selected ? "text-primary" : "text-muted-foreground"}`}>
        {selected ? <CheckCircle2 size={14} /> : <Eye size={14} />}
        {selected ? "Simulação escolhida" : "Comparar e escolher"}
      </span>
    </Button>
  );
}

export type EvaluationPreset = { cor?: string | undefined; arcada?: Arch | undefined; dentes?: MirrorCount | undefined; material?: string | undefined };

export function ClinicalEvaluation({ preset = {} }: { preset?: EvaluationPreset }): ReactNode {
  const [selectedShade, setSelectedShade] = useState(preset.cor ?? "BL2");
  const [material, setMaterial] = useState(preset.material ?? "Dissilicato de lítio");
  const [arch, setArch] = useState<Arch>(preset.arcada ?? "superior");
  const [mirror, setMirror] = useState<MirrorCount>(preset.dentes ?? 8);
  const selectedTeeth = mirroredTeeth(arch, mirror);
  const toothCount = String(selectedTeeth.length);
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [patientMessage, setPatientMessage] = useState(initialMessage);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [preparedPlan, setPreparedPlan] = useState<ReturnType<typeof createTreatmentPlanDraft> | null>(null);
  const selectedImage = shadeImage("smile-f", `natural-${selectedShade}`);

  function invalidatePreparedPlan(): void {
    setPreparedPlan(null);
  }

  function reviewPlan(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    setReviewOpen(true);
  }

  function preparePlan(): void {
    setPreparedPlan(createTreatmentPlanDraft({ simulation: selectedShade, material, toothCount, clinicalNotes, patientMessage }));
    setReviewOpen(false);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-primary/25 bg-card/70">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Link to="/" aria-label="Dr. Bruno Esteves — início" className="flex min-w-0 items-center gap-3">
            <img src={logo.url} alt="" className="h-11 w-11 shrink-0" />
            <span className="min-w-0">
              <span className="block truncate font-display text-xl text-gold uppercase sm:text-2xl">Dr. Bruno Esteves</span>
              <span className="hidden text-[0.56rem] tracking-[0.12em] text-muted-foreground uppercase sm:block">Odontologia Estética de Precisão</span>
            </span>
          </Link>
          <Button asChild variant="outline" className={`bevel-button ${controlClass} ml-auto mr-2 shrink-0 px-3 sm:px-5`}>
            <Link to="/clinica/consulta">Consulta</Link>
          </Button>
          <Button asChild variant="outline" className={`bevel-button ${controlClass} mr-2 shrink-0 px-3 sm:px-5`}>
            <Link to="/clinica/medidas">Medidas</Link>
          </Button>
          <Button asChild variant="outline" className={`bevel-button ${controlClass} mr-2 shrink-0 px-3 sm:px-5`}>
            <Link to="/clinica/odontograma">Odontograma 3D</Link>
          </Button>
          <Button asChild variant="outline" className={`bevel-button ${controlClass} mr-2 shrink-0 px-3 sm:px-5`}>
            <Link to="/clinica/configuracao">Configuração</Link>
          </Button>
          <Button asChild variant="outline" className={`bevel-button ${controlClass} shrink-0 px-3 sm:px-5`}>
            <Link to="/acesso"><ArrowLeft size={15} /><span className="hidden sm:inline">Área restrita</span><span className="sm:hidden">Voltar</span></Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-6 border-b border-primary/25 pb-7 md:flex-row md:items-end">
          <div>
            <p className="text-xs tracking-[0.2em] text-primary uppercase">Área clínica</p>
            <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">Avaliação e plano do sorriso</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">Compare as possibilidades, escolha a simulação mais adequada e prepare uma orientação clara para o paciente.</p>
          </div>
          <div className="bevel-panel flex items-center gap-3 rounded-lg bg-card/60 p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-background text-primary"><UserRound size={20} /></span>
            <span>
              <span className="block text-sm font-medium">Caso de referência</span>
              <span className="mt-1 block text-xs text-muted-foreground">Modelos digitais de sorriso · sem cadastro de paciente</span>
            </span>
          </div>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(20rem,0.85fr)]">
          <section aria-labelledby="simulation-choice-title" className="min-w-0">
            <div className="mb-5 flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/40 font-display text-lg text-primary">1</span>
              <div>
                <h2 id="simulation-choice-title" className="font-display text-3xl">Escolha a melhor simulação</h2>
                <p className="mt-1 text-sm text-muted-foreground">Toque em uma opção para levá-la ao plano de tratamento.</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {simulationOptions.map((option, index) => (
                <SimulationChoice
                  key={option.shade}
                  shade={option.shade}
                  description={option.description}
                  index={index}
                  selected={selectedShade === option.shade}
                  onSelect={() => { setSelectedShade(option.shade); invalidatePreparedPlan(); }}
                />
              ))}
            </div>

            <div className="glass-table mt-5" aria-live="polite">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-medium"><Sparkles size={16} className="text-primary" />Comparativo selecionado · {selectedShade}</h3>
                <span className="text-[0.6rem] tracking-[0.12em] text-muted-foreground uppercase">Simulação digital</span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-5">
                <figure className="min-w-0">
                  <figcaption className="mb-2 border-b border-primary/25 pb-2 text-center text-[0.62rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Antes · Manchado</figcaption>
                  <div className="smile-frame overflow-hidden rounded-lg"><img src={beforeImage} alt="Modelo digital antes, com dentes manchados" className="aspect-[8/5] w-full object-cover" /></div>
                </figure>
                <figure className="min-w-0">
                  <figcaption className="mb-2 border-b border-primary/25 pb-2 text-center text-[0.62rem] font-semibold tracking-[0.12em] text-primary uppercase">Simulação · {selectedShade}</figcaption>
                  <div className="smile-frame relative overflow-hidden rounded-lg"><img src={beforeImage} alt="" className="aspect-[8/5] w-full object-cover" /><img src={selectedImage} alt={`Simulação digital na cor ${selectedShade} em ${toothCount} dentes`} className="absolute inset-0 aspect-[8/5] w-full object-cover" style={{ clipPath: clipFor(arch, mirror) }} /></div>
                </figure>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Simulações não garantem o resultado clínico. A indicação final considera saúde bucal, mordida, estrutura dental e expectativa do paciente.</p>
            </div>
          </section>

          <aside className="bevel-panel min-w-0 rounded-lg bg-card/70 p-5 sm:p-6 lg:sticky lg:top-5" aria-labelledby="treatment-plan-title">
            <div className="mb-6 flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/40 font-display text-lg text-primary">2</span>
              <div>
                <h2 id="treatment-plan-title" className="font-display text-3xl">Plano de tratamento</h2>
                <p className="mt-1 text-sm text-muted-foreground">Orientação clínica para revisão e envio.</p>
              </div>
            </div>
            <form onSubmit={reviewPlan} className="grid gap-5">
              <label className="block">
                <span className="text-sm text-muted-foreground">Material indicado</span>
                <select required value={material} onChange={(event) => { setMaterial(event.target.value); invalidatePreparedPlan(); }} className={evaluationFieldClass}>
                  {veneerMaterials.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm text-muted-foreground">Cor escolhida</span>
                  <input readOnly value={selectedShade} aria-label="Cor escolhida" className={`${evaluationFieldClass} text-gold`} />
                </label>
                <div className="block">
                  <span className="text-sm text-muted-foreground">Nº de dentes</span>
                  <output aria-label="Número de dentes" className={`${evaluationFieldClass} flex items-center`}>{toothCount} · {selectedTeeth.join(" ")}</output>
                </div>
              </div>
              <fieldset>
                <legend className="text-sm text-muted-foreground">Arcada</legend>
                <div className="mt-1 grid grid-cols-3 gap-1">{arches.map((a) => <button key={a.id} type="button" aria-pressed={arch === a.id} onClick={() => { setArch(a.id); invalidatePreparedPlan(); }} className={`h-9 rounded-md border text-sm ${arch === a.id ? "border-primary bg-primary/15 text-primary" : "border-border"}`}>{a.label}</button>)}</div>
              </fieldset>
              <fieldset>
                <legend className="text-sm text-muted-foreground">Espelhado do centro · por arcada</legend>
                <div className="mt-1 grid grid-cols-6 gap-1">{mirrorCounts.map((c) => <button key={c} type="button" aria-pressed={mirror === c} onClick={() => { setMirror(c); invalidatePreparedPlan(); }} className={`h-9 rounded-md border text-sm ${mirror === c ? "border-primary bg-primary/15 text-primary" : "border-border"}`}>{c === 14 ? "Todos" : c}</button>)}</div>
              </fieldset>
              <label className="block">
                <span className="text-sm text-muted-foreground">Observações clínicas <span className="text-xs">(opcional)</span></span>
                <textarea rows={3} value={clinicalNotes} onChange={(event) => { setClinicalNotes(event.target.value); invalidatePreparedPlan(); }} placeholder="Estrutura dental, mordida, etapas ou cuidados a avaliar…" className={`${evaluationFieldClass} h-auto min-h-24 resize-y py-3`} />
              </label>
              <label className="block">
                <span className="text-sm text-muted-foreground">Mensagem para o paciente</span>
                <textarea required rows={5} value={patientMessage} onChange={(event) => { setPatientMessage(event.target.value); invalidatePreparedPlan(); }} className={`${evaluationFieldClass} h-auto min-h-32 resize-y py-3 leading-relaxed`} />
              </label>
              <Button type="submit" className={`bevel-button bevel-gold w-full ${controlClass}`}>
                <ClipboardCheck size={16} />Revisar para envio
              </Button>
            </form>
            {preparedPlan === null ? null : (
              <div role="status" className="mt-5 rounded-lg border border-primary/40 bg-background/60 p-4">
                <p className="flex items-center gap-2 text-sm font-medium text-primary"><CheckCircle2 size={16} />Plano {preparedPlan.shade} preparado</p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Rascunho local, sem entrega ao paciente. Envio pelo PaxMed indisponível; nenhum dado saiu desta página.</p>
              </div>
            )}
          </aside>
        </div>

        <VeneerPricing teeth={selectedTeeth.length} material={material} />

        <footer className="mt-8 flex items-start gap-2 border-t border-primary/20 pt-5 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck size={16} className="shrink-0 text-primary" />
          Caso de referência com modelos digitais. Acesso a dados de pacientes e entrega de planos pelo PaxMed indisponíveis.
        </footer>
      </main>

      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="bevel-panel max-h-[90vh] overflow-y-auto border-primary/40 bg-card sm:rounded-lg">
          <DialogHeader>
            <p className="text-[0.62rem] tracking-[0.2em] text-primary uppercase">Etapa 3 · revisão</p>
            <DialogTitle className="font-display text-3xl font-normal">Plano pronto para revisão</DialogTitle>
            <DialogDescription>Confira a simulação e a mensagem antes de preparar o envio ao paciente.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4 rounded-lg border border-primary/25 bg-background/50 p-3">
            <img src={selectedImage} alt={`Simulação escolhida ${selectedShade}`} className="aspect-[8/5] w-full rounded-md object-cover" />
            <dl className="grid gap-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Simulação</dt><dd className="font-medium text-primary">{selectedShade}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Dentes</dt><dd>{toothCount}</dd></div>
              <div><dt className="text-muted-foreground">Material</dt><dd className="mt-1">{material}</dd></div>
            </dl>
          </div>
          {clinicalNotes.trim() === "" ? null : <div><h3 className="flex items-center gap-2 text-sm font-medium text-primary"><FileText size={15} />Observações clínicas</h3><p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{clinicalNotes}</p></div>}
          <div>
            <h3 className="text-sm font-medium text-primary">Mensagem para o paciente</h3>
            <p className="mt-2 rounded-lg border border-border bg-background/50 p-4 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{patientMessage}</p>
          </div>
          <p className="rounded-lg border border-primary/25 p-3 text-xs leading-relaxed text-muted-foreground">O botão abaixo prepara um rascunho local. A entrega pelo PaxMed está indisponível; nenhum envio será realizado.</p>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button type="button" variant="outline" onClick={() => { setReviewOpen(false); }} className={`bevel-button ${controlClass}`}>Voltar e editar</Button>
            <Button type="button" onClick={preparePlan} className={`bevel-button bevel-gold ${controlClass}`}><Send size={15} />Preparar envio</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
