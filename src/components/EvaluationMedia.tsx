import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { Camera, Check, Film, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mediaError } from "@/lib/evaluation";
import type { MediaSlot } from "@/lib/evaluation";

function AngleGuide({ angle }: { angle: MediaSlot["angle"] }): ReactNode {
  if (angle === "video") {
    return <Film className="size-12 text-primary/70" aria-hidden="true" />;
  }
  const profile = angle === "left" || angle === "right";
  return (
    <svg
      viewBox="0 0 120 90"
      className="h-20 w-28 text-primary/70"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M8 23V8h15M97 8h15v15M112 67v15H97M23 82H8V67" opacity=".5" />
      {profile ? (
        <g transform={angle === "left" ? "translate(120 0) scale(-1 1)" : undefined}>
          <path d="M37 76v-9C23 53 27 26 39 17c12-9 32-6 37 8l-2 12 10 12-10 3 1 9c-1 8-7 9-15 9v6M44 34h7M68 58h7" />
        </g>
      ) : angle === "upper" || angle === "lower" ? (
        <g transform={angle === "lower" ? "translate(0 90) scale(1 -1)" : undefined}>
          <path d="M30 67V42c0-35 60-35 60 0v25M40 62V43c0-22 40-22 40 0v19M30 43h10M80 43h10M36 27l8 8M48 18l4 12M60 15v13M72 18l-4 12M84 27l-8 8" />
        </g>
      ) : angle === "close" ? (
        <>
          <path d="M23 44q37-27 74 0-37 39-74 0ZM23 44q37 9 74 0M38 44v11M49 46v14M60 47v15M71 46v14M82 44v11" />
        </>
      ) : (
        <>
          <path d="M36 33c0-31 48-31 48 0v17c-1 36-47 36-48 0ZM44 38h7M69 38h7M60 40v12h5M30 84l13-12M90 84 77 72" />
          {angle === "smile" ? <path d="M46 58q14 19 28 0ZM46 58h28" /> : <path d="M49 62h22" />}
        </>
      )}
    </svg>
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
      <div className="bevel-inset relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-background/65">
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
            className="bevel-button min-h-11 flex-1 text-xs"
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
              className="h-11 w-11"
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
