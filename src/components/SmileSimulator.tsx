import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/lib/control";
import { simulateSmile } from "@/lib/smile-simulation.functions";
import { simulationMaxBytes, simulationTypes } from "@/lib/smile-simulation";

export function SmileSimulator({ shade }: { shade: string }): ReactNode {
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
    <section className="mt-10 border-t border-primary/25 pt-8" aria-labelledby="simulador-titulo">
      <p className="text-xs tracking-[0.2em] text-primary uppercase">Simulação personalizada</p>
      <h3 id="simulador-titulo" className="mt-2 font-serif text-2xl">Veja o seu sorriso com lentes {shade}</h3>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Envie uma foto de frente, sorrindo, com boa luz. A foto é usada só para gerar a prévia e não fica guardada. A imagem é uma simulação ilustrativa: o resultado real depende da avaliação personalizada do Dr. Esteves.
      </p>
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Escolher foto do sorriso" onChange={choose} />
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="button" variant="outline" className={`bevel-button ${controlClass}`} onClick={() => picker.current?.click()}>
          <Upload size={15} />{photo === null ? "Enviar minha foto" : "Trocar foto"}
        </Button>
        <Button type="button" disabled={photo === null || busy} className={`bevel-button bevel-gold ${controlClass}`} onClick={() => { void run(); }}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
          {busy ? "Gerando, até 1 minuto…" : `Simular com ${shade}`}
        </Button>
      </div>
      <p role={error === null ? undefined : "alert"} className="mt-2 text-xs text-destructive">{error}</p>
      {photo === null ? null : (
        <div className="glass-table mt-4 grid max-w-3xl grid-cols-2 gap-3 sm:gap-5" aria-live="polite">
          <figure className="min-w-0">
            <figcaption className="mb-2 border-b border-primary/25 pb-2 text-center text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Seu antes</figcaption>
            <div className="smile-frame overflow-hidden rounded-lg"><img src={photo.url} alt="Sua foto enviada" className="aspect-square w-full object-cover" /></div>
          </figure>
          <figure className="min-w-0">
            <figcaption className="mb-2 border-b border-primary/25 pb-2 text-center text-xs font-semibold tracking-[0.14em] text-primary uppercase">Simulação · {shade}</figcaption>
            <div className="smile-frame overflow-hidden rounded-lg">
              {result === null ? (
                <div className="flex aspect-square w-full items-center justify-center bg-background/60 p-3 text-center text-xs text-muted-foreground">{busy ? "Criando sua prévia…" : "Toque em Simular"}</div>
              ) : (
                <img src={result} alt={`Simulação ilustrativa do seu sorriso com lentes ${shade}`} className="aspect-square w-full object-cover" />
              )}
            </div>
          </figure>
        </div>
      )}
    </section>
  );
}
