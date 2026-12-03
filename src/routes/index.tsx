import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowDown, MapPin } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { ClinicContact } from "@/components/ClinicContact";
import { InstagramIcon, SocialDock, SocialRow, WhatsAppIcon } from "@/components/SocialLinks";
import { EquipmentGallery } from "@/components/EquipmentGallery";
import { clinicContact } from "@/lib/clinic-contact";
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
  head: () => ({
    meta: [
      { title: "Dr. Bruno Esteves — 20 Anos de Odontologia Estética" },
      {
        name: "description",
        content:
          "Há 20 anos criando sorrisos com facetas de porcelana, tecnologia 3D e atendimento exclusivo em Mogi das Cruzes. Conheça o Dr. Bruno Esteves.",
      },
      { property: "og:title", content: "Dr. Bruno Esteves — Sorrisos Lendários" },
      {
        property: "og:description",
        content: "20 anos de experiência em facetas de porcelana e odontologia estética de alto padrão.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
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

const panel = "bevel-panel relative -mt-10 rounded-t-[2rem] md:rounded-t-[3rem]";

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
    <div className="min-h-screen bg-background font-sans text-foreground">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-primary/25 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 md:px-6">
          <a href="#inicio" aria-label="Dr. Esteves — voltar ao início" className="group flex items-center gap-3">
            <span className="steel-frame flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:-translate-y-0.5">
              <span className="text-steel font-display text-2xl font-semibold tracking-tighter">BE</span>
            </span>
            <span className="hidden sm:block">
              <span className="text-steel block font-display text-xl leading-none tracking-[0.12em]">DR. ESTEVES</span>
              <span className="mt-1 block text-[0.48rem] tracking-[0.28em] text-muted-foreground uppercase">Odontologia estética</span>
            </span>
          </a>
          <nav className="hidden gap-7 text-[0.65rem] tracking-[0.22em] text-muted-foreground uppercase lg:flex">
            <Link to="/avaliacao" className="transition-colors hover:text-primary">Avaliação</Link>
            <a href="#facetas" className="transition-colors hover:text-primary">Facetas</a>
            <a href="#tecnologia" className="transition-colors hover:text-primary">Consultório</a>
            <a href="#antes-depois" className="transition-colors hover:text-primary">Antes & Depois</a>
            <a href="#celebridades" className="transition-colors hover:text-primary">Celebridades</a>
            <a href="#contato" className="transition-colors hover:text-primary">Como chegar</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              to="/acesso"
              className="bevel-button hidden rounded-lg px-4 py-2.5 text-[0.65rem] tracking-[0.2em] text-foreground uppercase md:inline-flex"
            >
              Área restrita
            </Link>
            <a
              href={clinicContact.whatsapp}
              target="_blank"
              rel="noreferrer"
              className="bevel-button bevel-gold inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-[0.65rem] font-semibold tracking-[0.2em] uppercase"
            >
              <WhatsAppIcon /> Contato
            </a>
          </div>
        </div>
      </header>

      <section id="inicio" className="relative flex h-svh min-h-[680px] items-center overflow-hidden">
        <img
          src={portrait.url}
          alt="Dr. Bruno Esteves em seu consultório"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[30%_25%] md:left-[18%] md:w-[82%] md:object-[center_22%]"
        />
        <div className="absolute inset-0 bg-linear-to-r from-background via-background/80 to-background/25" />
        <div className="absolute inset-0 bg-linear-to-t from-background via-transparent to-background/35" />
        <div className="relative mx-auto w-full max-w-7xl px-6 pt-20 pb-16">
          <Reveal>
            <div className="mb-8 flex items-center gap-4">
              <span className="h-px w-12 bg-gold" />
              <p className="text-[0.7rem] tracking-[0.42em] text-primary uppercase">Dr. Bruno Esteves</p>
            </div>
            <p className="mb-6 text-xs tracking-[0.3em] text-muted-foreground uppercase">
              Pioneiro em lentes de contato dental · 20 anos · Brasil
            </p>
            <h1 className="max-w-3xl font-display text-6xl leading-[0.92] md:text-8xl lg:text-9xl">
              A arte de criar sorrisos <em className="text-gold">lendários.</em>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-relaxed font-light text-muted-foreground md:text-lg">
              Um dos pioneiros das lentes de contato dental no Brasil. Duas décadas de vasta experiência
              em facetas de porcelana, planejadas uma a uma para revelar o sorriso que já é seu.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                to="/avaliacao"
                className="bevel-button bevel-gold inline-flex items-center gap-3 rounded-xl px-7 py-4 text-xs font-semibold tracking-[0.22em] uppercase"
              >
                Solicitar avaliação estética
              </Link>
              <Link
                to="/acesso"
                className="bevel-button inline-flex items-center rounded-xl px-7 py-4 text-xs tracking-[0.22em] text-foreground uppercase"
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

      <section aria-label="Consultório panorâmico" className="sticky top-0 flex h-svh min-h-[680px] items-end overflow-hidden">
        <img
          src={consultorio}
          alt="Cadeira odontológica moderna em consultório com janela panorâmica e vista de Mogi das Cruzes"
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-[68%_center] md:object-center"
        />
        <div className="absolute inset-0 bg-linear-to-t from-background via-background/15 to-background/20" />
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

      <div className="relative z-10">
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
                  Porcelana feldspática, <em className="text-gold">sem desgaste</em> desnecessário
                </h2>
                <p className="mt-6 leading-relaxed font-light text-muted-foreground">
                  Cada faceta é desenhada para o seu rosto: proporção, textura, translucidez e cor.
                  Lâminas ultrafinas que preservam o esmalte natural e devolvem luz ao sorriso, com
                  durabilidade de décadas.
                </p>
                <div className="bevel-inset mt-10 grid grid-cols-3 gap-4 rounded-2xl border border-primary/35 bg-card/60 p-6">
                  {[
                    ["20", "anos de experiência"],
                    ["72h", "planejamento digital"],
                    ["0,3mm", "lâminas ultrafinas"],
                  ].map(([number, label]) => (
                    <div key={label}>
                      <p className="font-display text-4xl text-gold md:text-5xl">{number}</p>
                      <p className="mt-2 text-[0.6rem] leading-relaxed tracking-wider text-muted-foreground uppercase">{label}</p>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>
          </div>
        </section>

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
                Na sala 1412, no alto de Mogi das Cruzes, cada equipamento tem lugar na bancada do Dr. Bruno:
                do escaneamento 3D à fresagem, todo o caminho da sua lente é planejado ali, com a precisão que
                vinte anos de prática exigem.
              </p>
            </Reveal>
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

        <section id="contato" className={`${panel} overflow-hidden bg-card py-24 text-center md:py-32`}>
          <Reveal>
            <p className="mb-4 text-xs tracking-[0.4em] text-primary uppercase">Seu sorriso merece essa experiência</p>
            <h2 className="mx-auto max-w-4xl px-6 font-display text-5xl md:text-7xl">
              Seu novo sorriso <em className="text-gold">começa aqui</em>
            </h2>
            <p className="mt-6 text-muted-foreground">Atendimento em Mogi das Cruzes · SP</p>
            <div className="mt-10 flex flex-wrap justify-center gap-4 px-6">
              <Button asChild size="lg" className="bevel-button bevel-gold h-auto rounded-xl px-7 py-4">
                <Link to="/avaliacao">Solicitar avaliação estética</Link>
              </Button>
              <a
                href={clinicContact.whatsapp}
                target="_blank"
                rel="noreferrer"
                className="bevel-button inline-flex items-center gap-3 rounded-xl px-7 py-4 text-xs tracking-[0.22em] uppercase"
              >
                <WhatsAppIcon /> Falar pelo WhatsApp
              </a>
            </div>
            <div className="mt-12 px-6"><SocialRow /></div>
          </Reveal>
          <ClinicContact />
        </section>
        <SocialDock />

        <footer className="relative border-t border-border bg-background py-10 text-center text-xs tracking-[0.25em] text-muted-foreground uppercase">
          © Dr. Bruno Esteves · www.drbrunoesteves.com.br
        </footer>
      </div>
    </div>
  );
}
