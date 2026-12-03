import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import { WhatsAppIcon } from "@/components/SocialLinks";
import { clinicContact } from "@/lib/clinic-contact";
import veneersLab from "@/assets/veneers-lab.jpg.asset.json";

export const Route = createFileRoute("/avaliacao")({
  head: () => ({
    meta: [
      { title: "Avaliação Estética — Dr. Bruno Esteves" },
      {
        name: "description",
        content:
          "Conte o que deseja transformar no seu sorriso e solicite uma avaliação estética com o Dr. Bruno Esteves, especialista em facetas de porcelana.",
      },
      { property: "og:title", content: "Solicite sua avaliação estética — Dr. Bruno Esteves" },
      {
        property: "og:description",
        content: "O primeiro passo para um sorriso planejado de forma individual, com 20 anos de experiência em estética dental.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EvaluationRequest,
});

const fieldClass =
  "mt-2 w-full rounded-xl border border-input bg-background/55 px-4 py-3.5 text-base text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-primary focus:ring-2 focus:ring-primary/20";

const steps = [
  { number: "01", title: "Conte o que deseja", text: "Compartilhe seu objetivo e como prefere ser contatado." },
  { number: "02", title: "Converse com a equipe", text: "A clínica organiza os próximos passos do seu atendimento." },
  { number: "03", title: "Receba seu plano", text: "O Dr. Bruno avalia seu sorriso e define um plano individual." },
];

function EvaluationRequest(): ReactNode {
  const [showIntegrationStatus, setShowIntegrationStatus] = useState(false);

  function onSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    setShowIntegrationStatus(true);
  }

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <header className="border-b border-primary/25 bg-background/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 md:px-8">
          <Link to="/" aria-label="Dr. Esteves — voltar ao início" className="flex items-center gap-3">
            <span className="steel-frame flex h-11 w-11 items-center justify-center rounded-xl">
              <span className="text-steel font-display text-2xl font-semibold tracking-tighter">BE</span>
            </span>
            <span className="hidden sm:block">
              <span className="text-steel block font-display text-xl leading-none tracking-[0.12em]">DR. ESTEVES</span>
              <span className="mt-1 block text-[0.48rem] tracking-[0.28em] text-muted-foreground uppercase">Odontologia estética</span>
            </span>
          </Link>
          <Link
            to="/"
            className="bevel-button inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-[0.62rem] tracking-[0.18em] whitespace-nowrap uppercase"
          >
            <ArrowLeft size={15} /> Voltar ao site
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-[90rem] lg:min-h-[calc(100svh-77px)] lg:grid-cols-[0.85fr_1.15fr]">
        <section className="relative flex flex-col justify-between overflow-hidden border-b border-border px-6 py-12 md:px-10 lg:border-r lg:border-b-0 lg:py-16">
          <div className="relative z-10">
            <p className="mb-5 text-[0.65rem] tracking-[0.4em] text-primary uppercase">Seu sorriso é único</p>
            <h1 className="max-w-xl font-display text-5xl leading-[0.98] md:text-6xl xl:text-7xl">
              Vamos planejar o seu <em className="text-gold">melhor sorriso.</em>
            </h1>
            <p className="mt-6 max-w-lg leading-relaxed font-light text-muted-foreground">
              Conte o que gostaria de transformar. Cada avaliação considera seu rosto, suas expectativas
              e a naturalidade que o seu sorriso merece.
            </p>

            <div className="mt-10 space-y-5">
              {steps.map((step) => (
                <div key={step.number} className="flex gap-4">
                  <span className="bevel-inset flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/35 font-display text-lg text-gold">
                    {step.number}
                  </span>
                  <div>
                    <h2 className="font-display text-2xl">{step.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-10 overflow-hidden rounded-2xl border border-primary/35">
            <img
              src={veneersLab.url}
              alt="Facetas de porcelana sendo cuidadosamente preparadas"
              className="h-40 w-full object-cover object-center md:h-48"
            />
            <div className="absolute inset-0 bg-linear-to-t from-background/75 via-transparent to-transparent" />
            <p className="absolute right-5 bottom-4 left-5 text-[0.6rem] tracking-[0.25em] text-foreground uppercase">
              Precisão artesanal · Planejamento digital
            </p>
          </div>
        </section>

        <section className="bg-card/45 px-5 py-12 md:px-10 lg:py-16">
          <div className="mx-auto max-w-2xl">
            <div className="mb-8">
              <p className="mb-3 text-[0.62rem] tracking-[0.35em] text-primary uppercase">Pedido de avaliação</p>
              <h2 className="font-display text-4xl md:text-5xl">Como podemos ajudar?</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Preencha os dados abaixo. Não envie exames ou informações médicas nesta etapa.
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase">Nome completo</span>
                  <input name="name" autoComplete="name" required placeholder="Como você se chama?" className={fieldClass} />
                </label>
                <label className="block">
                  <span className="text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase">WhatsApp</span>
                  <input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    placeholder="(11) 99999-9999"
                    className={fieldClass}
                  />
                </label>
                <label className="block">
                  <span className="text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase">E-mail</span>
                  <input
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    placeholder="voce@email.com"
                    className={fieldClass}
                  />
                </label>
                <label className="block">
                  <span className="text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase">Cidade e estado</span>
                  <input
                    name="location"
                    autoComplete="address-level2"
                    required
                    placeholder="Mogi das Cruzes · SP"
                    className={fieldClass}
                  />
                </label>
                <label className="block">
                  <span className="text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase">Melhor período para contato</span>
                  <select name="contactPeriod" required defaultValue="" className={fieldClass}>
                    <option value="" disabled>Selecione</option>
                    <option value="morning">Manhã</option>
                    <option value="afternoon">Tarde</option>
                    <option value="evening">Noite</option>
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase">Principal objetivo</span>
                  <select name="goal" required defaultValue="" className={fieldClass}>
                    <option value="" disabled>O que você gostaria de avaliar?</option>
                    <option value="porcelain-veneers">Facetas de porcelana</option>
                    <option value="dental-contact-lenses">Lentes de contato dental</option>
                    <option value="smile-aesthetics">Estética do sorriso</option>
                    <option value="guidance">Ainda não sei — preciso de orientação</option>
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase">O que gostaria de transformar?</span>
                  <textarea
                    name="message"
                    rows={4}
                    placeholder="Conte, com suas palavras, o que mais incomoda ou o que deseja melhorar no seu sorriso."
                    className={`${fieldClass} resize-none`}
                  />
                </label>
              </div>

              <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                <input type="checkbox" name="contactConsent" required className="mt-1 h-4 w-4 shrink-0 accent-primary" />
                <span>Autorizo a equipe do Dr. Bruno Esteves a entrar em contato sobre esta solicitação.</span>
              </label>

              <button
                type="submit"
                aria-describedby="integration-note"
                className="bevel-button bevel-gold flex w-full items-center justify-center gap-3 rounded-xl px-7 py-4 text-xs font-semibold tracking-[0.22em] uppercase"
              >
                Solicitar avaliação estética <ArrowRight size={17} />
              </button>

              <p id="integration-note" className="text-center text-xs leading-relaxed text-muted-foreground">
                O envio pelo formulário será ativado na integração com o PaxMed.
              </p>

              {showIntegrationStatus ? (
                <div role="status" className="bevel-inset rounded-xl border border-primary/35 bg-background/60 p-4 text-sm leading-relaxed">
                  <strong className="font-medium text-primary">Nenhum dado foi enviado ainda.</strong>
                  <p className="mt-1 text-muted-foreground">
                    A tela está pronta; a entrega dos pedidos começa quando o endpoint do PaxMed for conectado.
                  </p>
                </div>
              ) : null}
            </form>

            <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck size={16} className="text-primary" /> Seus dados ficam sob seu controle nesta etapa.
              </span>
              <a
                href={clinicContact.whatsapp}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-xs tracking-[0.12em] text-primary uppercase hover:underline"
              >
                <WhatsAppIcon /> Prefere o WhatsApp?
              </a>
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-xl bg-background/35 p-4 text-xs leading-relaxed text-muted-foreground">
              <Check size={16} className="mt-0.5 shrink-0 text-primary" />
              Atendimento com base em Mogi das Cruzes e também em consultório em São Paulo.
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
