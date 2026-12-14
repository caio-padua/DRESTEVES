import brandLogo from "@/assets/esteves-gold.png.asset.json";
import beSymbol from "@/assets/be-symbol.png.asset.json";
import paxOdonto from "@/assets/pax-odonto-gold.png.asset.json";
import { PaxmedRasterGlow } from "@/components/PaxmedRasterGlow";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowDown, ArrowUpRight, MapPin } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { ClinicContact } from "@/components/ClinicContact";
import { InstagramIcon, SocialDock, SocialRow, WhatsAppIcon } from "@/components/SocialLinks";
import { EquipmentGallery } from "@/components/EquipmentGallery";
import { HomeLayers } from "@/components/HomeLayers";
import { SiteCredit } from "@/components/SiteCredit";
import { VeneerTechnique } from "@/components/VeneerTechnique";
import digitalBench from "@/assets/clinic-digital-workbench.jpg.asset.json";
import { clinicContact, clinicSocial } from "@/lib/clinic-contact";
import { instagramResults } from "@/lib/instagram-results";
import { controlClass } from "@/lib/control";
import { canonicalURL, dentistStructuredData } from "@/lib/seo";
import portrait from "@/assets/dr-esteves-portrait-v3.jpg.asset.json";
import consultorio from "@/assets/consultorio-panoramico.jpg";
import printer from "@/assets/printer-3d.jpg.asset.json";
import lab from "@/assets/veneers-lab.jpg.asset.json";
import beforeAfter from "@/assets/before-after-1.jpg.asset.json";
import g1 from "@/assets/guest-1.jpg.asset.json";
import g2 from "@/assets/guest-2.jpg.asset.json";
import g4 from "@/assets/guest-4.jpg.asset.json";
import g11 from "@/assets/guest-11.jpg.asset.json";
import g12 from "@/assets/guest-12.jpg.asset.json";
import g14 from "@/assets/guest-14.jpg.asset.json";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Dr. Bruno Esteves | Dentista em Mogi das Cruzes" },
      {
        name: "description",
        content:
          "Dr. Bruno Esteves, dentista com base em Mogi das Cruzes e atendimento também em São Paulo: odontologia estética, facetas de porcelana, lentes de contato dental e avaliação individual.",
      },
      { property: "og:title", content: "Dr. Bruno Esteves | Dentista em Mogi das Cruzes" },
      {
        property: "og:description",
        content: "Odontologia estética com Dr. Bruno Esteves em Mogi das Cruzes e São Paulo: facetas de porcelana, lentes de contato dental e avaliação individual.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/") }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(dentistStructuredData) }],
  }),
  component: Index,
});

const testimonials = [
  {
    quote:
      "Missão dada é missão cumprida. Meu sorriso ficou exatamente como eu imaginava — natural e marcante.",
    name: "Paciente — influenciador",
  },
  {
    quote:
      "Atendimento impecável do início ao fim. Em poucos dias eu já estava com o sorriso novo.",
    name: "Paciente — empresária",
  },
  {
    quote: "São anos de parceria e confiança. Não confio meu sorriso a mais ninguém.",
    name: "Paciente — atleta",
  },
];

const guests = [
  { img: g1, name: "Nara Paraguaia", handle: "naraparaguaia" },
  { img: g2, name: "Pet Jordan", handle: "petjordan" },
  { img: g4, name: "Caio Cunha", handle: "sejacaiocunha" },
  { img: g11, name: "Júlio Casal Nascimento", handle: "juliocasalnascimento" },
  { img: g12, name: "Corbucci", handle: "corbucciats" },
  { img: g14, name: "Pacientes & amigos", handle: "" },
];

const panel = "home-panel bevel-panel relative -mt-10 rounded-t-[2rem] md:rounded-t-[3rem]";

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: ReactNode }): ReactNode {
  return (
    <div className="mb-14 text-center">
      <p className="mb-4 text-xs tracking-[0.4em] text-primary uppercase">{eyebrow}</p>
      <h2 className="font-display text-4xl leading-tight md:text-6xl">{title}</h2>
      <div className="mx-auto mt-6 h-px w-24 bg-gold" />
    </div>
  );
}

function Index(): ReactNode {
  return (
    <div className="home-stage relative min-h-screen font-sans text-foreground">
      <div aria-hidden="true" className="fixed inset-0 -z-10">
        <img src={consultorio} alt="" className="h-full w-full object-cover" />
        <img src={digitalBench.url} alt="" className="backdrop-digital absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-background/35" />
      </div>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-primary/25 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:flex sm:justify-between md:px-6">
          <a href="#inicio" aria-label="Dr. Esteves — voltar ao início" className="group flex min-w-0 items-center gap-2 md:gap-3">
            <span className="brand-glow flex min-w-0 flex-col items-start">
              <PaxmedRasterGlow src={brandLogo.url} alt="Dr. Bruno Esteves" className="h-9 w-[135px] sm:h-11 sm:w-[165px]" />
              <span className="mt-1.5 block whitespace-nowrap text-[0.5rem] tracking-[0.2em] text-gold-soft/80 uppercase sm:text-[0.56rem]">Odontologia Estética de Precisão</span>
            </span>
          </a>
          <nav aria-label="Navegação principal" className="hidden shrink-0 gap-4 whitespace-nowrap text-[0.6rem] tracking-[0.15em] text-muted-foreground uppercase xl:flex">
            <Link to="/avaliacao" className="transition-colors hover:text-primary">Avaliação</Link>
            <a href="#facetas" className="transition-colors hover:text-primary">Facetas</a>
            <a href="#tecnica" className="transition-colors hover:text-primary">Técnica</a>
            <a href="#tecnologia" className="transition-colors hover:text-primary">Consultório</a>
            <a href="#antes-depois" className="transition-colors hover:text-primary">Antes & Depois</a>
            <a href="#celebridades" className="transition-colors hover:text-primary">Celebridades</a>
            <a href="#contato" className="transition-colors hover:text-primary">Como chegar</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/acesso"
              className={`bevel-button hidden text-foreground md:inline-flex ${controlClass}`}
            >
              Área restrita
            </Link>
            <a
              href={clinicContact.whatsapp}
              target="_blank"
              rel="noreferrer"
              className={`bevel-button bevel-gold inline-flex ${controlClass}`}
            >
              <WhatsAppIcon /> <span className="hidden sm:inline">Contato</span>
            </a>
          </div>
        </div>
      </header>

      <main>
      <section id="inicio" className="relative flex min-h-[620px] h-[calc(100svh-32px)] items-center overflow-hidden">
        <img
          src={portrait.url}
          alt="Dr. Bruno Esteves em seu consultório"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[30%_25%] md:left-[18%] md:w-[82%] md:object-[center_22%]"
        />
        <div className="absolute inset-0 bg-linear-to-r from-background via-background/80 to-background/25" />
        <div className="absolute inset-0 bg-linear-to-t from-background via-transparent to-background/35" />
        <div className="relative mx-auto w-full max-w-7xl px-6 pt-28 pb-16">
          <Reveal>
            <div className="mb-8 flex items-center gap-4">
              <span className="h-px w-12 bg-gold" />
              <p className="text-[0.7rem] tracking-[0.42em] text-primary uppercase">Dr. Bruno Esteves</p>
            </div>
            <p className="mb-6 text-xs tracking-[0.3em] text-muted-foreground uppercase">
              Pioneiro em lentes de contato dental · 20 anos · Brasil
            </p>
            <h1 className="max-w-3xl font-display text-5xl leading-[1.02] md:text-7xl lg:text-8xl">
              Dr. Bruno Esteves<br /><em className="text-gold">Sorrisos com identidade.</em>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-relaxed font-light text-muted-foreground md:text-lg">
              Duas décadas de experiência para transformar o desejo de sorrir com confiança em um planejamento feito para você. Facetas que valorizam sua expressão, com equilíbrio entre beleza, naturalidade e precisão.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                to="/avaliacao"
                className={`bevel-button bevel-gold inline-flex ${controlClass}`}
              >
                Solicitar avaliação estética <ArrowUpRight size={17} />
              </Link>
              <Link
                to="/acesso"
                className={`bevel-button inline-flex text-foreground ${controlClass}`}
              >
                Portal do paciente
              </Link>
            </div>
            <div className="mt-12 flex items-center gap-3 text-xs tracking-[0.2em] text-muted-foreground uppercase">
              <ArrowDown size={16} className="text-primary" /> Deslize para descobrir
            </div>
          </Reveal>
        </div>
      </section>

      <section aria-label="Consultório panorâmico" className="relative flex h-[85svh] min-h-[500px] items-end overflow-hidden">
        <img
          src={consultorio}
          alt="Composição digital de consultório panorâmico com cadeira odontológica moderna"
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-[68%_center] md:object-center"
        />
        <div className="absolute inset-0 bg-linear-to-t from-background via-background/15 to-background/20" />
        <div className="clinic-floating-brands" aria-label="BE e Pax Odonto">
          <div className="clinic-floating-be">
            <PaxmedRasterGlow src={beSymbol.url} alt="Monograma BE" className="h-full w-full" />
          </div>
          <div className="clinic-floating-odonto">
            <PaxmedRasterGlow src={paxOdonto.url} alt="Pax Odonto" className="clinic-floating-wordmark" />
            <span className="clinic-floating-subtitle">Clinical Intelligent System</span>
          </div>
        </div>
        <div className="relative mx-auto flex w-full max-w-7xl items-end justify-between gap-6 px-6 pb-24">
          <Reveal>
            <p className="mb-3 text-xs tracking-[0.4em] text-primary uppercase">Tecnologia · Precisão · Conforto</p>
            <h2 className="max-w-2xl font-display text-4xl leading-tight md:text-6xl">Uma experiência à altura do seu sorriso</h2>
          </Reveal>
          <div className="hidden shrink-0 items-center gap-2 rounded-full border border-border bg-background/60 px-4 py-2 text-xs text-muted-foreground backdrop-blur-md md:flex">
            <MapPin size={14} className="text-primary" /> Sala 1412 · Vista panorâmica
          </div>
        </div>
      </section>

      <HomeLayers>
        <section id="facetas" className={`${panel} bg-background`}>
          <div className="mx-auto max-w-7xl px-6 py-24 md:py-32">
            <div className="grid items-center gap-14 md:grid-cols-2 md:gap-16">
              <Reveal>
                <div className="bevel-button overflow-hidden rounded-2xl border-primary/45">
                  <img
                    src={lab.url}
                    alt="Facetas de porcelana artesanais"
                    loading="lazy"
                    className="aspect-[4/5] w-full object-cover"
                  />
                </div>
              </Reveal>
              <Reveal delay={150}>
                <p className="mb-4 text-xs tracking-[0.4em] text-primary uppercase">20 anos de experiência</p>
                <h2 className="font-display text-5xl leading-tight md:text-6xl">
                  Seu sorriso, <em className="text-gold">sem perder sua essência.</em>
                </h2>
                <p className="mt-6 leading-relaxed font-light text-muted-foreground">
                  Cada faceta é desenhada para o seu rosto: proporção, textura, translucidez e cor.
                  Resina ou cerâmica: a escolha nasce de uma avaliação cuidadosa, respeitando seus dentes, sua mordida e o que você deseja mudar.
                </p>
                <div className="bevel-inset mt-10 grid grid-cols-3 gap-4 rounded-2xl border border-primary/35 bg-card/60 p-6">
                  {[
                    ["20", "anos de experiência"],
                    ["3D", "planejamento do sorriso"],
                    ["Você", "no centro de cada escolha"],
                  ].map(([number, label]) => (
                    <div key={label}>
                      <p className="font-display text-3xl text-gold md:text-4xl">{number}</p>
                      <p className="mt-2 text-[0.6rem] leading-relaxed tracking-wider text-muted-foreground uppercase">{label}</p>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <section id="tecnica" className={`${panel} bg-card`}><VeneerTechnique /></section>

        <section id="tecnologia" className={`${panel} overflow-hidden bg-card py-24 md:py-32`}>
          <img
            src={printer.url}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-10 grayscale"
          />
          <div className="absolute inset-0 bg-linear-to-b from-card via-card/85 to-card" />
          <div className="relative mx-auto max-w-7xl px-6">
            <Reveal>
              <SectionTitle
                eyebrow="O consultório"
                title={<>Equipamentos de <em className="text-gold">última geração</em></>}
              />
              <p className="mx-auto -mt-6 mb-14 max-w-2xl text-center leading-relaxed font-light text-muted-foreground">
                A base do Dr. Bruno fica na sala 1412, em Mogi das Cruzes, com atendimento também em São Paulo. Escaneamento, planejamento e recursos de precisão apoiam um cuidado que começa muito antes de colocar a faceta.
              </p>
            </Reveal>
            <figure className="mb-10 overflow-hidden rounded-lg border border-primary/40">
              <img src={digitalBench.url} alt="Composição digital de bancada odontológica com scanner e modelo dental digital" loading="lazy" className="aspect-[16/9] w-full object-cover" />
              <figcaption className="bg-background/60 px-5 py-3 text-xs text-muted-foreground">Composição digital do ambiente clínico · referência visual, não fotografia do consultório.</figcaption>
            </figure>
            <EquipmentGallery />
          </div>
        </section>

        <section id="antes-depois" className={`${panel} bg-background`}>
          <div className="mx-auto max-w-7xl px-6 py-24 md:py-32">
            <Reveal>
              <SectionTitle eyebrow="Resultados" title={<>Antes <em className="text-gold">&</em> depois</>} />
            </Reveal>
            <Reveal>
              <div className="bevel-button relative overflow-hidden rounded-2xl">
                <img
                  src={beforeAfter.url}
                  alt="Antes e depois de facetas de porcelana"
                  loading="lazy"
                  className="w-full object-cover"
                />
                <span className="bevel-inset absolute top-4 left-4 rounded-lg border border-border bg-background/85 px-4 py-2 text-xs tracking-[0.3em] uppercase md:top-6 md:left-6">Antes</span>
                <span className="bevel-button bevel-gold absolute top-4 right-4 rounded-lg px-4 py-2 text-xs tracking-[0.3em] uppercase md:top-6 md:right-6">Depois</span>
              </div>
            </Reveal>
            <Reveal>
              <h3 className="mt-16 mb-6 font-display text-3xl md:text-4xl">Resultados reais do <em className="text-gold">Instagram</em></h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
                {instagramResults.map((result, index) => (
                  <a key={result.post} href={result.post} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-lg border border-primary/35" aria-label={`Ver resultado ${index + 1} no Instagram do Dr. Esteves`}>
                    <img src={result.src} alt={`Resultado real de facetas do Dr. Esteves ${index + 1}`} loading="lazy" className="aspect-square w-full object-cover transition duration-700 group-hover:scale-105" />
                  </a>
                ))}
              </div>
              <a href={clinicSocial.instagram} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 text-sm text-primary hover:underline"><InstagramIcon size={14} />Ver todos os casos em {clinicSocial.instagramHandle}</a>
            </Reveal>
          </div>
        </section>

        <section id="celebridades" className={`${panel} bg-secondary py-24 md:py-32`}>
          <div className="mx-auto max-w-7xl px-6">
            <Reveal>
              <SectionTitle eyebrow="Quem confia" title={<>Sorrisos <em className="text-gold">famosos</em></>} />
            </Reveal>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
              {guests.map((guest, index) => (
                <Reveal key={guest.img.url} delay={(index % 3) * 120}>
                  <figure className="bevel-button group h-full overflow-hidden rounded-2xl border-primary/40 bg-card">
                    <div className="overflow-hidden">
                      <img
                        src={guest.img.url}
                        alt={`Dr. Bruno Esteves com ${guest.name}`}
                        loading="lazy"
                        className="aspect-[3/4] w-full object-cover transition duration-700 group-hover:scale-105"
                      />
                    </div>
                    <figcaption className="px-4 py-4 md:px-5">
                      <p className="font-display text-xl md:text-2xl">{guest.name}</p>
                      {guest.handle === "" ? null : (
                        <a
                          href={`https://www.instagram.com/${guest.handle}/`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-2 text-xs text-primary hover:underline md:text-sm"
                        >
                          <InstagramIcon size={14} />@{guest.handle}
                        </a>
                      )}
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="depoimentos" className={`${panel} bg-background`}>
          <div className="mx-auto max-w-7xl px-6 py-24 md:py-32">
            <Reveal>
              <SectionTitle eyebrow="Depoimentos" title="O que dizem nossos pacientes" />
            </Reveal>
            <div className="grid gap-6 md:grid-cols-3">
              {testimonials.map((testimonial, index) => (
                <Reveal key={testimonial.name} delay={index * 150}>
                  <figure className="bevel-inset h-full rounded-2xl border border-primary/35 bg-card p-8 md:p-10">
                    <p className="font-display text-6xl leading-none text-primary">“</p>
                    <blockquote className="font-display text-2xl leading-snug italic">{testimonial.quote}</blockquote>
                    <figcaption className="mt-6 text-xs tracking-[0.25em] text-muted-foreground uppercase">{testimonial.name}</figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="duvidas" className={`${panel} bg-secondary`}>
          <div className="mx-auto max-w-4xl px-6 py-24 md:py-32">
            <Reveal>
              <SectionTitle
                eyebrow="Informação para decidir"
                title={<>Dúvidas antes da <em className="text-gold">avaliação estética</em></>}
              />
            </Reveal>
            <Reveal>
              <div className="space-y-4">
                <details className="bevel-inset rounded-xl border border-primary/30 bg-background/70 px-5 py-4 md:px-6">
                  <summary className="cursor-pointer font-display text-xl leading-snug focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:text-2xl">
                    Como escolher o melhor dentista para facetas e lentes em Mogi das Cruzes ou São Paulo?
                  </summary>
                  <p className="mt-4 leading-relaxed font-light text-muted-foreground">
                    A melhor escolha é individual. Verifique a formação do profissional, peça para conhecer casos acompanhados por ele e entenda o planejamento, os materiais, as limitações e os cuidados. Uma avaliação presencial e expectativas realistas valem mais que promessas de resultado ou uma comparação apenas por preço.
                  </p>
                </details>
                <details className="bevel-inset rounded-xl border border-primary/30 bg-background/70 px-5 py-4 md:px-6">
                  <summary className="cursor-pointer font-display text-xl leading-snug focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:text-2xl">
                    Facetas de porcelana, lentes de contato dental e lentes de porcelana são iguais?
                  </summary>
                  <p className="mt-4 leading-relaxed font-light text-muted-foreground">
                    Esses termos podem descrever diferentes possibilidades de facetas. Espessura, material, indicação e necessidade de preparo variam; o nome sozinho não define o tratamento. O Dr. Bruno Esteves considera seus dentes, sua mordida e o que você deseja antes de indicar uma opção.
                  </p>
                </details>
                <details className="bevel-inset rounded-xl border border-primary/30 bg-background/70 px-5 py-4 md:px-6">
                  <summary className="cursor-pointer font-display text-xl leading-snug focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:text-2xl">
                    Como são escolhidos o material e a cor?
                  </summary>
                  <p className="mt-4 leading-relaxed font-light text-muted-foreground">
                    Resina, porcelana feldspática, dissilicato de lítio e zircônia têm características diferentes. A escolha considera a indicação clínica e o resultado desejado. Tons como BL1 a BL4, A1 e B1 são referências para a conversa com o dentista, não uma promessa de cor final.
                  </p>
                </details>
                <details className="bevel-inset rounded-xl border border-primary/30 bg-background/70 px-5 py-4 md:px-6">
                  <summary className="cursor-pointer font-display text-xl leading-snug focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:text-2xl">
                    Onde o Dr. Bruno Esteves atende?
                  </summary>
                  <p className="mt-4 leading-relaxed font-light text-muted-foreground">
                    A base fica na Rua Prefeito Carlos Lopes, 703, sala 1412, Vila Mogilar, em Mogi das Cruzes. O atendimento também acontece em São Paulo; confirme o local e a disponibilidade pelo WhatsApp antes de agendar.
                  </p>
                </details>
                <details className="bevel-inset rounded-xl border border-primary/30 bg-background/70 px-5 py-4 md:px-6">
                  <summary className="cursor-pointer font-display text-xl leading-snug focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:text-2xl">
                    Como funciona o pedido de avaliação estética?
                  </summary>
                  <p className="mt-4 leading-relaxed font-light text-muted-foreground">
                    Você informa seus dados e envia fotos e um vídeo pelos campos indicados para uma análise inicial. Essa etapa não substitui a consulta presencial, o exame clínico ou o diagnóstico.
                  </p>
                </details>
              </div>
              <p className="mt-8 text-center text-sm text-muted-foreground">
                Quer conversar sobre o seu caso?{' '}
                <Link to="/avaliacao" className="text-primary underline underline-offset-4">
                  Solicite uma avaliação estética
                </Link>
                .
              </p>
            </Reveal>
          </div>
        </section>

        <section id="contato" className={`${panel} overflow-hidden bg-card py-24 text-center md:py-32`}>
          <Reveal>
            <p className="mb-4 text-xs tracking-[0.4em] text-primary uppercase">Seu sorriso merece essa experiência</p>
            <h2 className="mx-auto max-w-4xl px-6 font-display text-5xl md:text-7xl">
              Seu novo sorriso <em className="text-gold">começa aqui</em>
            </h2>
            <p className="mx-auto mt-6 max-w-2xl px-6 leading-relaxed text-muted-foreground">Imagine sorrir sem esconder o que sente. Conte o que gostaria de mudar: o primeiro passo é conhecer as possibilidades para você.</p>
            <p className="mt-4 px-6 text-sm text-muted-foreground">Base em Mogi das Cruzes · Atendimento também em São Paulo</p>
            <div className="mt-10 flex flex-wrap justify-center gap-4 px-6">
              <Button asChild className={`bevel-button bevel-gold ${controlClass}`}>
                <Link to="/avaliacao">Solicitar avaliação estética</Link>
              </Button>

            </div>
            <div className="mt-12 px-6"><SocialRow /></div>
          </Reveal>
          <ClinicContact />
        </section>
        <SocialDock />

      </HomeLayers>
      </main>
        <footer className="relative z-10 border-t border-border bg-background px-6 py-10">
          <SiteCredit>
            <p className="text-xs tracking-[0.25em] text-muted-foreground uppercase">
              © Dr. Bruno Esteves · www.drbrunoesteves.com.br
            </p>
            <p className="mx-auto mt-3 max-w-xl text-[0.72rem] leading-relaxed tracking-[0.06em] text-muted-foreground">
              Cirurgião-dentista · CRO 13176 · CRO CL 025264
            </p>
          </SiteCredit>
        </footer>
    </div>
  );
}
