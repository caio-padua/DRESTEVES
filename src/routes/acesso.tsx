import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import { ArrowLeft, Building2, Eye, EyeOff, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import { controlClass } from "@/lib/control";
import { accessProfiles, securityBadges } from "@/lib/access-security";
import type { AccessProfile } from "@/lib/access-security";
import logo from "@/assets/dr-esteves-logo.png.asset.json";
import backdrop from "@/assets/clinic-treatment-workbench.jpg.asset.json";

export const Route = createFileRoute("/acesso")({
  head: () => ({
    meta: [
      { title: "Área restrita — Dr. Bruno Esteves" },
      { name: "description", content: "Acesso seguro para pacientes e para a clínica Dr. Bruno Esteves." },
      { property: "og:title", content: "Área restrita — Dr. Bruno Esteves" },
      { property: "og:description", content: "Portal do paciente e da clínica." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Acesso,
});

const fieldClass =
  "mt-2 h-11 w-full rounded-control border border-input bg-background/70 px-4 text-sm bevel-inset outline-hidden transition-colors placeholder:text-muted-foreground/70 focus:border-primary";

function Acesso(): ReactNode {
  const [profile, setProfile] = useState<AccessProfile>("paciente");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [openBadge, setOpenBadge] = useState<string | null>(null);
  const copy = accessProfiles[profile];
  const active = securityBadges.find((b) => b.id === openBadge);

  function onSubmit(e: SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();
    // A integração com o PaxMed será conectada aqui quando o backend estiver pronto.
    setMessage("Acesso em breve: o portal está sendo integrado ao PaxMed.");
  }

  return (
    <main className="relative min-h-screen overflow-hidden text-foreground">
      <img src={backdrop.url} alt="" className="fixed inset-0 h-full w-full object-cover" />
      <div className="fixed inset-0 bg-background/70" aria-hidden />
      <div className="fixed inset-0 bg-linear-to-b from-background/40 via-transparent to-background" aria-hidden />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <img src={logo.url} alt="" className="h-11 w-11 shrink-0" />
          <span className="min-w-0">
            <span className="block truncate font-display text-xl tracking-[0.2em] text-steel uppercase">Dr. Esteves</span>
            <span className="block truncate text-[0.6rem] tracking-[0.3em] text-muted-foreground uppercase">Odontologia e Estética de Precisão</span>
          </span>
        </Link>
        <Link to="/" className="hidden items-center gap-2 text-[0.68rem] tracking-[0.3em] text-muted-foreground uppercase hover:text-primary sm:flex">
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao site
        </Link>
      </header>

      <section className="relative z-10 mx-auto max-w-xl px-4 pb-16">
        <div role="tablist" aria-label="Perfil de acesso" className="bevel-panel mx-auto grid grid-cols-2 gap-2 rounded-control bg-card/80 p-2 backdrop-blur-md">
          {(["paciente", "clinica"] as const).map((p) => {
            const Icon = p === "paciente" ? UserRound : Building2;
            const selected = profile === p;
            return (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setProfile(p);
                  setMessage("");
                }}
                className={`bevel-button inline-flex ${controlClass} ${selected ? "bevel-gold" : "text-muted-foreground"}`}
              >
                <Icon className="h-3.5 w-3.5" /> {accessProfiles[p].label}
              </button>
            );
          })}
        </div>

        <div className="home-panel relative! top-auto! mx-0! mt-6 rounded-control px-6 py-10 backdrop-blur-md sm:px-10">
          <div className="text-center">
            <p className="text-[0.62rem] tracking-[0.4em] text-primary uppercase">Área restrita</p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl">{copy.title}</h1>
            <div className="mx-auto mt-4 h-px w-24 bg-gold" />
            <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">{copy.subtitle}</p>
          </div>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <label className="block">
              <span className="text-[0.65rem] tracking-[0.3em] text-muted-foreground uppercase">{copy.user}</span>
              <input key={profile} required placeholder={copy.placeholder} className={fieldClass} />
            </label>
            <label className="block">
              <span className="flex items-center justify-between text-[0.65rem] tracking-[0.3em] text-muted-foreground uppercase">
                Senha
                <button type="button" className="tracking-[0.2em] text-primary uppercase hover:underline" onClick={() => { setMessage("A recuperação de senha será liberada com o portal PaxMed."); }}>
                  Esqueci minha senha
                </button>
              </span>
              <span className="relative block">
                <input required type={showPassword ? "text" : "password"} placeholder="••••••••" className={`${fieldClass} pr-12`} />
                <button
                  type="button"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  onClick={() => { setShowPassword((v) => !v); }}
                  className="absolute top-1/2 right-3 mt-1 -translate-y-1/2 text-muted-foreground hover:text-primary"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>
            <button type="submit" className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}>
              <LockKeyhole className="h-3.5 w-3.5" /> Entrar como {copy.label.toLowerCase()}
            </button>
            {message !== "" && <p role="status" className="text-center text-sm text-primary">{message}</p>}
          </form>

          {profile === "paciente" && (
            <p className="mt-6 text-center text-xs text-muted-foreground">
              Ainda não é paciente?{" "}
              <Link to="/avaliacao" className="tracking-[0.12em] text-primary uppercase hover:underline">Solicitar avaliação estética</Link>
            </p>
          )}
        </div>

        <div className="mt-8">
          <p className="flex items-center justify-center gap-2 text-[0.62rem] tracking-[0.35em] text-primary uppercase">
            <ShieldCheck className="h-3.5 w-3.5" /> Credenciais de segurança
          </p>
          <p className="mt-2 text-center text-xs text-muted-foreground">Toque em cada selo para entender o que ele protege.</p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {securityBadges.map((b) => {
              const isOpen = openBadge === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls="security-detail"
                  onClick={() => { setOpenBadge(isOpen ? null : b.id); }}
                  className={`bevel-button flex flex-col items-center gap-1 px-2 py-3 text-center ${isOpen ? "border-primary" : ""}`}
                >
                  <span className="font-display text-lg text-gold">{b.code}</span>
                  <span className="text-[0.58rem] leading-tight tracking-[0.15em] text-muted-foreground uppercase">{b.title}</span>
                </button>
              );
            })}
          </div>
          <div id="security-detail" className="equipment-detail" data-expanded={active !== undefined}>
            <div className="overflow-hidden">
              {active !== undefined && (
                <div className="bevel-panel mt-3 rounded-control bg-card/85 p-5 backdrop-blur-md">
                  <p className="text-[0.62rem] tracking-[0.3em] text-primary uppercase">{active.code}</p>
                  <h2 className="mt-1 font-display text-2xl">{active.title}</h2>
                  <p className="mt-2 text-sm font-medium">{active.summary}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{active.detail}</p>
                </div>
              )}
            </div>
          </div>
          <p className="mt-6 text-center text-[0.58rem] tracking-[0.35em] text-muted-foreground uppercase">Dados protegidos pela LGPD · Motor clínico PaxMed</p>
        </div>
      </section>
    </main>
  );
}
