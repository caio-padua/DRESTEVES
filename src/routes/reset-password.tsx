import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import { ArrowLeft, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { supabase } from "@/integrations/supabase/client";
import { canonicalURL } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Redefinir senha — Dr. Bruno Esteves" },
      { name: "description", content: "Defina uma nova senha para o acesso provisório." },
      { property: "og:title", content: "Redefinir senha — Dr. Bruno Esteves" },
      { property: "og:description", content: "Defina uma nova senha para o acesso provisório." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalURL("/reset-password") },
      { name: "robots", content: "noindex, follow" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalURL("/reset-password") }],
  }),
  component: ResetPassword,
});

const fieldClass =
  "mt-2 h-11 w-full rounded-control border border-input bg-background/70 px-4 text-sm bevel-inset outline-hidden transition-colors placeholder:text-muted-foreground/70 focus:border-primary";

function ResetPassword(): ReactNode {
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    if (params.get("type") === "recovery") {
      setRecovery(true);
    }
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecovery(true);
      }
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (password.length < 8) {
      setMessage("Use pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setMessage("As senhas não coincidem.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error !== null) {
        setMessage("Link inválido ou expirado. Peça um novo na tela de acesso.");
        return;
      }
      setPassword("");
      setConfirm("");
      setDone(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12 text-foreground">
      <div className="bevel-panel rounded-control bg-card/85 p-7">
        <p className="text-[0.62rem] tracking-[0.35em] text-primary uppercase">Acesso provisório</p>
        <h1 className="mt-2 font-display text-3xl">Nova senha</h1>
        {done ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-muted-foreground">Senha atualizada. Já pode entrar na sua arcada.</p>
            <Link to="/acesso" className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}>
              Ir para o acesso
            </Link>
          </div>
        ) : recovery ? (
          <form onSubmit={(e) => { void onSubmit(e); }} className="mt-5 space-y-4">
            <label className="block">
              <span className="text-[0.65rem] tracking-[0.3em] text-muted-foreground uppercase">Nova senha</span>
              <input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.currentTarget.value); }} className={fieldClass} />
            </label>
            <label className="block">
              <span className="text-[0.65rem] tracking-[0.3em] text-muted-foreground uppercase">Confirmar senha</span>
              <input required type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => { setConfirm(e.currentTarget.value); }} className={fieldClass} />
            </label>
            <Button type="submit" disabled={busy} className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}>
              <KeyRound className="h-3.5 w-3.5" /> {busy ? "Salvando…" : "Salvar nova senha"}
            </Button>
            {message !== "" && <p role="status" className="text-center text-sm text-primary">{message}</p>}
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-muted-foreground">
              Abra esta página pelo link de recuperação enviado para o seu e-mail.
            </p>
            <Link to="/acesso" className="inline-flex items-center gap-2 text-xs text-primary hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Voltar para o acesso
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}