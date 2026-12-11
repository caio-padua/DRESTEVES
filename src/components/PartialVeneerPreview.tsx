import { useState } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Sparkles } from "lucide-react";
import { simulatePartialVeneers } from "@/lib/partial-veneer.functions";
import { simulationPriceLabel } from "@/lib/smile-pricing";

type Props = { beforeUrl: string; shade: string; teeth: ReadonlyArray<number> };

const upper = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const lower = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

function ToothRow({ ids, selected }: { ids: ReadonlyArray<number>; selected: ReadonlyArray<number> }): ReactNode {
  return (
    <div className="grid grid-cols-16 gap-0.5">
      {ids.map((id) => (
        <span key={id} className={`flex h-6 items-center justify-center rounded-sm border text-[0.55rem] ${selected.includes(id) ? "border-primary bg-primary/25 text-primary" : "border-border text-muted-foreground"}`}>{id}</span>
      ))}
    </div>
  );
}

const cache = new Map<string, string>();

type Mode = "simples" | "adicionais";
type Payer = "paciente" | "clinica";
type ClinicPay = "pix" | "credito";

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: ReadonlyArray<readonly [T, string]>; onChange: (v: T) => void }): ReactNode {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-1 items-center gap-1 text-xs sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-2">
      <span className="text-muted-foreground">{label}</span>
      <div className="grid auto-cols-fr grid-flow-col gap-1">
        {options.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} title="Serviço pago" onClick={() => { onChange(v); }} className={`h-8 rounded-md border px-2 ${value === v ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export function PartialVeneerPreview({ beforeUrl, shade, teeth }: Props): ReactNode {
  const simulate = useServerFn(simulatePartialVeneers);
  const [mode, setMode] = useState<Mode>("simples");
  const [payer, setPayer] = useState<Payer>("paciente");
  const [clinicPay, setClinicPay] = useState<ClinicPay>("pix");
  const key = `${mode}:${shade}:${teeth.join(",")}`;
  const [, setTick] = useState(0);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const image = cache.get(key) ?? null;

  async function generate(): Promise<void> {
    setPending(key);
    setError(null);
    try {
      const blob = await (await fetch(beforeUrl)).blob();
      const form = new FormData();
      form.set("shade", shade);
      form.set("mode", mode);
      form.set("teeth", teeth.join(","));
      form.set("photo", new File([blob], "antes.webp", { type: blob.type === "" ? "image/webp" : blob.type }));
      const result = await simulate({ data: form });
      if (result.image === null) { setError(result.error); } else { cache.set(key, result.image); setTick((t) => t + 1); }
    } catch {
      setError("Simulação indisponível no momento. Tente de novo.");
    } finally {
      setPending(null);
    }
  }

  const busy = pending === key;
  return (
    <div className="grid gap-2">
      <div className="smile-frame relative overflow-hidden rounded-lg">
        <img src={image ?? beforeUrl} alt={image === null ? "Sorriso atual, ainda sem simulação" : `Simulação ${shade} nos dentes ${teeth.join(", ")}`} className={`aspect-[8/5] w-full object-cover ${image === null ? "opacity-60" : ""}`} />
        {image === null ? (
          <button type="button" title="Serviço pago" onClick={() => { void generate(); }} disabled={busy} className="absolute inset-0 m-auto flex h-11 w-fit items-center gap-2 rounded-md border border-primary bg-background/85 px-4 text-sm text-primary">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}{busy ? "Gerando…" : `Gerar · ${simulationPriceLabel}`}
          </button>
        ) : null}
      </div>
      <div className="grid gap-1.5 rounded-lg border border-border p-2">
        <Choice label="Imagem" value={mode} onChange={setMode} options={[["simples", "Recursos simples"], ["adicionais", "Recursos adicionais"]]} />
        <Choice label="Pagamento" value={payer} onChange={setPayer} options={[["paciente", "Paciente"], ["clinica", "Clínica"]]} />
        {payer === "clinica" ? <Choice label="Clínica paga" value={clinicPay} onChange={setClinicPay} options={[["pix", "PIX"], ["credito", "Crédito da mensalidade"]]} /> : null}
        <ul className="grid gap-0.5 text-[0.7rem] text-muted-foreground">
          <li>• Recebedor: PaxMed Odonto</li>
          <li>• {payer === "paciente" || clinicPay === "pix" ? "PIX na hora" : "Desconta do crédito mensal"}</li>
        </ul>
      </div>
      <div aria-label="Dentes selecionados" className="grid gap-1">
        <ToothRow ids={upper} selected={teeth} />
        <ToothRow ids={lower} selected={teeth} />
      </div>
      {error === null ? null : <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
