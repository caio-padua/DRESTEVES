import { ClientOnly, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeft, Camera, Check, CircleDashed, ImagePlus, LockKeyhole, Scan, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { archPipelineStatus } from "@/lib/arch-pipeline";
import type { ArchFileStatus } from "@/lib/arch-pipeline";
import { useExamAccess } from "@/lib/exam-access";
import { scanPair, validateExamFile } from "@/lib/exam-catalog";
import type { ClinicalExam } from "@/lib/exam-catalog";
import { finishExamUpload, listExams, photoUrls, prepareExamUpload, setPhotoView } from "@/lib/exams.functions";
import { isPatientPhoto, photoCoverage, photoGroups } from "@/lib/photo-views";
import type { PhotoView } from "@/lib/photo-views";

const unassigned = "";

function Thumb({ photo, url, selected, pick }: { photo: ClinicalExam; url: string | undefined; selected: boolean; pick: (id: string) => void }): ReactNode {
  return (
    <button type="button" aria-pressed={selected} aria-label={`Abrir foto ${photo.title}`} className="pax-thumb" onClick={() => { pick(photo.id); }}>
      {url === undefined ? <Camera size={18} aria-hidden /> : <img src={url} alt="" width={96} height={96} loading="lazy" referrerPolicy="no-referrer" />}
    </button>
  );
}

function AddPhotos({ label, busy, add }: { label: string; busy: boolean; add: (files: Array<File>) => void }): ReactNode {
  return (
    <label className="pax-key cursor-pointer">
      <ImagePlus size={14} aria-hidden />Adicionar
      <input type="file" multiple accept=".jpg,.jpeg,.png,.webp" aria-label={`Adicionar fotos · ${label}`} disabled={busy} className="sr-only" onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
    </label>
  );
}

function PipelineColumn({ kind, items }: { kind: "STL" | "GLB"; items: ReadonlyArray<ArchFileStatus> }): ReactNode {
  return (
    <div className="min-w-0">
      <h3 className="pax-label">{kind === "STL" ? "STL · medida e fabricação" : "GLB · apresentação"}</h3>
      <ol className="grid gap-2">
        {items.filter((s) => s.file.kind === kind).map((s, i) => (
          <li key={s.file.id} className="pax-step" data-ready={s.ready}>
            <span className="pax-step-num">{kind} {i + 1}</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{s.file.title}</p>
              <p className="pax-hint">{s.file.purpose}</p>
              <p className="mt-1 flex items-center gap-1 text-xs">{s.ready ? <Check size={13} aria-hidden /> : <CircleDashed size={13} aria-hidden />}{s.ready ? "Material completo" : `Falta ${s.missing.join(" e ")}`}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Board({ token }: { token: string }): ReactNode {
  const getExams = useServerFn(listExams);
  const getUrls = useServerFn(photoUrls);
  const prepare = useServerFn(prepareExamUpload);
  const finish = useServerFn(finishExamUpload);
  const move = useServerFn(setPhotoView);
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery({ queryKey: ["exams", token], queryFn: () => getExams({ data: { token } }) });
  const urls = useQuery({ queryKey: ["exam-photo-urls", token], queryFn: () => getUrls({ data: { token } }), staleTime: 10 * 60 * 1000 });
  const [selected, setSelected] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const refresh = async (): Promise<void> => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["exams", token] }), queryClient.invalidateQueries({ queryKey: ["exam-photo-urls", token] })]); };
  const upload = useMutation({
    mutationFn: async ({ view, files }: { view: string | null; files: Array<File> }) => {
      if (files.length === 0 || files.length > 40) { throw new Error("Envie de 1 a 40 fotos por vez."); }
      for (const f of files) {
        if (!/\.(jpg|jpeg|png|webp)$/iu.test(f.name)) { throw new Error("Fotos em JPG, PNG ou WebP."); }
        const invalid = validateExamFile(f.name, f.size);
        if (invalid !== null) { throw new Error(invalid); }
      }
      let done = 0;
      await Promise.all(files.map(async (f) => {
        const target = await prepare({ data: { token, name: f.name, size: f.size } });
        const sent = await supabase.storage.from("clinical-exams").uploadToSignedUrl(target.path, target.uploadToken, f, { contentType: f.type === "" ? "image/jpeg" : f.type });
        if (sent.error !== null) { throw new Error(`Não foi possível gravar ${f.name}.`); }
        await finish({ data: { token, path: target.path, name: f.name, size: f.size, category: "photo", notes: "", requestId: null, photoView: view } });
        done += 1;
        setProgress(`Gravando ${done} de ${files.length}`);
      }));
      return files.length;
    },
    onSuccess: (count) => { setProgress(`${count} ${count === 1 ? "foto gravada" : "fotos gravadas"} no espaço privado.`); },
    onSettled: refresh,
  });
  const reassign = useMutation({ mutationFn: ({ examId, view }: { examId: string; view: string | null }) => move({ data: { token, examId, view } }), onSettled: refresh });

  const photos = data.exams.filter((e) => isPatientPhoto(e));
  const coverage = photoCoverage(data.exams);
  const pair = scanPair(data.exams);
  const steps = archPipelineStatus({ scan: pair.upper !== null && pair.lower !== null, intraoral: coverage.intraoral, face: coverage.face });
  const known = new Set(photoGroups.flatMap((g) => g.views.map((v) => v.id)));
  const loose = photos.filter((p) => p.photo_view === null || !known.has(p.photo_view));
  const urlOf = (id: string): string | undefined => urls.data?.urls.find((u) => u.id === id)?.url;
  const current = photos.find((p) => p.id === selected);
  const add = (view: string | null) => (files: Array<File>): void => { upload.mutate({ view, files }); };
  const essential = photoGroups.flatMap((g) => g.views).filter((v) => v.essential).length;

  return (
    <div className="grid gap-4">
      <section className="pax-well pax-file-card sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <h2 className="pax-title text-xl">{data.patient}</h2>
          <p className="mt-1 flex items-center gap-2 text-xs"><LockKeyhole size={14} aria-hidden />Fotos privadas · só quem tem o link abre</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/clinica/odontograma" className="pax-key"><Scan size={15} aria-hidden />Abrir arcada 3D</Link>
          <Link to="/clinica/exames" className="pax-key">Exames</Link>
        </div>
        <dl className="pax-counts sm:col-span-2">
          <div><dt>Fotos</dt><dd>{coverage.total}</dd></div>
          <div><dt>Dentes e gengiva</dt><dd>{coverage.intraoral}</dd></div>
          <div><dt>Rosto e perfil</dt><dd>{coverage.face}</dd></div>
          <div><dt>Vistas essenciais</dt><dd>{essential - coverage.missing.length} de {essential}</dd></div>
          <div><dt>A classificar</dt><dd>{coverage.unassigned}</dd></div>
        </dl>
        {coverage.missing.length === 0 ? null : <p className="text-xs sm:col-span-2">Falta: {coverage.missing.map((v) => v.label).join(" · ")}</p>}
        {progress === "" ? null : <p role="status" className="text-sm sm:col-span-2">{progress}</p>}
        {upload.error === null ? null : <p role="alert" className="text-sm sm:col-span-2">{upload.error.message}</p>}
        {reassign.error === null ? null : <p role="alert" className="text-sm sm:col-span-2">Não foi possível mover a foto.</p>}
      </section>

      {current === undefined ? null : (
        <section className="pax-panel grid gap-3 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]" aria-label="Foto selecionada">
          {urlOf(current.id) === undefined ? <p className="pax-hint">Abrindo foto…</p> : <img src={urlOf(current.id)} alt={current.title} width={480} height={640} referrerPolicy="no-referrer" className="max-h-[26rem] w-full rounded object-contain" />}
          <div className="grid content-start gap-3">
            <p className="break-words text-sm">{current.title}</p>
            <label className="grid gap-1">
              <span className="pax-label">Vista desta foto</span>
              <select aria-label="Vista desta foto" className="pax-field" disabled={reassign.isPending} value={current.photo_view !== null && known.has(current.photo_view) ? current.photo_view : unassigned} onChange={(e) => { reassign.mutate({ examId: current.id, view: e.target.value === unassigned ? null : e.target.value }); }}>
                <option value={unassigned}>A classificar</option>
                {photoGroups.map((g) => <optgroup key={g.id} label={g.label}>{g.views.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</optgroup>)}
              </select>
            </label>
            <button type="button" className="pax-key justify-self-start" onClick={() => { setSelected(null); }}><X size={14} aria-hidden />Fechar foto</button>
          </div>
        </section>
      )}

      <section className="pax-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="pax-plate">A classificar · {loose.length}</h2>
          <AddPhotos label="A classificar" busy={upload.isPending} add={add(null)} />
        </div>
        <p className="pax-hint mt-3">Solte aqui várias fotos de uma vez · depois toque na foto e escolha a vista</p>
        <div className="pax-thumbs mt-3">{loose.map((p) => <Thumb key={p.id} photo={p} url={urlOf(p.id)} selected={p.id === selected} pick={setSelected} />)}</div>
      </section>

      {photoGroups.map((g) => (
        <section key={g.id} className="pax-panel">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="pax-plate">{g.label}</h2><p className="pax-hint">{g.use}</p></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {g.views.map((v: PhotoView) => {
              const mine = photos.filter((p) => p.photo_view === v.id);
              return (
                <article key={v.id} className="pax-slot" data-empty={mine.length === 0} data-essential={v.essential}>
                  <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0"><h3 className="text-sm font-semibold">{v.label}</h3><p className="pax-hint">{v.hint}</p></div>
                    <span className="pax-count" aria-label={`${mine.length} fotos em ${v.label}`}>{mine.length}</span>
                  </header>
                  <div className="pax-thumbs">{mine.map((p) => <Thumb key={p.id} photo={p} url={urlOf(p.id)} selected={p.id === selected} pick={setSelected} />)}</div>
                  {mine.length === 0 ? <p className="text-xs">{v.essential ? "Falta esta foto" : "Sem foto"}</p> : null}
                  <AddPhotos label={v.label} busy={upload.isPending} add={add(v.id)} />
                </article>
              );
            })}
          </div>
        </section>
      ))}

      <section className="pax-panel">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="pax-plate">Sequência dos arquivos da arcada</h2><p className="pax-hint">Tudo nasce do seu escaneamento e das suas fotos · sem dente de modelo</p></div>
        <div className="mt-4 grid gap-5 lg:grid-cols-2"><PipelineColumn kind="STL" items={steps} /><PipelineColumn kind="GLB" items={steps} /></div>
        <p className="pax-hint mt-4">A tela mostra · o STL mede e fabrica. Lente e coroa saem sempre do STL, nunca do GLB.</p>
      </section>
    </div>
  );
}

function Access(): ReactNode {
  const access = useExamAccess();
  if (!access.ready) { return <p role="status">Preparando acesso privado…</p>; }
  if (access.token === null) { return <section className="pax-panel mx-auto grid max-w-xl gap-3"><h2 className="pax-plate justify-self-start">Fotos da arcada</h2><p className="text-sm">Abra pelo seu link privado ou pela central de exames.</p><Link to="/clinica/exames" className="pax-key pax-primary justify-self-start">Abrir central de exames</Link></section>; }
  return <Suspense fallback={<p role="status">Carregando fotos privadas…</p>}><Board token={access.token} /></Suspense>;
}

/** Private board that files each clinical photograph under a named view and shows what the arch files still need.
 * @returns The photo board page.
 */
export function ArchPhotos(): ReactNode {
  return (
    <main className="pax-console min-h-screen px-3 py-5 sm:px-6">
      <header className="mx-auto mb-5 flex max-w-[1500px] items-center gap-3">
        <Link to="/clinica/exames" className="pax-key" aria-label="Voltar à central de exames"><ArrowLeft size={15} /></Link>
        <h1 className="pax-title text-2xl sm:text-3xl"><Camera className="mr-2 inline" aria-hidden />Fotos da arcada</h1>
      </header>
      <div className="mx-auto max-w-[1500px]"><ClientOnly fallback={<p>Preparando fotos…</p>}><Access /></ClientOnly></div>
    </main>
  );
}
