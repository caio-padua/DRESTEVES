import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { Camera, Download, Eye, Film, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { mediaError, mediaFieldName, mediaLimit } from "@/lib/evaluation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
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

interface Attachment {
  file: File;
  url: string;
}

function sizeLabel(file: File): string {
  return `${(file.size / 1024 / 1024).toFixed(1)} MB`;
}

export function EvaluationMedia({
  slot,
  onChange,
}: {
  slot: MediaSlot;
  onChange: (key: string, files: Array<File>) => void;
}): ReactNode {
  const limit = mediaLimit(slot.kind);
  const pickerRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [items, setItems] = useState<Array<Attachment>>([]);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(
    () => () => {
      itemsRef.current.forEach((item) => {
        URL.revokeObjectURL(item.url);
      });
    },
    [],
  );

  // Mirror the selection into one named input per position so FormData carries stable field names.
  useEffect(() => {
    fieldRefs.current.forEach((input, index) => {
      if (input === null) {
        return;
      }
      const transfer = new DataTransfer();
      const item = items[index];
      if (item !== undefined) {
        transfer.items.add(item.file);
      }
      input.files = transfer.files;
    });
  }, [items]);

  function commit(next: Array<Attachment>): void {
    setItems(next);
    onChange(
      slot.key,
      next.map((item) => item.file),
    );
  }

  function choose(event: ChangeEvent<HTMLInputElement>): void {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selected.length === 0) {
      return;
    }
    const room = limit === 1 ? 1 : limit - items.length;
    let problem: string | null = null;
    const accepted: Array<Attachment> = [];
    for (const file of selected) {
      const fileProblem = mediaError(file, slot.kind);
      if (fileProblem !== null) {
        problem = fileProblem;
      } else if (accepted.length < room) {
        accepted.push({ file, url: URL.createObjectURL(file) });
      } else {
        problem = `Máximo de ${limit} fotos neste campo.`;
      }
    }
    setError(problem);
    if (accepted.length === 0) {
      return;
    }
    if (limit === 1) {
      items.forEach((item) => {
        URL.revokeObjectURL(item.url);
      });
      commit(accepted);
      return;
    }
    commit([...items, ...accepted]);
  }

  function remove(target: Attachment): void {
    URL.revokeObjectURL(target.url);
    setError(null);
    commit(items.filter((item) => item !== target));
  }

  const first = items[0];
  const full = items.length >= limit && limit > 1;

  return (
    <article className="bevel-button flex flex-col overflow-hidden rounded-control border border-primary/25 bg-card">
      <div className="bevel-inset relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-background/65">
        {first === undefined ? (
          <AngleGuide angle={slot.angle} />
        ) : slot.kind === "photo" ? (
          <img src={first.url} alt={`Prévia: ${slot.title}`} className="h-full w-full object-contain" />
        ) : (
          <video src={first.url} controls playsInline preload="metadata" className="h-full w-full" />
        )}
        <span className="absolute top-2 left-2 rounded-control bg-background/80 px-2 py-1 text-[0.65rem] tracking-[0.14em] text-primary uppercase backdrop-blur-sm">
          {first === undefined ? "Exemplo" : `${items.length}/${limit}`}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          {slot.kind === "photo" ? (
            <Camera size={16} className="text-primary" />
          ) : (
            <Film size={16} className="text-primary" />
          )}
          {slot.title}
          {limit > 1 ? (
            <span className="ml-auto text-xs font-normal text-muted-foreground">até {limit}</span>
          ) : null}
        </h3>
        <p id={`${slot.key}-guide`} className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {slot.instruction}
        </p>
        <input
          ref={pickerRef}
          type="file"
          multiple={limit > 1}
          aria-label={`Adicionar ${slot.title}`}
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
        {Array.from({ length: limit }, (_, index) => (
          <input
            key={index}
            ref={(element) => {
              fieldRefs.current[index] = element;
            }}
            type="file"
            name={mediaFieldName(slot, index)}
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
          />
        ))}
        {items.length === 0 ? null : (
          <ul className="mt-4 grid gap-2" aria-label={`Arquivos de ${slot.title}`}>
            {items.map((item, index) => (
              <li
                key={item.url}
                className="bevel-inset grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-control border border-border bg-background/50 p-1.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setViewing(item);
                  }}
                  className="h-10 w-10 overflow-hidden rounded-sm border border-primary/30"
                  aria-label={`Ver ${item.file.name}`}
                >
                  {slot.kind === "photo" ? (
                    <img src={item.url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Film size={16} className="m-auto text-primary" />
                  )}
                </button>
                <span className="min-w-0">
                  <span className="block truncate text-xs" title={item.file.name}>
                    {limit > 1 ? `${index + 1}. ` : ""}
                    {item.file.name}
                  </span>
                  <span className="block text-[0.68rem] text-muted-foreground">
                    {sizeLabel(item.file)}
                  </span>
                </span>
                <span className="flex shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-primary"
                    title="Ver arquivo"
                    aria-label={`Ver ${item.file.name}`}
                    onClick={() => {
                      setViewing(item);
                    }}
                  >
                    <Eye size={15} />
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-primary"
                  >
                    <a
                      href={item.url}
                      download={item.file.name}
                      title="Baixar arquivo"
                      aria-label={`Baixar ${item.file.name}`}
                    >
                      <Download size={15} />
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    title="Remover arquivo"
                    aria-label={`Remover ${item.file.name}`}
                    onClick={() => {
                      remove(item);
                    }}
                  >
                    <Trash2 size={15} />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={full}
            className={`bevel-button bevel-gold w-full ${controlClass}`}
            onClick={() => pickerRef.current?.click()}
          >
            <Upload size={15} />
            {slot.kind === "video"
              ? items.length === 0
                ? "Adicionar vídeo"
                : "Substituir vídeo"
              : full
                ? "Limite atingido"
                : items.length === 0
                  ? "Adicionar foto"
                  : "Adicionar outra foto"}
          </Button>
        </div>
        <p
          id={`${slot.key}-error`}
          role={error === null ? undefined : "alert"}
          className="mt-2 text-xs text-destructive"
        >
          {error}
        </p>
      </div>
      <Dialog
        open={viewing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setViewing(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogTitle>{slot.title}</DialogTitle>
          <DialogDescription className="truncate">
            {viewing === null ? "" : `${viewing.file.name} · ${sizeLabel(viewing.file)}`}
          </DialogDescription>
          {viewing === null ? null : slot.kind === "photo" ? (
            <img
              src={viewing.url}
              alt={viewing.file.name}
              className="max-h-[70vh] w-full rounded-control object-contain"
            />
          ) : (
            <video src={viewing.url} controls playsInline className="max-h-[70vh] w-full" />
          )}
          {viewing === null ? null : (
            <Button asChild className={`bevel-button bevel-gold ${controlClass}`}>
              <a href={viewing.url} download={viewing.file.name}>
                <Download size={15} />
                Baixar arquivo
              </a>
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </article>
  );
}
