import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { ChangeEvent, MouseEvent, ReactNode } from "react";
import { anchorsFromPhoto, photoPointLabels, photoPoints } from "@/lib/lens-proposal";
import type { Anchor, PhotoMarks, PhotoPointId } from "@/lib/lens-proposal";
import { anchorPhotoMaxBytes, anchorPhotoTypes } from "@/lib/smile-anchors";
import { readSmileAnchors } from "@/lib/smile-anchors.functions";

type Props = { token: string | null; intercanine: number; onAnchors: (anchors: Array<Anchor>) => void };
type Photo = { url: string; file: File; aspect: number };

/** Front photo of the smile with the facial anchors marked on it. The photo stays in this tab: it is never stored.
 * @param props Private access for the automatic reading, the scale from the scan and where the anchors go.
 * @returns Photo, points and the list to mark.
 */
export function MidlinePhoto(props: Props): ReactNode {
  const { token, intercanine, onAnchors } = props;
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [marks, setMarks] = useState<PhotoMarks>({});
  const [active, setActive] = useState<PhotoPointId>("linha_dental");
  const [message, setMessage] = useState<string | null>(null);
  const read = useServerFn(readSmileAnchors);
  const url = photo?.url;
  useEffect((): (() => void) => (): void => { if (url !== undefined) { URL.revokeObjectURL(url); } }, [url]);
  const aspect = photo?.aspect ?? 1;
  useEffect((): void => { onAnchors(anchorsFromPhoto(marks, aspect, intercanine)); }, [marks, aspect, intercanine, onAnchors]);
  const suggest = useMutation({
    mutationFn: async (): Promise<void> => {
      if (photo === null || token === null) { return; }
      const form = new FormData();
      form.set("token", token);
      form.set("photo", photo.file);
      const result = await read({ data: form });
      if (result.marks === null) { setMessage(result.error); return; }
      setMarks(result.marks);
      setMessage(`${String(Object.keys(result.marks).length)} de ${String(photoPoints.length)} pontos sugeridos · confira cada um`);
    },
    onError: (): void => { setMessage("A leitura da foto falhou. Marque os pontos tocando na imagem."); },
  });
  const choose = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file === undefined) { return; }
    if (!anchorPhotoTypes.includes(file.type) || file.size > anchorPhotoMaxBytes) { setMessage("Use uma foto JPG, PNG ou WebP de até 8 MB."); return; }
    const next = URL.createObjectURL(file);
    const image = new Image();
    image.addEventListener("load", (): void => { setPhoto({ url: next, file, aspect: image.naturalWidth / Math.max(1, image.naturalHeight) }); setMarks({}); setMessage(null); });
    image.src = next;
  };
  const place = (event: MouseEvent<HTMLButtonElement>): void => {
    const box = event.currentTarget.getBoundingClientRect();
    setMarks({ ...marks, [active]: { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height } });
    const next = photoPoints.find((id): boolean => id !== active && marks[id] === undefined);
    if (next !== undefined) { setActive(next); }
  };

  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-2">
        <label className="grid gap-1"><span className="pax-label">Foto de frente sorrindo</span><input type="file" accept={anchorPhotoTypes.join(",")} className="pax-field" onChange={choose} /></label>
        {photo === null ? <p className="pax-well pax-stack p-3 text-sm">Sem foto · a linha média fica no valor digitado ao lado</p> : (
          <button type="button" className="relative block w-full overflow-hidden rounded-md" aria-label={`Tocar na foto para marcar: ${photoPointLabels[active]}`} onClick={place}>
            <img src={photo.url} alt="Foto de frente do sorriso" className="block w-full" />
            {photoPoints.map((id) => {
              const m = marks[id];
              return m === undefined ? null : <span key={id} aria-hidden className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b1629] ${id === active ? "bg-white" : "bg-[#e8c36a]"}`} style={{ left: `${String(m.x * 100)}%`, top: `${String(m.y * 100)}%` }} />;
            })}
          </button>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="pax-key pax-primary" disabled={photo === null || token === null || suggest.isPending} onClick={(): void => { suggest.mutate(); }}>{suggest.isPending ? "Lendo a foto…" : "Sugerir os pontos pela foto"}</button>
          <button type="button" className="pax-key" disabled={Object.keys(marks).length === 0} onClick={(): void => { setMarks({}); }}>Limpar pontos</button>
        </div>
        <p className="pax-hint">{token === null ? "Leitura automática só com o exame aberto · marque tocando na foto" : "A foto é lida e descartada · nada é gravado"}</p>
        {message === null ? null : <p role="status" className="text-sm">{message}</p>}
      </div>
      <ul className="grid content-start gap-1">
        {photoPoints.map((id) => (
          <li key={id}><button type="button" aria-pressed={active === id} className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left text-xs ${active === id ? "border-primary" : "border-foreground/20"}`} onClick={(): void => { setActive(id); }}><span className="min-w-0 truncate">{photoPointLabels[id]}</span><span className="shrink-0">{marks[id] === undefined ? "marcar" : "marcado"}</span></button></li>
        ))}
      </ul>
    </div>
  );
}
