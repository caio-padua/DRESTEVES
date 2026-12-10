import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GumSimulator } from "@/components/GumSimulator";
import { controlClass } from "@/lib/control";
import { formatCpf, isValidCpf } from "@/lib/cpf";

export function ClinicalConsultation(): ReactNode {
  const [cpf, setCpf] = useState("");
  const [patient, setPatient] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const valid = isValidCpf(cpf);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif text-2xl">Consulta clínica</h1>
        <Button asChild variant="outline" className={`bevel-button ${controlClass}`}><Link to="/clinica/avaliacao">Avaliação clínica</Link></Button>
      </div>
      <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-3">
        <li>• 1 · CPF do paciente</li>
        <li>• 2 · Foto real de frente</li>
        <li>• 3 · Gengiva + lentes</li>
      </ul>
      <form
        className="glass-table mt-4 flex flex-wrap items-end gap-2 p-4"
        onSubmit={(event) => { event.preventDefault(); setTouched(true); if (valid) { setPatient(formatCpf(cpf)); } }}
      >
        <label className="grid gap-1 text-xs font-semibold">
          CPF do paciente
          <input
            inputMode="numeric"
            autoComplete="off"
            value={cpf}
            placeholder="000.000.000-00"
            aria-invalid={touched && !valid}
            onChange={(event) => { setCpf(formatCpf(event.target.value)); setPatient(null); }}
            className="h-10 w-48 rounded-md border border-primary/30 bg-background px-2 text-sm font-normal"
          />
        </label>
        <Button type="submit" className={`bevel-button bevel-gold ${controlClass}`}>Iniciar consulta</Button>
        <p role={touched && !valid ? "alert" : undefined} className="w-full text-xs text-destructive">{touched && !valid ? "CPF inválido." : null}</p>
      </form>
      {patient === null ? null : (
        <>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="font-semibold text-primary">Paciente</dt><dd>CPF {patient}</dd>
            <dt className="font-semibold text-primary">Prontuário</dt><dd>Envio ao PaxMed indisponível · nada é salvo</dd>
          </dl>
          <GumSimulator key={patient} />
        </>
      )}
    </main>
  );
}
