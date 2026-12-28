import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import { Eye, EyeOff, KeyRound, LockKeyhole, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { supabase } from "@/integrations/supabase/client";
import { clearExamAccess, useExamAccess } from "@/lib/exam-access";
import {
  closeProvisionalExamAccess,
  linkProvisionalWorkspace,
  openProvisionalExamAccess,
} from "@/lib/provisional-access.functions";

const fieldClass =
  "mt-2 h-11 w-full rounded-control border border-input bg-background/70 px-4 text-sm bevel-inset outline-hidden transition-colors placeholder:text-muted-foreground/70 focus:border-primary";

const quickLinks = [
  { to: "/clinica/mapa-do-caso", label: "Mapa do caso" },
  { to: "/clinica/odontograma", label: "Odontograma" },
  { to: "/clinica/prova", label: "Prova na boca" },
  { to: "/clinica/fotos", label: "Fotos" },
  { to: "/clinica/separacao", label: "Separação" },
  { to: "/clinica/exames", label: "Central de exames" },
] as const;

type SignedInUser = { email: string; id: string };

export function ProvisionalAccessPanel(): ReactNode {
  const { accept, clear } = useExamAccess();
  const openAccess = useServerFn(openProvisionalExamAccess);
  const closeAccess = useServerFn(closeProvisionalExamAccess);
  const linkWorkspace = useServerFn(linkProvisionalWorkspace);
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [workspaceLabel, setWorkspaceLabel] = useState<string | null>(null);
  const [noWorkspace, setNoWorkspace] = useState(false);
  const [privateLink, setPrivateLink] = useState("");
  const [changeOpen, setChangeOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");

  const unlockWorkspace = useCallback(async (): Promise<void> => {
    setNoWorkspace(false);
    try {
      const result = await openAccess();
      if (result.status === "ok") {
        accept(result.token);
        setWorkspaceLabel(result.patient);
        return;
      }
      setWorkspaceLabel(null);
      setNoWorkspace(true);
    } catch {
      setMessage("Não foi possível liberar a arcada agora. Tente novamente.");
    }
  }, [accept, openAccess]);

  useEffect(() => {
    let mounted = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) { return; }
      if (session === null) {
        setUser(null);
        setWorkspaceLabel(null);
        setNoWorkspace(false);
        return;
      }
      setUser({ id: session.user.id, email: session.user.email ?? "" });
    });
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!mounted) { return; }
      if (data.user !== null) {
        setUser({ id: data.user.id, email: data.user.email ?? "" });
        await unlockWorkspace();
      }
      setChecking(false);
    })();
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [unlockWorkspace]);

  async function onSubmitAuth(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const currentPass = password;
    setPassword("");
    setMessage("");
    if (mode === "signup" && currentPass.length < 8) {
      setMessage("Use pelo menos 8 caracteres para criar a senha provisória.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: currentPass,
          options: { emailRedirectTo: `${window.location.origin}/acesso` },
        });
        if (error !== null) {
          setMessage("Não foi possível criar o acesso. Confira o e-mail e tente novamente.");
          return;
        }
        if (data.session === null) {
          setMode("login");
          setMessage("Cadastro criado. Confirme no link enviado ao seu e-mail e depois entre aqui.");
          return;
        }
        if (data.user !== null) {
          setUser({ id: data.user.id, email: data.user.email ?? email.trim() });
          await unlockWorkspace();
        }
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: currentPass });
      if (error !== null || data.user === null) {
        setMessage("E-mail ou senha provisória não conferem.");
        return;
      }
      setUser({ id: data.user.id, email: data.user.email ?? email.trim() });
      await unlockWorkspace();
    } finally {
      setBusy(false);
    }
  }

  async function onLinkWorkspace(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await linkWorkspace({ data: { link: privateLink } });
      accept(result.token);
      setWorkspaceLabel(result.patient);
      setNoWorkspace(false);
      setPrivateLink("");
      setMessage("Arcada vinculada ao seu acesso provisório.");
    } catch {
      setMessage("Link privado inválido ou expirado. Confira e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function onForgotPassword(): Promise<void> {
    const trimmed = email.trim();
    if (trimmed === "") {
      setMessage("Digite o e-mail provisório acima antes de pedir a redefinição.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setMessage(
        error === null
          ? "Se o e-mail estiver cadastrado, enviamos o link de redefinição."
          : "Não foi possível enviar o link agora. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function onChangePassword(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (nextPassword.length < 8) {
      setMessage("Use pelo menos 8 caracteres na nova senha.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password: nextPassword, current_password: currentPassword });
      if (error !== null) {
        setMessage("Não foi possível trocar a senha. Confira a senha atual.");
        return;
      }
      setCurrentPassword("");
      setNextPassword("");
      setChangeOpen(false);
      setMessage("Senha atualizada.");
    } finally {
      setBusy(false);
    }
  }

  async function onLogout(): Promise<void> {
    setBusy(true);
    setMessage("");
    try {
      await closeAccess().catch(() => null);
      clear();
      clearExamAccess();
      await supabase.auth.signOut();
      setUser(null);
      setWorkspaceLabel(null);
      setNoWorkspace(false);
      setMessage("Sessão provisória encerrada.");
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return <p role="status" className="mt-6 text-center text-sm text-muted-foreground">Verificando acesso provisório…</p>;
  }

  if (user === null) {
    return (
      <form onSubmit={(e) => { void onSubmitAuth(e); }} className="mt-6 space-y-5">
        <label className="block">
          <span className="text-[0.65rem] tracking-[0.3em] text-muted-foreground uppercase">E-mail provisório</span>
          <input required type="email" name="provisional-email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.currentTarget.value); }} placeholder="seu-acesso@exemplo.com" className={fieldClass} />
        </label>
        <label className="block">
          <span className="flex items-center justify-between text-[0.65rem] tracking-[0.3em] text-muted-foreground uppercase">
            Senha provisória
            {mode === "login" && (
              <Button variant="link" type="button" disabled={busy} className="h-auto p-0 text-[0.6rem] text-primary uppercase hover:underline" onClick={() => { void onForgotPassword(); }}>
                Esqueci minha senha
              </Button>
            )}
          </span>
          <span className="relative block">
            <input required name="provisional-password" aria-label="Senha provisória" autoComplete={mode === "signup" ? "new-password" : "current-password"} type={showPassword ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.currentTarget.value); }} placeholder={mode === "signup" ? "Mínimo 8 caracteres" : "••••••••"} className={`${fieldClass} pr-12`} />
            <Button variant="ghost" size="icon" type="button" aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"} onClick={() => { setShowPassword((v) => !v); }} className="absolute top-1/2 right-3 mt-1 -translate-y-1/2 text-muted-foreground hover:text-primary">
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </span>
        </label>
        <Button type="submit" disabled={busy} className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}>
          <LockKeyhole className="h-3.5 w-3.5" />{" "}
          {busy ? "Aguarde…" : mode === "signup" ? "Criar acesso provisório" : "Entrar na minha arcada"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {mode === "login" ? "Primeiro acesso? " : "Já tem acesso provisório? "}
          <Button variant="link" type="button" className="h-auto p-0 text-xs text-primary hover:underline" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }}>
            {mode === "login" ? "Criar senha provisória" : "Voltar para entrar"}
          </Button>
        </p>
        {message !== "" && <p role="status" className="text-center text-sm text-primary">{message}</p>}
      </form>
    );
  }

  return (
    <div className="mt-6 text-left" aria-live="polite">
      <div className="bevel-panel rounded-control bg-background/35 p-4">
        <p className="text-[0.62rem] tracking-[0.25em] text-primary uppercase">Acesso provisório ativo</p>
        <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
        {workspaceLabel !== null && <p className="mt-2 text-sm font-medium">Arcada liberada · {workspaceLabel}</p>}
        {noWorkspace && <p className="mt-2 text-sm text-muted-foreground">Esta conta ainda não está vinculada a uma arcada privada.</p>}
      </div>
      {noWorkspace && (
        <form onSubmit={(e) => { void onLinkWorkspace(e); }} className="mt-4 bevel-panel space-y-3 rounded-control bg-background/35 p-4">
          <p className="text-xs text-muted-foreground">Cole o link privado do exame uma única vez para vincular sua arcada:</p>
          <input required type="password" value={privateLink} onChange={(e) => { setPrivateLink(e.currentTarget.value); }} placeholder="Link privado com #acesso=..." className={fieldClass} />
          <Button type="submit" disabled={busy} className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}>
            {busy ? "Vinculando…" : "Vincular minha arcada"}
          </Button>
        </form>
      )}
      {workspaceLabel !== null && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {quickLinks.map((item, idx) => (
            <Link key={item.to} to={item.to} className={`bevel-button inline-flex ${controlClass} ${idx === 0 ? "bevel-gold col-span-2" : ""}`}>
              {item.label}
            </Link>
          ))}
        </div>
      )}
      <div className="mt-4 space-y-3">
        <Button type="button" variant="outline" className="w-full" onClick={() => { setChangeOpen((v) => !v); }}>
          <KeyRound className="h-4 w-4" /> {changeOpen ? "Fechar troca de senha" : "Trocar senha provisória"}
        </Button>
        {changeOpen && (
          <form onSubmit={(e) => { void onChangePassword(e); }} className="bevel-panel space-y-3 rounded-control bg-background/35 p-4">
            <input required type="password" value={currentPassword} onChange={(e) => { setCurrentPassword(e.currentTarget.value); }} placeholder="Senha atual" autoComplete="current-password" className={fieldClass} />
            <input required type="password" minLength={8} value={nextPassword} onChange={(e) => { setNextPassword(e.currentTarget.value); }} placeholder="Nova senha (mínimo 8 caracteres)" autoComplete="new-password" className={fieldClass} />
            <Button type="submit" disabled={busy} className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}>
              {busy ? "Salvando…" : "Salvar nova senha"}
            </Button>
          </form>
        )}
        <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => { void onLogout(); }}>
          <LogOut className="h-4 w-4" /> {busy ? "Saindo…" : "Sair"}
        </Button>
      </div>
      {message !== "" && <p role="status" className="mt-4 text-center text-sm text-primary">{message}</p>}
    </div>
  );
}