import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Camera, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { EvaluationLocation, evaluationFieldClass } from "@/components/EvaluationLocation";
import { EvaluationMedia } from "@/components/EvaluationMedia";
import { PatientToothReport } from "@/components/case-map/PatientToothReport";
import { evaluationData, evaluationMedia } from "@/lib/evaluation";
import { WhatsAppIcon } from "@/components/SocialLinks";
import { clinicContact } from "@/lib/clinic-contact";
import { controlClass } from "@/lib/control";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/avaliacao")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Avaliação do sorriso em Mogi das Cruzes | Dr. Bruno Esteves" },
      {
        name: "description",
        content:
          "Prepare seu pedido de avaliação estética com o Dr. Bruno Esteves em Mogi das Cruzes. Informe seus objetivos e selecione fotos do sorriso para análise individual.",
      },
      { property: "og:title", content: "Avaliação do sorriso em Mogi das Cruzes | Dr. Bruno Esteves" },
      {
        property: "og:description",
        content:
          "Prepare seus objetivos e fotos para uma avaliação individual de estética dental com o Dr. Bruno Esteves em Mogi das Cruzes.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/avaliacao") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/avaliacao") }],
  }),
  component: EvaluationRequest,
});

const stages = ["Seus dados", "Fotos e vídeo", "Revisar pedido"];

function EvaluationRequest(): ReactNode {
  const [step, setStep] = useState(0);
  const [data, setData] = useState(() => ({
    ...evaluationData(new FormData()),
    goal_label: "",
    contact_period_label: "",
  }));
  const [files, setFiles] = useState<Record<string, Array<File>>>({});
  const [prepared, setPrepared] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const attachmentCount = Object.values(files).reduce((total, list) => total + list.length, 0);

  function move(next: number): void {
    const form = formRef.current;
    if (form === null) {
      return;
    }
    if (next > step) {
      const fields = form.querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >(
        `[data-step="${step}"] input, [data-step="${step}"] select, [data-step="${step}"] textarea`,
      );
      for (const field of fields) {
        if (!field.reportValidity()) {
          return;
        }
      }
    }
    setData({
      ...evaluationData(new FormData(form)),
      goal_label:
        form.querySelector<HTMLSelectElement>('[name="goal"]')?.selectedOptions[0]?.text ?? "",
      contact_period_label:
        form.querySelector<HTMLSelectElement>('[name="contactPeriod"]')?.selectedOptions[0]?.text ??
        "",
    });
    setPrepared(false);
    setStep(next);
    headingRef.current?.focus();
    headingRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (step < 2) {
      move(step + 1);
      return;
    }
    const consent = event.currentTarget.querySelector<HTMLInputElement>('[name="mediaConsent"]');
    if (consent !== null && !consent.reportValidity()) {
      return;
    }
    // Integration boundary: each named input maps directly to its PaxMed multipart field.
    // No network upload or persistence until the user provides the external endpoint.
    setPrepared(true);
  }

  function updateFile(key: string, list: Array<File>): void {
    setFiles((current) => ({ ...current, [key]: list }));
    setPrepared(false);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-primary/25 bg-card/60">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-4">
          <Link to="/" aria-label="Dr. Esteves — início" className="flex items-center gap-3">
            <span className="steel-frame flex size-11 shrink-0 items-center justify-center rounded-lg font-display text-2xl text-primary">
              BE
            </span>
            <span className="text-steel font-display text-xl sm:text-2xl">Dr. Esteves</span>
          </Link>
          <Button asChild variant="outline" className={`bevel-button ${controlClass}`}>
            <Link to="/">
              <ArrowLeft size={15} />
              Voltar ao site
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8 md:px-8 md:py-12">
        <div className="mb-8 text-center">
          <p className="text-xs text-primary">DR. BRUNO ESTEVES · ODONTOLOGIA ESTÉTICA</p>
          <h1 className="mt-3 font-display text-4xl md:text-5xl">Sua avaliação estética</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Seu sorriso, seus objetivos e um cuidado individual.
          </p>
        </div>
        <nav
          aria-label="Etapas da avaliação"
          className="mb-8 grid grid-cols-3 border-b border-border"
        >
          {stages.map((title, index) => (
            <Button
              key={title}
              type="button"
              variant="ghost"
              aria-current={step === index ? "step" : undefined}
              disabled={index > step}
              onClick={() => {
                move(index);
              }}
              className={`h-auto min-h-16 flex-col gap-2 rounded-none border-b-2 px-1 py-3 text-xs sm:flex-row sm:text-sm ${step === index ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${step > index ? "border-primary bg-primary text-primary-foreground" : "border-current"}`}
              >
                {step > index ? <Check size={14} /> : index + 1}
              </span>
              <span className="whitespace-normal text-center">{title}</span>
            </Button>
          ))}
        </nav>
        <form ref={formRef} onSubmit={onSubmit} noValidate>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="mb-6 scroll-mt-6 font-display text-3xl outline-none"
          >
            {stages[step]}
          </h2>
          <section data-step="0" hidden={step !== 0} aria-label="Seus dados">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-sm text-muted-foreground">Nome completo</span>
                <input
                  name="name"
                  autoComplete="name"
                  required
                  placeholder="Como você se chama?"
                  className={evaluationFieldClass}
                />
              </label>
              <label className="block">
                <span className="text-sm text-muted-foreground">WhatsApp</span>
                <input
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  placeholder="(11) 99999-9999"
                  className={evaluationFieldClass}
                />
              </label>
              <label className="block">
                <span className="text-sm text-muted-foreground">E-mail</span>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="voce@email.com"
                  className={evaluationFieldClass}
                />
              </label>
              <EvaluationLocation />
              <label className="block">
                <span className="text-sm text-muted-foreground">Melhor período para contato</span>
                <select
                  name="contactPeriod"
                  required
                  defaultValue=""
                  className={evaluationFieldClass}
                >
                  <option value="" disabled>
                    Selecione
                  </option>
                  <option value="morning">Manhã</option>
                  <option value="afternoon">Tarde</option>
                  <option value="evening">Noite</option>
                </select>
              </label>
              <label className="block">
                <span className="text-sm text-muted-foreground">Principal objetivo</span>
                <select name="goal" required defaultValue="" className={evaluationFieldClass}>
                  <option value="" disabled>
                    Selecione
                  </option>
                  <option value="porcelain-veneers">Facetas de porcelana</option>
                  <option value="dental-contact-lenses">Lentes de contato dental</option>
                  <option value="smile-aesthetics">Estética do sorriso</option>
                  <option value="guidance">Preciso de orientação</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm text-muted-foreground">
                  O que gostaria de melhorar? <span className="text-xs">(opcional)</span>
                </span>
                <textarea
                  name="message"
                  rows={3}
                  placeholder="Cor, formato, espaços entre os dentes…"
                  className={`${evaluationFieldClass} resize-y`}
                />
              </label>
              <PatientToothReport />
            </div>
          </section>
          <section data-step="1" hidden={step !== 1} aria-label="Fotos e vídeo">
            <div className="mb-6 border-y border-primary/25 py-5">
              <h3 className="flex items-center gap-2 text-sm font-medium text-primary">
                <Camera size={18} />
                Antes de fotografar
              </h3>
              <ul className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                <li>• Luz natural de frente e fundo neutro.</li>
                <li>• Limpe a lente e desligue os filtros.</li>
                <li>• Sem óculos escuros; cabelo longe do rosto.</li>
                <li>• Use a câmera traseira ou peça ajuda.</li>
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                Fotos: JPG, PNG ou WebP, até 15 MB cada. Vídeo: MP4, MOV ou WebM, até 100 MB. Os
                anexos são opcionais e ajudam na análise inicial, que não substitui a consulta
                presencial.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {evaluationMedia.map((slot) => (
                <EvaluationMedia key={slot.key} slot={slot} onChange={updateFile} />
              ))}
            </div>
            <p className="mt-4 text-sm text-primary" role="status">
              {attachmentCount} {attachmentCount === 1 ? "arquivo selecionado" : "arquivos selecionados"}
            </p>
          </section>
          <section data-step="2" hidden={step !== 2} aria-label="Revisar pedido">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-medium text-primary">Dados de contato</h3>
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  move(0);
                }}
              >
                Editar dados
              </Button>
            </div>
            <dl className="grid gap-5 py-6 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Nome</dt>
                <dd className="mt-1 break-words">{data["name"]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Cidade / estado</dt>
                <dd className="mt-1">
                  {data["city_name"]} / {data["state"]}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">WhatsApp</dt>
                <dd className="mt-1">{data["phone"]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">E-mail</dt>
                <dd className="mt-1 break-all">{data["email"]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Objetivo</dt>
                <dd className="mt-1">{data["goal_label"]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Período de contato</dt>
                <dd className="mt-1">{data["contact_period_label"]}</dd>
              </div>
              {data["message"] === "" ? null : (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">O que deseja melhorar</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words">{data["message"]}</dd>
                </div>
              )}
            </dl>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-medium text-primary">
                Fotos e vídeo · {attachmentCount}
              </h3>
              <Button
                type="button"
                variant="link"
                onClick={() => {
                  move(1);
                }}
              >
                Editar anexos
              </Button>
            </div>
            <ul className="grid gap-3 py-5 text-sm sm:grid-cols-2">
              {evaluationMedia.map((slot) => (
                <li key={slot.key} className="flex min-w-0 items-center gap-2">
                  {(files[slot.key]?.length ?? 0) > 0 ? (
                    <Check size={15} className="shrink-0 text-primary" />
                  ) : (
                    <span className="size-3 shrink-0 rounded-full border border-muted-foreground/50" />
                  )}
                  <span className="min-w-0">
                    <span className="block">{slot.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {(files[slot.key]?.length ?? 0) > 0
                        ? (files[slot.key] ?? []).map((file) => file.name).join(", ")
                        : "Não anexado"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <label className="mt-3 flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
              <input
                type="checkbox"
                name="mediaConsent"
                required
                className="mt-1 size-4 shrink-0 accent-primary"
              />
              <span>
                Autorizo o contato da equipe e a análise dos dados, fotos e vídeo pelo Dr. Bruno
                Esteves para esta avaliação, sem autorização para divulgação.
              </span>
            </label>
            {prepared ? (
              <div role="status" className="mt-6 rounded-lg border border-primary/40 bg-card p-5">
                <h3 className="font-medium text-primary">
                  Pedido preparado nesta página · sem envio à clínica.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Envio pelo PaxMed indisponível. Seus dados e anexos permanecem
                  apenas nesta página e serão descartados ao sair ou recarregar.
                </p>
              </div>
            ) : null}
          </section>
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-6">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                className={`bevel-button ${controlClass}`}
                onClick={() => {
                  move(step - 1);
                }}
              >
                <ArrowLeft size={16} />
                Voltar
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Etapa 1 de 3</span>
            )}
            <Button
              type="submit"
              className={`bevel-button bevel-gold max-w-full ${controlClass}`}
            >
              {step === 0
                ? "Continuar para fotos"
                : step === 1
                  ? "Revisar pedido"
                  : "Preparar pedido"}
              <ArrowRight size={16} />
            </Button>
          </div>
        </form>
        <footer className="mt-7 flex flex-col justify-between gap-4 border-t border-border pt-5 text-xs text-muted-foreground sm:flex-row">
          <span className="flex items-start gap-2">
            <ShieldCheck size={16} className="shrink-0 text-primary" />
            Nenhum dado ou arquivo será enviado nesta etapa.
          </span>
          <a
            href={clinicContact.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 text-primary"
          >
            <WhatsAppIcon />
            Falar com a equipe
          </a>
        </footer>
      </main>
    </div>
  );
}
