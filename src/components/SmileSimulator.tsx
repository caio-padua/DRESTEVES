import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { simulateSmile } from "@/lib/smile-simulation.functions";
import { simulationMaxBytes, simulationTypes } from "@/lib/smile-simulation";
import { simulationPriceLabel } from "@/lib/smile-pricing";

export function SmileSimulator({ shade, controls, example }: { shade: string; controls: ReactNode; example: ReactNode }): ReactNode {
  const simulate = useServerFn(simulateSmile);
  const picker = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    form.append("shade", shade);
    try {
      const response = await simulate({ data: form });
      setResult(response.image);
      setError(response.error);
    } catch {
      setError("Não foi possível gerar a simulação. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="smile-workspace" aria-labelledby="simulador-titulo">
      <div className="smile-adjustments">
        <div className="smile-config min-w-0">{controls}</div>
        <div className="smile-upload min-w-0">
          <div className="flex items-start justify-between gap-3">
            <h3 id="simulador-titulo" className="font-serif text-lg">Seu sorriso · {shade}</h3>
            <p className="shrink-0 font-display text-xl text-gold" aria-label={`Valor previsto ${simulationPriceLabel} por simulação`}>{simulationPriceLabel}</p>
          </div>
          <p className="mt-1 text-[0.68rem] leading-relaxed text-muted-foreground">Valor de referência por simulação. Cobrança PIX indisponível; nenhum pagamento é realizado nesta tela.</p>
          <p className="mt-1 text-[0.68rem] leading-relaxed text-muted-foreground">Foto de frente, sorrindo e com boa luz. Simulação digital; a foto não fica guardada.</p>
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Escolher foto do sorriso" onChange={choose} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy} className={`bevel-button ${controlClass}`} onClick={() => picker.current?.click()}>
              <Upload size={15} />{photo === null ? "Enviar foto" : "Trocar foto"}
            </Button>
            <Button type="button" disabled={photo === null || busy} className={`bevel-button bevel-gold ${controlClass}`} onClick={() => { void run(); }}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              {busy ? "Gerando…" : `Simular ${shade}`}
            </Button>
          </div>
          <div className="mt-1 flex min-h-5 items-center justify-between gap-2 text-[0.68rem]">
            <p className="min-w-0 truncate text-muted-foreground" title={photo?.file.name}>{photo?.file.name ?? "Nenhuma foto selecionada"}</p>
            {result === null ? null : <a href={result} download={`simulacao-${shade.toLowerCase()}.webp`} className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Download size={13} />Baixar imagem</a>}
          </div>
          <p role={error === null ? undefined : "alert"} className="text-xs text-destructive">{error}</p>
        </div>
      </div>
      {photo === null ? example : (
        <div className="glass-table patient-comparison mt-3 grid grid-cols-2 gap-3 sm:gap-5" aria-live="polite">
          <figure className="min-w-0">
            <figcaption className="mb-2 border-b border-primary/25 pb-2 text-center text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Seu antes</figcaption>
            <div className="smile-frame overflow-hidden rounded-lg"><img src={photo.url} alt="Sua foto enviada" className="aspect-[8/5] w-full object-cover" /></div>
          </figure>
          <figure className="min-w-0">
            <figcaption className="mb-2 border-b border-primary/25 pb-2 text-center text-xs font-semibold tracking-[0.14em] text-primary uppercase">Simulação · {shade}</figcaption>
            <div className="smile-frame overflow-hidden rounded-lg">
              {result === null ? (
                <div className="flex aspect-[8/5] w-full items-center justify-center bg-background/60 p-3 text-center text-xs text-muted-foreground">{busy ? "Criando sua prévia…" : "Toque em Simular"}</div>
              ) : (
                <img src={result} alt={`Simulação digital do seu sorriso com lentes ${shade}`} className="aspect-[8/5] w-full object-cover" />
              )}
            </div>
          </figure>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">O resultado real depende da avaliação personalizada do Dr. Esteves.</p>
    </section>
  );
}
