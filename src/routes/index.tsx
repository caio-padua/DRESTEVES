import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Reveal } from "@/components/Reveal";
import portrait from "@/assets/dr-esteves-portrait.jpg.asset.json";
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
      { title: "Dr. Bruno Esteves — Facetas de Porcelana & Odontologia Estética" },
      {
        name: "description",
        content:
          "Facetas de porcelana sob medida, tecnologia 3D e atendimento exclusivo. Odontologia estética de alto padrão com o Dr. Bruno Esteves.",
      },
      { property: "og:title", content: "Dr. Bruno Esteves — Facetas de Porcelana" },
      {
        property: "og:description",
        content: "Odontologia estética de alto padrão, escolhida por celebridades.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const technologies = [
  {
    name: "Escaneamento intraoral 3D",
    text: "Seu sorriso digitalizado em minutos, sem moldeiras, com precisão micrométrica.",
  },
  {
    name: "Planejamento digital do sorriso",
    text: "Você vê o resultado das facetas antes do primeiro procedimento.",
  },
  {
    name: "Impressão 3D & fresagem CAD/CAM",
    text: "Protótipos e facetas produzidos com exatidão para cada dente.",
  },
  {
    name: "Microscopia operatória",
    text: "Ampliação de até 25x para preparos mínimos e preservação do esmalte.",
  },
  {
    name: "Extração atraumática piezoelétrica",
    text: "Extratores ultrassônicos que preservam osso e gengiva, com recuperação suave.",
  },
  {
    name: "Laser de alta potência",
    text: "Contorno gengival refinado para uma moldura perfeita do sorriso.",
  },
];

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

const guests = [g1, g2, g4, g11, g12, g14];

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
      <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <a href="#inicio" className="font-display text-2xl tracking-wide">
            Dr. <span className="text-gold">Esteves</span>
          </a>
          <nav className="hidden gap-8 text-xs tracking-[0.25em] text-muted-foreground uppercase md:flex">
            <a href="#facetas" className="transition-colors hover:text-primary">Facetas</a>
            <a href="#tecnologia" className="transition-colors hover:text-primary">Tecnologia</a>
            <a href="#antes-depois" className="transition-colors hover:text-primary">Antes & Depois</a>
            <a href="#celebridades" className="transition-colors hover:text-primary">Celebridades</a>
            <a href="#depoimentos" className="transition-colors hover:text-primary">Depoimentos</a>
          </nav>
          <Link
            to="/acesso"
            className="border border-primary px-5 py-2 text-xs tracking-[0.25em] text-primary uppercase transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            Área restrita
          </Link>
        </div>
      </header>

      <section id="inicio" className="relative flex min-h-screen items-end overflow-hidden">
        <img
          src={portrait.url}
          alt="Dr. Bruno Esteves em seu consultório"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[center_25%]"
        />
        <div className="absolute inset-0 bg-linear-to-t from-background via-background/60 to-background/10" />
        <div className="absolute inset-0 bg-linear-to-r from-background/90 via-background/30 to-transparent" />
        <div className="relative mx-auto w-full max-w-7xl px-6 pb-24">
          <Reveal>
            <p className="mb-6 text-xs tracking-[0.5em] text-primary uppercase">
              Odontologia estética de alto padrão
            </p>
            <h1 className="max-w-3xl font-display text-6xl leading-[0.95] md:text-8xl">
              A arte das <em className="text-gold">facetas de porcelana</em>
            </h1>
            <p className="mt-8 max-w-xl text-lg font-light text-muted-foreground">
              Sorrisos esculpidos à mão, com tecnologia 3D e a assinatura do Dr. Bruno Esteves —
              o dentista escolhido por celebridades.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <a
                href="#contato"
                className="bg-gold px-8 py-4 text-xs font-medium tracking-[0.3em] text-primary-foreground uppercase"
              >
                Agendar avaliação
              </a>
              <Link
                to="/acesso"
                className="border border-border px-8 py-4 text-xs tracking-[0.3em] uppercase transition-colors hover:border-primary"
              >
                Portal do paciente
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="facetas" className="mx-auto max-w-7xl px-6 py-32">
        <div className="grid items-center gap-16 md:grid-cols-2">
          <Reveal>
            <img
              src={lab.url}
              alt="Facetas de porcelana artesanais"
              loading="lazy"
              className="aspect-[4/5] w-full object-cover"
            />
          </Reveal>
          <Reveal delay={150}>
            <p className="mb-4 text-xs tracking-[0.4em] text-primary uppercase">A especialidade</p>
            <h2 className="font-display text-5xl leading-tight">
              Porcelana feldspática, <em className="text-gold">sem desgaste</em> desnecessário
            </h2>
            <p className="mt-6 font-light leading-relaxed text-muted-foreground">
              Cada faceta é desenhada para o seu rosto: proporção, textura, translucidez e cor.
              Lâminas ultrafinas que preservam o esmalte natural e devolvem luz ao sorriso, com
              durabilidade de décadas.
            </p>
            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-border pt-8">
              {[
                ["+15", "anos de experiência"],
                ["72h", "planejamento digital"],
                ["0,3mm", "lâminas ultrafinas"],
              ].map(([n, l]) => (
                <div key={l}>
                  <p className="font-display text-4xl text-gold">{n}</p>
                  <p className="mt-1 text-xs tracking-wider text-muted-foreground uppercase">{l}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section id="tecnologia" className="relative overflow-hidden py-32">
        <img
          src={printer.url}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-linear-to-b from-background via-background/70 to-background" />
        <div className="relative mx-auto max-w-7xl px-6">
          <Reveal>
            <SectionTitle
              eyebrow="Tecnologia"
              title={
                <>
                  Equipamentos de <em className="text-gold">última geração</em>
                </>
              }
            />
          </Reveal>
          <div className="grid gap-px bg-border md:grid-cols-3">
            {technologies.map((t, i) => (
              <Reveal key={t.name} delay={i * 100} className="h-full">
                <div className="h-full bg-background/90 p-10 transition-colors hover:bg-card">
                  <p className="font-display text-3xl text-primary">0{i + 1}</p>
                  <h3 className="mt-4 font-display text-2xl">{t.name}</h3>
                  <p className="mt-3 text-sm font-light text-muted-foreground">{t.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="antes-depois" className="mx-auto max-w-7xl px-6 py-32">
        <Reveal>
          <SectionTitle
            eyebrow="Resultados"
            title={
              <>
                Antes <em className="text-gold">&</em> depois
              </>
            }
          />
        </Reveal>
        <Reveal>
          <div className="relative">
            <img
              src={beforeAfter.url}
              alt="Antes e depois de facetas de porcelana"
              loading="lazy"
              className="w-full object-cover"
            />
            <span className="absolute top-6 left-6 bg-background/80 px-4 py-2 text-xs tracking-[0.3em] uppercase">
              Antes
            </span>
            <span className="absolute top-6 right-6 bg-gold px-4 py-2 text-xs tracking-[0.3em] text-primary-foreground uppercase">
              Depois
            </span>
          </div>
        </Reveal>
      </section>

      <section id="celebridades" className="bg-card py-32">
        <div className="mx-auto max-w-7xl px-6">
          <Reveal>
            <SectionTitle
              eyebrow="Quem confia"
              title={
                <>
                  Sorrisos <em className="text-gold">famosos</em>
                </>
              }
            />
          </Reveal>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {guests.map((g, i) => (
              <Reveal key={g.url} delay={(i % 3) * 120}>
                <div className="group overflow-hidden">
                  <img
                    src={g.url}
                    alt="Dr. Bruno Esteves com paciente"
                    loading="lazy"
                    className="aspect-[3/4] w-full object-cover grayscale-[40%] transition duration-700 group-hover:scale-105 group-hover:grayscale-0"
                  />
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="depoimentos" className="mx-auto max-w-7xl px-6 py-32">
        <Reveal>
          <SectionTitle eyebrow="Depoimentos" title="O que dizem nossos pacientes" />
        </Reveal>
        <div className="grid gap-8 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <Reveal key={t.name} delay={i * 150}>
              <figure className="h-full border border-border p-10">
                <p className="font-display text-6xl leading-none text-primary">“</p>
                <blockquote className="font-display text-2xl leading-snug italic">
                  {t.quote}
                </blockquote>
                <figcaption className="mt-6 text-xs tracking-[0.3em] text-muted-foreground uppercase">
                  {t.name}
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="contato" className="border-t border-border py-32 text-center">
        <Reveal>
          <h2 className="mx-auto max-w-3xl px-6 font-display text-5xl md:text-7xl">
            Seu novo sorriso <em className="text-gold">começa aqui</em>
          </h2>
          <p className="mt-6 text-muted-foreground">Mogi das Cruzes · SP</p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <a
              href="https://instagram.com/dr.esteves"
              target="_blank"
              rel="noreferrer"
              className="bg-gold px-8 py-4 text-xs font-medium tracking-[0.3em] text-primary-foreground uppercase"
            >
              Falar pelo Instagram
            </a>
            <Link
              to="/acesso"
              className="border border-border px-8 py-4 text-xs tracking-[0.3em] uppercase hover:border-primary"
            >
              Área restrita
            </Link>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-border py-10 text-center text-xs tracking-[0.25em] text-muted-foreground uppercase">
        © Dr. Bruno Esteves · www.drbrunoesteves.com.br
      </footer>
    </div>
  );
}
