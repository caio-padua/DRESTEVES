import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LogOut, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { getPaxMedPatientSummary } from "@/lib/paxmed-access.functions";
import type { PaxMedAccount } from "@/lib/paxmed-access";

type Props = {
  account: PaxMedAccount;
  pending: boolean;
  onLogout: () => void;
};

function roleLabel(role: string | null): string {
  switch (role) {
    case "admin":
      return "Administração";
    case "secretaria":
      return "Recepção";
    case "financeiro":
      return "Financeiro";
    case "profissional":
      return "Profissional";
    case "licenciado":
      return "Licenciado";
    case null:
      return "Equipe";
    default:
      return role;
  }
}

function destinationLabel(destination: string | null): string {
  switch (destination) {
    case "/":
      return "Painel principal";
    case "/cockpit":
      return "Cockpit clínico";
    case "/agenda":
      return "Agenda";
    case "/payments":
      return "Financeiro";
    case "/licenciado":
      return "Licenças";
    case null:
      return "Área autorizada";
    default:
      return destination;
  }
}

function formatDate(value: string): string {
  const parts = value.split("-");
  if (parts.length !== 3) { return value; }
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function PaxMedAccountPanel({ account, pending, onLogout }: Props): ReactNode {
  const getSummary = useServerFn(getPaxMedPatientSummary);
  const summaryQuery = useQuery({
    queryKey: ["paxmed-patient-summary"],
    queryFn: () => getSummary(),
    enabled: account.profile === "paciente",
    retry: false,
  });
  const summary = summaryQuery.data;

  return (
    <div className="mt-6 text-left" aria-live="polite">
      <div className="bevel-panel rounded-control bg-background/35 p-4">
        <p className="text-[0.62rem] tracking-[0.25em] text-primary uppercase">
          Acesso confirmado pelo PaxMed
        </p>
        <h2 className="mt-2 font-display text-2xl">{account.name}</h2>
        {account.cpfMasked !== null && (
          <p className="mt-1 text-sm text-muted-foreground">CPF {account.cpfMasked}</p>
        )}
        {account.profile === "clinica" && (
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
                Perfil
              </dt>
              <dd className="mt-1">{roleLabel(account.role)}</dd>
            </div>
            <div>
              <dt className="text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
                Destino
              </dt>
              <dd className="mt-1">{destinationLabel(account.destination)}</dd>
            </div>
          </dl>
        )}
      </div>

      {account.profile === "paciente" && (
        <div className="mt-4 bevel-panel rounded-control bg-background/35 p-4">
          <p className="text-[0.62rem] tracking-[0.25em] text-primary uppercase">Seu cadastro</p>
          {summaryQuery.isPending && (
            <p className="mt-3 text-sm text-muted-foreground">Carregando seu resumo…</p>
          )}
          {summary?.status === "expired" && (
            <p className="mt-3 text-sm">Sua sessão expirou. Entre novamente para ver o resumo.</p>
          )}
          {(summary?.status === "unavailable" || summaryQuery.isError) && (
            <div className="mt-3">
              <p className="text-sm text-muted-foreground">
                O acesso foi confirmado, mas o resumo não respondeu.
              </p>
              <Button
                type="button"
                variant="link"
                className="h-auto p-0 text-xs text-primary"
                onClick={() => {
                  void summaryQuery.refetch();
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Tentar atualizar
              </Button>
            </div>
          )}
          {summary?.status === "ok" && (
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
                  Protocolos
                </dt>
                <dd className="mt-1 text-lg">{summary.summary.protocolsCount}</dd>
                <dd className="text-xs text-muted-foreground">
                  {summary.summary.activeProtocolsCount} ativos
                </dd>
              </div>
              <div>
                <dt className="text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
                  Sessões
                </dt>
                <dd className="mt-1 text-lg">{summary.summary.completedSessions}</dd>
                <dd className="text-xs text-muted-foreground">
                  de {summary.summary.totalSessions} realizadas
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
                  Próxima sessão
                </dt>
                <dd className="mt-1">
                  {summary.summary.nextSession === null
                    ? "Nenhuma sessão agendada"
                    : `${formatDate(summary.summary.nextSession.scheduledDate)} às ${summary.summary.nextSession.scheduledTime} · ${summary.summary.nextSession.unit}`}
                </dd>
              </div>
            </dl>
          )}
        </div>
      )}

      <div className="mt-5 space-y-3">
        {account.profile === "clinica" ? (
          <>
            <Link
              to="/clinica/odontograma"
              className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}
            >
              Abrir área clínica
            </Link>
            <div className="grid grid-cols-2 gap-3">
              <Link to="/clinica/exames" className={`bevel-button inline-flex ${controlClass}`}>
                Exames
              </Link>
              <Link to="/clinica/fotos" className={`bevel-button inline-flex ${controlClass}`}>
                Fotos
              </Link>
            </div>
          </>
        ) : (
          <Link
            to="/avaliacao"
            className={`bevel-button bevel-gold inline-flex w-full ${controlClass}`}
          >
            Solicitar avaliação
          </Link>
        )}
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={pending}
          onClick={onLogout}
        >
          <LogOut className="h-4 w-4" /> {pending ? "Saindo…" : "Sair"}
        </Button>
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        Acesso temporário · nenhuma senha foi gravada neste site.
      </p>
    </div>
  );
}
