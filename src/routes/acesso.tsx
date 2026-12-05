import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode, SubmitEvent } from "react";
import { controlClass } from "@/lib/control";
import portrait from "@/assets/dr-esteves-portrait-v3.jpg.asset.json";

export const Route = createFileRoute("/acesso")({
  head: () => ({
    meta: [
      { title: "Área restrita — Dr. Bruno Esteves" },
      { name: "description", content: "Acesso para pacientes e para a clínica Dr. Bruno Esteves." },
      { property: "og:title", content: "Área restrita — Dr. Bruno Esteves" },
      { property: "og:description", content: "Portal do paciente e da clínica." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Acesso,
});

type Profile = "paciente" | "clinica";

function Acesso(): ReactNode {
  const [profile, setProfile] = useState<Profile>("paciente");
  const [message, setMessage] = useState("");

  function onSubmit(e: SubmitEvent<HTMLFormElement>): void {
    e.preventDefault();
    // A integração com o PaxMed será conectada aqui quando o backend estiver pronto.
    setMessage("Acesso em breve: o portal está sendo integrado ao PaxMed.");
  }

  return (
    <div className="grid min-h-screen bg-background text-foreground md:grid-cols-2">
      <div className="relative hidden md:block">
        <img src={portrait.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-r from-transparent to-background" />
      </div>
      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <Link to="/" className="font-display text-3xl">
            Dr. <span className="text-gold">Esteves</span>
          </Link>
          <h1 className="mt-10 font-display text-4xl">Área restrita</h1>
          <div className="mt-8 grid grid-cols-2 overflow-hidden rounded-control border border-border">
            {(["paciente", "clinica"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setProfile(p);
                  setMessage("");
                }}
                className={`h-10 text-[0.68rem] font-medium tracking-[0.16em] uppercase transition-colors ${
                  profile === p ? "bg-gold text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {p === "paciente" ? "Paciente" : "Clínica"}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <label className="block">
              <span className="text-xs tracking-[0.2em] text-muted-foreground uppercase">
                {profile === "paciente" ? "CPF ou e-mail" : "Usuário da clínica"}
              </span>
              <input
                required
                className="mt-2 h-10 w-full border border-input bg-transparent px-3 text-sm outline-hidden focus:border-primary"
              />
            </label>
            <label className="block">
              <span className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Senha</span>
              <input
                required
                type="password"
                className="mt-2 h-10 w-full border border-input bg-transparent px-3 text-sm outline-hidden focus:border-primary"
              />
            </label>
            <button
              type="submit"
              className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}
            >
              Entrar
            </button>
            {message !== "" && <p className="text-sm text-primary">{message}</p>}
          </form>
          <div className="mt-8 border-t border-border pt-6 text-center">
            <p className="text-xs text-muted-foreground">Ainda não tem acesso ao portal?</p>
            <Link to="/avaliacao" className="mt-2 inline-block text-xs tracking-[0.16em] text-primary uppercase hover:underline">
              Solicitar avaliação estética
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
