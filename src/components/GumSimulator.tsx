import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronsLeftRight, Download, Loader2, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { simulateGum, simulateGumVeneers } from "@/lib/gum-simulation.functions";
import { simulationMaxBytes, simulationShades, simulationTypes } from "@/lib/smile-simulation";
import { gumSimulationPriceLabel, simulationPriceLabel } from "@/lib/smile-pricing";

type Panel = "original" | "marked" | "corrected" | "veneers";
type Shade = (typeof simulationShades)[number];

function GumPanel({ title, src, file, open, onToggle }: { title: string; src: string; file: string; open: boolean; onToggle: () => void }): ReactNode {
  return (
    <figure className={`min-w-0 transition-[flex-grow] duration-300 ${open ? "grow-[4]" : "grow"}`} style={{ flexBasis: 0 }}>
      <figcaption className="mb-2 flex items-center justify-between gap-2 border-b border-primary/25 pb-2 text-xs font-semibold tracking-[0.12em] text-primary uppercase">
        <span className="truncate">{title}</span>
        <button type="button" onClick={onToggle} aria-expanded={open} aria-label={open ? `Minimizar ${title}` : `Maximizar ${title}`} className="shrink-0 rounded p-1 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><ChevronsLeftRight size={14} /></button>
      </figcaption>
      <div className="smile-frame overflow-hidden rounded-lg"><img src={src} alt={title} className="aspect-square w-full object-cover" /></div>
      <a href={src} download={file} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"><Download size={13} />Baixar</a>
    </figure>
  );
}

export function GumSimulator(): ReactNode {
  const simulate = useServerFn(simulateGum);
  const picker = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const simulateVeneers = useServerFn(simulateGumVeneers);
  const [result, setResult] = useState<{ marked: string; corrected: string } | null>(null);
  const [veneers, setVeneers] = useState<string | null>(null);
  const [shade, setShade] = useState<Shade>("BL2");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<Panel | null>(null);

  useEffect(() => () => { if (photo !== null) { URL.revokeObjectURL(photo.url); } }, [photo]);

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) { return; }
    if (!simulationTypes.includes(file.type) || file.size > simulationMaxBytes) {
      setError("Use uma foto JPG, PNG ou WebP de até 8 MB.");
      return;
    }
    setError(null);
    setResult(null);
    setPhoto({ file, url: URL.createObjectURL(file) });
  }

  async function run(): Promise<void> {
    if (photo === null) { return; }
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("photo", photo.file);
    try {
      const response = await simulate({ data: form });
      if (response.error === null) {
        setResult({ marked: response.marked, corrected: response.corrected });
        setVeneers(null);
      } else {
        setError(response.error);
      }
    } catch {
      setError("Não foi possível gerar a simulação. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function runVeneers(): Promise<void> {
    if (result === null) { return; }
    setBusy(true);
    setError(null);
    try {
      const blob = await (await fetch(result.corrected)).blob();
      const form = new FormData();
      form.append("shade", shade);
      form.append("photo", new File([blob], "gengiva.webp", { type: "image/webp" }));
      const response = await simulateVeneers({ data: form });
      if (response.error === null) { setVeneers(response.image); } else { setError(response.error); }
    } catch {
      setError("Não foi possível gerar as lentes. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  const toggle = (panel: Panel): void => { setFocus(focus === panel ? null : panel); };

  return (
    <section className="glass-table mt-6 p-4" aria-labelledby="gengiva-titulo">
      <h3 id="gengiva-titulo" className="font-serif text-lg">Simulação de gengivoplastia</h3>
      <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-3">
        <li>• Foto de frente, boa luz</li>
        <li>• Recorte superior e inferior</li>
        <li>• Gengiva corrigida + lentes</li>
      </ul>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="font-semibold text-primary">{gumSimulationPriceLabel}</dt><dd>Gengiva</dd>
        <dt className="font-semibold text-primary">{simulationPriceLabel}</dt><dd>Lentes</dd>
        <dt className="font-semibold text-primary">PIX</dt><dd>Indisponível · sem cobrança</dd>
        <dt className="font-semibold text-primary">Foto</dt><dd>Não fica guardada</dd>
      </dl>
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Escolher foto para gengivoplastia" onChange={choose} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={busy} className={`bevel-button ${controlClass}`} onClick={() => picker.current?.click()}><Upload size={15} />{photo === null ? "Enviar foto" : "Trocar foto"}</Button>
        <Button type="button" disabled={photo === null || busy} className={`bevel-button bevel-gold ${controlClass}`} onClick={() => { void run(); }}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}{busy ? "Gerando…" : "Simular gengiva"}
        </Button>
        <span className="min-w-0 truncate text-xs text-muted-foreground">{photo?.file.name ?? "Nenhuma foto selecionada"}</span>
      </div>
      <p role={error === null ? undefined : "alert"} className="mt-1 text-xs text-destructive">{error}</p>
      {result === null ? (busy ? <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">Criando as duas imagens… pode levar até um minuto.</p> : null) : (
        <>
          <h4 className="mt-4 text-xs font-semibold tracking-[0.14em] uppercase">1 · Gengiva</h4>
          <div className="mt-2 flex gap-3" aria-live="polite">
            {photo === null ? null : <GumPanel title="Original" src={photo.url} file="original.webp" open={focus === null || focus === "original"} onToggle={() => { toggle("original"); }} />}
            <GumPanel title="Recorte sugerido" src={result.marked} file="gengiva-recorte.webp" open={focus === null || focus === "marked"} onToggle={() => { toggle("marked"); }} />
            <GumPanel title="Resultado corrigido" src={result.corrected} file="gengiva-resultado.webp" open={focus === null || focus === "corrected"} onToggle={() => { toggle("corrected"); }} />
          </div>
          <h4 className="mt-4 text-xs font-semibold tracking-[0.14em] uppercase">2 · Lentes</h4>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label htmlFor="gengiva-cor" className="text-xs font-semibold">Cor das lentes</label>
            <select id="gengiva-cor" value={shade} disabled={busy} onChange={(event) => { const next = simulationShades.find((s) => s === event.target.value); if (next !== undefined) { setShade(next); } }} className="h-10 rounded-md border border-primary/30 bg-background px-2 text-sm">
              {simulationShades.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <Button type="button" disabled={busy} className={`bevel-button bevel-gold ${controlClass}`} onClick={() => { void runVeneers(); }}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}Simular lentes sobre o resultado
            </Button>
          </div>
          {veneers === null || photo === null ? null : (
            <>
              <h4 className="mt-4 text-xs font-semibold tracking-[0.14em] uppercase">3 · Antes e depois</h4>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <GumPanel title="Original" src={photo.url} file="original.webp" open onToggle={() => { toggle("original"); }} />
                <GumPanel title="Gengiva + lentes" src={veneers} file="gengiva-lentes.webp" open onToggle={() => { toggle("veneers"); }} />
              </div>
            </>
          )}
          <p className="mt-3 rounded border border-destructive/40 bg-destructive/5 p-2 text-xs font-semibold text-destructive">Simulação digital · medidas e técnica no exame do Dr. Esteves</p>
        </>
      )}
    </section>
  );
}
