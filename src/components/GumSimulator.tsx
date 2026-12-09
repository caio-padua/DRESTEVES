import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronsLeftRight, Download, Loader2, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { simulateGum } from "@/lib/gum-simulation.functions";
import type { GumEstimate } from "@/lib/gum-simulation";
import { simulationMaxBytes, simulationTypes } from "@/lib/smile-simulation";

type Panel = "marked" | "corrected";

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
  const [result, setResult] = useState<{ marked: string; corrected: string; estimate: GumEstimate | null } | null>(null);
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
        setResult({ marked: response.marked, corrected: response.corrected, estimate: response.estimate });
      } else {
        setError(response.error);
      }
    } catch {
      setError("Não foi possível gerar a simulação. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  const toggle = (panel: Panel): void => { setFocus(focus === panel ? null : panel); };

  return (
    <section className="glass-table mt-6 p-4" aria-labelledby="gengiva-titulo">
      <h3 id="gengiva-titulo" className="font-serif text-lg">Simulação de gengivoplastia</h3>
      <p className="mt-1 text-[0.72rem] leading-relaxed text-muted-foreground">Envie uma foto do sorriso, de frente e com boa luz. A IA marca em vermelho a linha de recorte sugerida (tracejado: possível enxerto gengival) e mostra a gengiva corrigida. A foto não fica guardada.</p>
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
          <div className="mt-3 flex gap-3" aria-live="polite">
            <GumPanel title="Recorte sugerido" src={result.marked} file="gengiva-recorte.webp" open={focus !== "corrected"} onToggle={() => { toggle("marked"); }} />
            <GumPanel title="Resultado corrigido" src={result.corrected} file="gengiva-resultado.webp" open={focus !== "marked"} onToggle={() => { toggle("corrected"); }} />
          </div>
          {result.estimate === null ? null : (
            <div className="mt-4">
              <p className="text-sm">{result.estimate.summary}</p>
              <table className="mt-2 w-full text-left text-xs">
                <thead><tr className="border-b border-primary/25"><th className="py-1">Dente</th><th>Recorte (mm aprox.)</th><th>Enxerto (mm aprox.)</th></tr></thead>
                <tbody>{result.estimate.teeth.map((t) => <tr key={t.tooth} className="border-b border-primary/10"><td className="py-1">{t.tooth}</td><td>{t.removeMm.toFixed(1)}</td><td>{t.graftMm.toFixed(1)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          <p className="mt-3 rounded border border-destructive/40 bg-destructive/5 p-2 text-xs font-semibold text-destructive">Medidas estimadas pela IA a partir da foto, sem escala real. Não servem para planejar cirurgia: a indicação e as medidas exigem sondagem, avaliação óssea e o exame do Dr. Esteves.</p>
        </>
      )}
    </section>
  );
}
