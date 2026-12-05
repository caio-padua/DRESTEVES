import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { Camera, Check, Film, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mediaError } from "@/lib/evaluation";
import type { MediaSlot } from "@/lib/evaluation";
import { controlClass } from "@/lib/control";
import frontExample from "@/assets/evaluation-example-front.webp.asset.json";
import smileExample from "@/assets/evaluation-example-smile.webp.asset.json";
import closeExample from "@/assets/evaluation-example-close.webp.asset.json";
import rightExample from "@/assets/evaluation-example-right.webp.asset.json";
import leftExample from "@/assets/evaluation-example-left.webp.asset.json";
import upperExample from "@/assets/evaluation-example-upper.webp.asset.json";
import lowerExample from "@/assets/evaluation-example-lower.webp.asset.json";

const angleExamples = {
  front: frontExample,
  smile: smileExample,
  close: closeExample,
  right: rightExample,
  left: leftExample,
  upper: upperExample,
  lower: lowerExample,
};

function AngleGuide({ angle }: { angle: MediaSlot["angle"] }): ReactNode {
  if (angle === "video") {
    return (
      <div className="grid h-full w-full grid-cols-3 gap-1">
        {[rightExample, smileExample, leftExample].map((example, index) => (
          <img
            key={example.asset_id}
            src={example.url}
            alt={
              [
                "Exemplo de perfil direito",
                "Exemplo de sorriso frontal",
                "Exemplo de perfil esquerdo",
              ][index]
            }
            className="h-full min-h-0 w-full object-contain"
            loading="lazy"
          />
        ))}
      </div>
    );
  }
  return (
    <img
      src={angleExamples[angle].url}
      alt="Exemplo ilustrativo do enquadramento solicitado"
      className="h-full w-full object-contain"
      loading="lazy"
    />
  );
}

export function EvaluationMedia({
  slot,
  onChange,
}: {
  slot: MediaSlot;
  onChange: (key: string, file: File | null) => void;
}): ReactNode {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const preview = file === null ? "" : URL.createObjectURL(file);
    setUrl(preview);
    return () => {
      if (preview !== "") {
        URL.revokeObjectURL(preview);
      }
    };
  }, [file]);

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const selected = event.target.files?.[0];
    if (selected === undefined) {
      return;
    }
    const problem = mediaError(selected, slot.kind);
    setError(problem);
    if (problem !== null) {
      event.target.value = "";
      setFile(null);
      onChange(slot.key, null);
      return;
    }
    setFile(selected);
    onChange(slot.key, selected);
  }

  function remove(): void {
    setFile(null);
    setError(null);
    onChange(slot.key, null);
    if (inputRef.current !== null) {
      inputRef.current.value = "";
    }
  }

  return (
    <article className="overflow-hidden rounded-lg border border-primary/25 bg-card">
      <div className="bevel-inset relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-background/65">
        {url === "" ? (
          <AngleGuide angle={slot.angle} />
        ) : slot.kind === "photo" ? (
          <img src={url} alt={`Prévia: ${slot.title}`} className="h-full w-full object-contain" />
        ) : (
          <video src={url} controls playsInline preload="metadata" className="h-full w-full" />
        )}
        {file === null ? null : (
          <span className="absolute top-2 right-2 rounded-full bg-primary p-1 text-primary-foreground">
            <Check size={14} />
          </span>
        )}
      </div>
      <div className="p-4">
        {file === null ? (
          <p className="mb-2 text-xs text-primary">
            {slot.kind === "video"
              ? "Exemplos ilustrativos · frente e perfis"
              : "Exemplo ilustrativo"}
          </p>
        ) : null}
        <h3 className="flex items-center gap-2 text-sm font-medium">
          {slot.kind === "photo" ? (
            <Camera size={16} className="text-primary" />
          ) : (
            <Film size={16} className="text-primary" />
          )}
          {slot.title}
        </h3>
        <p
          id={`${slot.key}-guide`}
          className="mt-2 min-h-20 text-xs leading-relaxed text-muted-foreground"
        >
          {slot.instruction}
        </p>
        <input
          ref={inputRef}
          type="file"
          id={slot.key}
          name={slot.key}
          aria-label={slot.title}
          aria-describedby={`${slot.key}-guide ${slot.key}-error`}
          accept={
            slot.kind === "photo"
              ? "image/jpeg,image/png,image/webp"
              : "video/mp4,video/quicktime,video/webm"
          }
          onChange={choose}
          className="sr-only"
          tabIndex={-1}
        />
        {file === null ? null : (
          <p className="mb-2 truncate text-xs text-muted-foreground" title={file.name}>
            {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
          </p>
        )}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className={`bevel-button flex-1 ${controlClass}`}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={15} />
            {file === null
              ? slot.kind === "photo"
                ? "Adicionar foto"
                : "Adicionar vídeo"
              : "Substituir"}
          </Button>
          {file === null ? null : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-10 w-10"
              title={`Remover ${slot.title}`}
              aria-label={`Remover ${slot.title}`}
              onClick={remove}
            >
              <Trash2 size={16} />
            </Button>
          )}
        </div>
        <p
          id={`${slot.key}-error`}
          role={error === null ? undefined : "alert"}
          className="mt-2 text-xs text-destructive"
        >
          {error}
        </p>
      </div>
    </article>
  );
}
