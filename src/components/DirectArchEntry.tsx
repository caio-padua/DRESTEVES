import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { readOwnerArchKey, useExamAccess } from "@/lib/exam-access";
import { openProvisionalExamAccess } from "@/lib/provisional-access.functions";

const fieldClass =
  "mt-2 h-11 w-full rounded-control border border-input bg-background/70 px-4 text-sm bevel-inset outline-hidden transition-colors placeholder:text-muted-foreground/70 focus:border-primary";

/**
 * Discreet single-line owner shortcut on /acesso that opens the linked private arch directly when the browser already has an authenticated session.
 * @returns Direct-entry control rendered at the bottom of the access panel.
 */
export function DirectArchEntry(): ReactNode {
  const navigate = useNavigate();
  const { accept } = useExamAccess();
  const openAccess = useServerFn(openProvisionalExamAccess);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function openLinkedArch(): Promise<void> {
    const result = await openAccess();
    if (result.status === "ok") {
      accept(result.token);
      await navigate({ to: "/clinica/mapa-do-caso" });
      return;
    }
    setMessage("Esta conta ainda não está vinculada a uma arcada privada.");
  }

  async function onDirectEnter(): Promise<void> {
    setBusy(true);
    setMessage("");
    try {
      const ownerKey = readOwnerArchKey();
      if (ownerKey !== null) {
        accept(ownerKey);
        await navigate({ to: "/clinica/mapa-do-caso" });
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (data.session === null) {
        setNeedsSignIn(true);
        setMessage("Sessão não encontrada neste navegador. Entre uma vez para liberar o acesso direto.");
        return;
      }
      await openLinkedArch();
    } catch {
      setMessage("Não foi possível abrir a arcada agora. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function onSignIn(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const currentPass = password;
    setPassword("");
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: currentPass,
      });
      if (error !== null || data.user === null) {
        setMessage("E-mail ou senha não conferem.");
        return;
      }
      await openLinkedArch();
    } catch {
      setMessage("Não foi possível entrar agora. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 border-t border-border/50 pt-4 text-center">
      <Button
        variant="link"
        type="button"
        disabled={busy}
        onClick={() => {
          void onDirectEnter();
        }}
        className="h-auto p-0 text-xs text-muted-foreground hover:text-primary hover:underline"
      >
        {busy ? "Abrindo arcada…" : "Entrar direto, sem senha"}
      </Button>
      {message !== "" && (
        <p role="status" className="mt-2 text-xs text-primary">
          {message}
        </p>
      )}
      {needsSignIn && (
        <form
          onSubmit={(e) => {
            void onSignIn(e);
          }}
          className="mt-3 space-y-2 text-left"
        >
          <input
            required
            type="email"
            name="direct-email"
            autoComplete="username"
            value={email}
            onChange={(e) => {
              setEmail(e.currentTarget.value);
            }}
            placeholder="E-mail cadastrado"
            className={fieldClass}
          />
          <input
            required
            type="password"
            name="direct-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.currentTarget.value);
            }}
            placeholder="Senha"
            className={fieldClass}
          />
          <Button type="submit" disabled={busy} variant="outline" className="w-full">
            {busy ? "Entrando…" : "Entrar"}
          </Button>
        </form>
      )}
    </div>
  );
}