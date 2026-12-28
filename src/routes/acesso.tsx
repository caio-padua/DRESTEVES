import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import {
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { controlClass } from "@/lib/control";
import { Button } from "@/components/ui/button";
import { clinicContact } from "@/lib/clinic-contact";
import { accessProfiles, securityBadges } from "@/lib/access-security";
import type { AccessProfile } from "@/lib/access-security";
import { emptyPaxMedAccess } from "@/lib/paxmed-access";
import type { PaxMedLoginInput } from "@/lib/paxmed-access";
import { getPaxMedAccess, paxmedLogin, paxmedLogout } from "@/lib/paxmed-access.functions";
import { PaxMedAccountPanel } from "@/components/PaxMedAccountPanel";
import { ProvisionalAccessPanel } from "@/components/ProvisionalAccessPanel";
import logo from "@/assets/dr-esteves-logo.png.asset.json";
import backdrop from "@/assets/access-mogilar-sunset-wide.jpg.asset.json";
import mobileBackdrop from "@/assets/access-mogilar-sunset-mobile.jpg.asset.json";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/acesso")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Área restrita — Dr. Bruno Esteves" },
      {
        name: "description",
        content: "Acesso seguro para pacientes e para a clínica Dr. Bruno Esteves.",
      },
      { property: "og:title", content: "Área restrita — Dr. Bruno Esteves" },
      { property: "og:description", content: "Portal do paciente e da clínica." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/acesso") },
      { name: "robots", content: "noindex, follow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/acesso") }],
  }),
  component: Acesso,
});

const fieldClass =
  "mt-2 h-11 w-full rounded-control border border-input bg-background/70 px-4 text-sm bevel-inset outline-hidden transition-colors placeholder:text-muted-foreground/70 focus:border-primary";

type AccessTab = AccessProfile | "arcada";

function Acesso(): ReactNode {
  const [tab, setTab] = useState<AccessTab>("arcada");
  const profile: AccessProfile = tab === "clinica" ? "clinica" : "paciente";
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [openBadge, setOpenBadge] = useState<string | null>(null);
  const copy = accessProfiles[profile];
  const active = securityBadges.find((b) => b.id === openBadge);
  const queryClient = useQueryClient();
  const loadAccess = useServerFn(getPaxMedAccess);
  const login = useServerFn(paxmedLogin);
  const logout = useServerFn(paxmedLogout);
  const accessQuery = useQuery({
    queryKey: ["paxmed-access"],
    queryFn: () => loadAccess(),
    staleTime: 0,
    retry: false,
  });
  const access = accessQuery.data ?? emptyPaxMedAccess;
  const activeAccount = access[profile];

  const loginMutation = useMutation({
    mutationFn: (input: PaxMedLoginInput) => login({ data: input }),
    onMutate: () => {
      setMessage("");
    },
    onSuccess: async (result) => {
      if (result.status === "ok") {
        setIdentifier("");
        await queryClient.invalidateQueries({ queryKey: ["paxmed-access"] });
        if (result.account.profile === "paciente") {
          await queryClient.invalidateQueries({ queryKey: ["paxmed-patient-summary"] });
        }
        return;
      }
      if (result.status === "password-change-required") {
        setMessage("Este cadastro precisa trocar a senha no PaxMed antes de entrar.");
        return;
      }
      if (result.status === "invalid-credentials") {
        setMessage("CPF, e-mail ou senha não conferem. Confira os dados e tente novamente.");
        return;
      }
      if (result.status === "locked") {
        setMessage("Muitas tentativas. Aguarde alguns minutos e tente novamente.");
        return;
      }
      setMessage("O PaxMed não respondeu agora. Tente novamente em instantes.");
    },
    onError: () => {
      setMessage("Não foi possível conectar ao PaxMed. Tente novamente.");
    },
  });

  const logoutMutation = useMutation({
    mutationFn: (value: AccessProfile) => logout({ data: { profile: value } }),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["paxmed-patient-summary"] });
      await queryClient.invalidateQueries({ queryKey: ["paxmed-access"] });
      setMessage("Sessão encerrada.");
    },
    onError: () => {
      setMessage("Não foi possível encerrar a sessão. Tente novamente.");
    },
  });

  function onSubmit(e: SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();
    const currentPassword = password;
    setPassword("");
    loginMutation.mutate({ profile, identifier, password: currentPassword });
  }

  function changeTab(value: AccessTab): void {
    setTab(value);
    setIdentifier("");
    setPassword("");
    setShowPassword(false);
    setMessage("");
  }

  return (
    <main className="access-page relative min-h-screen overflow-hidden text-foreground">
      <picture className="access-scenery">
        <source media="(max-width: 639px)" srcSet={mobileBackdrop.url} />
        <img
          src={backdrop.url}
          alt="Composição digital de consultório com cadeira odontológica e vista de Mogi das Cruzes ao pôr do sol"
          className="h-full w-full object-cover"
        />
      </picture>
      <div className="access-scenery-shade" aria-hidden />

      <header className="relative z-10 mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-5 sm:px-8 sm:py-7">
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <img src={logo.url} alt="" className="h-11 w-11 shrink-0" />
          <span className="min-w-0">
            <span className="block truncate font-display text-2xl text-gold uppercase sm:text-3xl">
              Dr. Esteves
            </span>
            <span className="block text-[0.55rem] leading-relaxed text-foreground/85 uppercase sm:text-[0.65rem]">
              Odontologia e Estética de Precisão
            </span>
          </span>
        </Link>
        <Link
          to="/"
          aria-label="Voltar ao site"
          className="flex h-10 shrink-0 items-center gap-2 text-xs text-foreground hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Voltar ao site</span>
        </Link>
      </header>

      <div className="access-introduction relative z-10 mx-auto max-w-7xl px-5 sm:px-8">
        <p className="text-[0.6rem] font-medium tracking-[0.16em] text-primary uppercase">
          Dr. Bruno Esteves · 20 anos de excelência
        </p>
        <p className="mt-2 max-w-sm font-display text-3xl leading-tight sm:text-4xl">
          O cuidado com seu sorriso
          <br />
          começa aqui.
        </p>
        <p className="access-location mt-3 text-xs text-foreground/85">
          {clinicContact.building} · Mogi das Cruzes
          <span className="mt-1 block text-[0.6rem] text-muted-foreground">
            Composição digital inspirada no Mogilar
          </span>
        </p>
      </div>

      <section className="access-content relative z-10 max-w-xl px-4 pb-12 sm:px-0">
        <div
          role="tablist"
          aria-label="Perfil de acesso"
          className="bevel-panel mx-auto grid grid-cols-3 gap-2 rounded-control bg-card/80 p-2 backdrop-blur-md"
        >
          {(["arcada", "paciente", "clinica"] as const).map((p) => {
            const Icon = p === "arcada" ? KeyRound : p === "paciente" ? UserRound : Building2;
            const label = p === "arcada" ? "Minha arcada" : accessProfiles[p].label;
            const selected = tab === p;
            return (
              <Button
                variant="ghost"
                key={p}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  changeTab(p);
                }}
                className={`bevel-button inline-flex ${controlClass} ${selected ? "bevel-gold" : "text-muted-foreground"}`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </Button>
            );
          })}
        </div>

        <div className="access-login-panel mt-4 rounded-control px-5 py-7 sm:px-8 sm:py-8">
          <div className="text-center">
            <p className="text-[0.62rem] tracking-[0.4em] text-primary uppercase">
              {tab === "arcada" ? "Acesso provisório" : "Área restrita"}
            </p>
            <h1 className="mt-3 font-display text-4xl">
              {tab === "arcada" ? "Minha arcada" : copy.title}
            </h1>
            <div className="mx-auto mt-4 h-px w-24 bg-gold" />
            <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">
              {tab === "arcada"
                ? "Entre com seu acesso provisório para abrir a arcada escaneada e acompanhar as evoluções."
                : copy.subtitle}
            </p>
          </div>

          {tab === "arcada" ? (
            <ProvisionalAccessPanel />
          ) : accessQuery.isPending ? (
            <p role="status" className="mt-6 text-center text-sm text-muted-foreground">
              Verificando acesso…
            </p>
          ) : activeAccount === null ? (
            <form onSubmit={onSubmit} className="mt-6 space-y-5">
              <label className="block">
                <span className="text-[0.65rem] tracking-[0.3em] text-muted-foreground uppercase">
                  {copy.user}
                </span>
                <input
                  required
                  name="identifier"
                  autoComplete="username"
                  value={identifier}
                  onChange={(event) => {
                    setIdentifier(event.currentTarget.value);
                  }}
                  placeholder={copy.placeholder}
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className="flex items-center justify-between text-[0.65rem] tracking-[0.3em] text-muted-foreground uppercase">
                  Senha
                  <Button
                    variant="link"
                    type="button"
                    className="h-auto p-0 text-[0.6rem] text-primary uppercase hover:underline"
                    onClick={() => {
                      setMessage(
                        "A recuperação de senha é feita pelo PaxMed. Entre em contato com a clínica se precisar.",
                      );
                    }}
                  >
                    Esqueci minha senha
                  </Button>
                </span>
                <span className="relative block">
                  <input
                    required
                    name="password"
                    aria-label="Senha"
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => {
                      setPassword(event.currentTarget.value);
                    }}
                    placeholder="••••••••"
                    className={`${fieldClass} pr-12`}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    onClick={() => {
                      setShowPassword((v) => !v);
                    }}
                    className="absolute top-1/2 right-3 mt-1 -translate-y-1/2 text-muted-foreground hover:text-primary"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </span>
              </label>
              <Button
                type="submit"
                disabled={loginMutation.isPending}
                className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}
              >
                <LockKeyhole className="h-3.5 w-3.5" />{" "}
                {loginMutation.isPending ? "Entrando…" : `Entrar como ${copy.label.toLowerCase()}`}
              </Button>
              {accessQuery.isError && (
                <p role="status" className="text-center text-sm text-muted-foreground">
                  Não foi possível verificar uma sessão anterior. Você pode entrar normalmente.
                </p>
              )}
              {message !== "" && (
                <p role="status" className="text-center text-sm text-primary">
                  {message}
                </p>
              )}
            </form>
          ) : (
            <PaxMedAccountPanel
              account={activeAccount}
              pending={logoutMutation.isPending}
              onLogout={() => {
                logoutMutation.mutate(profile);
              }}
            />
          )}

          {tab !== "arcada" && activeAccount === null &&
            (profile === "paciente" ? (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                Ainda não é paciente?{" "}
                <Link
                  to="/avaliacao"
                  className="tracking-[0.12em] text-primary uppercase hover:underline"
                >
                  Solicitar avaliação estética
                </Link>
              </p>
            ) : (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                Comparação de simulações:{" "}
                <Link
                  to="/clinica/avaliacao"
                  className="tracking-[0.12em] text-primary uppercase hover:underline"
                >
                  Avaliação clínica
                </Link>
              </p>
            ))}
          {tab !== "arcada" && activeAccount !== null && message !== "" && (
            <p role="status" className="mt-4 text-center text-sm text-primary">
              {message}
            </p>
          )}
        </div>

        <div className="mt-8">
          <p className="flex items-center justify-center gap-2 text-[0.62rem] tracking-[0.35em] text-primary uppercase">
            <ShieldCheck className="h-3.5 w-3.5" /> Credenciais de segurança
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {securityBadges.map((b) => {
              const isOpen = openBadge === b.id;
              return (
                <Button
                  variant="ghost"
                  key={b.id}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls="security-detail"
                  onClick={() => {
                    setOpenBadge(isOpen ? null : b.id);
                  }}
                  className={`bevel-button flex h-auto min-h-20 flex-col items-center gap-1 whitespace-normal px-2 py-3 text-center ${isOpen ? "border-primary" : ""}`}
                >
                  <span className="font-display text-lg text-gold">{b.code}</span>
                  <span className="text-[0.58rem] leading-tight tracking-[0.15em] text-muted-foreground uppercase">
                    {b.title}
                  </span>
                </Button>
              );
            })}
          </div>
          <div
            id="security-detail"
            className="equipment-detail"
            data-expanded={active !== undefined}
          >
            <div className="overflow-hidden">
              {active !== undefined && (
                <div className="bevel-panel mt-3 rounded-control bg-card/85 p-5 backdrop-blur-md">
                  <p className="text-[0.62rem] tracking-[0.3em] text-primary uppercase">
                    {active.code}
                  </p>
                  <h2 className="mt-1 font-display text-2xl">{active.title}</h2>
                  <p className="mt-2 text-sm font-medium">{active.summary}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {active.detail}
                  </p>
                </div>
              )}
            </div>
          </div>
          <p className="mt-6 text-center text-[0.58rem] tracking-[0.35em] text-muted-foreground uppercase">
            Dados protegidos pela LGPD · Motor clínico PaxMed
          </p>
        </div>
      </section>
    </main>
  );
}
