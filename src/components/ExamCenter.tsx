import { ClientOnly, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useState } from "react";
import type { ReactNode } from "react";
import { unzipSync } from "fflate";
import { ArrowLeft, ChevronDown, ChevronUp, Download, FileText, FolderOpen, LockKeyhole, Scan, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useExamAccess } from "@/lib/exam-access";
import { classifyExam, examCategories, scanPair, validateExamFile } from "@/lib/exam-catalog";
import type { ClinicalExam } from "@/lib/exam-catalog";
import { createExamWorkspace, examFileUrl, finishExamUpload, listExams, prepareExamUpload, requestExam } from "@/lib/exams.functions";

function Fold({ title, children, initial = true }: { title: string; children: ReactNode; initial?: boolean }): ReactNode {
  const [open, setOpen] = useState(initial);
  return <section className="pax-panel"><button type="button" aria-expanded={open} onClick={() => { setOpen(!open); }} className="flex w-full items-center justify-between gap-3"><h2 className="pax-plate">{title}</h2>{open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>{open ? <div className="mt-4">{children}</div> : null}</section>;
}

function CategorySelect({ value, change, label }: { value: string; change: (v: string) => void; label: string }): ReactNode {
  const groups = [...new Set(examCategories.map((c) => c.group))];
  return <label className="grid gap-1"><span className="pax-label">{label}</span><select aria-label={label} value={value} onChange={(e) => { change(e.target.value); }} className="pax-field w-full">{groups.map((g) => <optgroup key={g} label={g}>{examCategories.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</optgroup>)}</select></label>;
}

function ExamRow({ exam, token }: { exam: ClinicalExam; token: string }): ReactNode {
  const fileUrl = useServerFn(examFileUrl);
  const download = useMutation({ mutationFn: () => fileUrl({ data: { token, examId: exam.id, download: true } }) });
  const preview = useMutation({ mutationFn: () => fileUrl({ data: { token, examId: exam.id, download: false } }) });
  const category = examCategories.find((c) => c.id === exam.category)?.label ?? exam.category;
  return <article className="pax-well pax-file-card min-w-0">
    <p className="flex min-w-0 gap-2"><FileText size={16} className="shrink-0" /><span className="break-words text-sm">{exam.title}</span></p>
    <p className="pax-label">{category}</p><p className="text-xs">{new Date(exam.created_at).toLocaleDateString("pt-BR")} · {exam.status === "received" ? "Recebido" : "Solicitado"}{exam.byte_size === null ? "" : ` · ${(exam.byte_size / 1024 / 1024).toFixed(1)} MB`}</p>
    {exam.notes === "" ? null : <p className="text-xs">{exam.notes}</p>}
    {exam.storage_path === null ? null : <div className="flex flex-wrap gap-2">
      <button type="button" className="pax-key" disabled={download.isPending} onClick={() => { download.mutate(); }}><Download size={14} />Preparar download</button>
      {download.data === undefined ? null : <a href={download.data.url} className="pax-key" referrerPolicy="no-referrer">Baixar arquivo</a>}
      {/\.(pdf|jpg|jpeg|png|webp)$/iu.test(exam.file_name ?? "") ? <button type="button" className="pax-key" onClick={() => { preview.mutate(); }}>Visualizar</button> : null}
    </div>}
    {preview.data === undefined ? null : exam.category === "photo" ? <img src={preview.data.url} alt={exam.title} width={480} height={320} loading="lazy" className="max-h-72 w-full rounded object-contain" /> : <a className="pax-key" href={preview.data.url} target="_blank" rel="noreferrer">Abrir documento</a>}
    {download.error === null && preview.error === null ? null : <p role="alert" className="text-sm">Não foi possível abrir este arquivo.</p>}
  </article>;
}

function PrivateCenter({ token }: { token: string }): ReactNode {
  const getExams = useServerFn(listExams);
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery({ queryKey: ["exams", token], queryFn: () => getExams({ data: { token } }) });
  const prepare = useServerFn(prepareExamUpload);
  const finish = useServerFn(finishExamUpload);
  const request = useServerFn(requestExam);
  const [files, setFiles] = useState<Array<File>>([]);
  const [category, setCategory] = useState("unclassified");
  const [notes, setNotes] = useState("");
  const [progress, setProgress] = useState("");
  const [requestCategory, setRequestCategory] = useState("scan");
  const [requestTitle, setRequestTitle] = useState("");
  const [requestNotes, setRequestNotes] = useState("");
  const [requestId, setRequestId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const upload = useMutation({ mutationFn: async () => {
    if (files.length === 0) { throw new Error("Selecione os arquivos."); }
    if (category === "unclassified") { throw new Error("Confirme a categoria antes de enviar."); }
    const expanded = await Promise.all(files.map(async (f) => {
      const invalid = validateExamFile(f.name, f.size);
      if (invalid !== null) { throw new Error(invalid); }
      if (!/\.zip$/iu.test(f.name)) { return [f]; }
      const zip = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (entry) => entry.originalSize <= 50 * 1024 * 1024 && /\.(stl|pdf)$/iu.test(entry.name) && !entry.name.includes("..") });
      const entries = Object.entries(zip);
      if (entries.length > 40 || entries.reduce((sum, [, bytes]) => sum + bytes.length, 0) > 200 * 1024 * 1024) { throw new Error("ZIP muito grande. Envie as arcadas separadamente."); }
      return [f, ...entries.map(([name, bytes]) => new File([new Uint8Array(bytes)], name.split("/").at(-1) ?? name, { type: "application/octet-stream" }))];
    }));
    let pending = expanded.flat();
    if (pending.length > 50) { throw new Error("Envie até 50 arquivos por vez."); }
    if (requestId !== null) { pending = pending.slice(0, 1); }
    await Promise.all(pending.map(async (f, index) => {
      setProgress(`Enviando ${index + 1} de ${pending.length} · ${f.name}`);
      const target = await prepare({ data: { token, name: f.name, size: f.size } });
      const contentType = /\.pdf$/iu.test(f.name) ? "application/pdf" : /\.(jpg|jpeg|png|webp)$/iu.test(f.name) ? f.type : "application/octet-stream";
      // The private bucket refuses the type a browser gives a JSON or scan file; those travel as plain bytes.
      const body = contentType === "application/octet-stream" ? new Blob([await f.arrayBuffer()], { type: contentType }) : f;
      const result = await supabase.storage.from("clinical-exams").uploadToSignedUrl(target.path, target.uploadToken, body, { contentType });
      if (result.error !== null) { throw new Error(`Não foi possível enviar ${f.name}.`); }
      const suggestion = classifyExam(f.name);
      const extracted = !files.some((original) => original.name === f.name);
      const detectedCategory = extracted ? (/\.pdf$/iu.test(f.name) ? "request" : suggestion.category) : category;
      await finish({ data: { token, path: target.path, name: f.name, size: f.size, category: detectedCategory, notes, requestId } });
    }));
  }, onSuccess: async () => { setProgress("Arquivos recebidos com segurança."); setFiles([]); setRequestId(null); await queryClient.invalidateQueries({ queryKey: ["exams", token] }); }, onError: async () => { await queryClient.invalidateQueries({ queryKey: ["exams", token] }); } });
  const createRequest = useMutation({ mutationFn: () => request({ data: { token, category: requestCategory, title: requestTitle, notes: requestNotes } }), onSuccess: async () => { setRequestTitle(""); setRequestNotes(""); await queryClient.invalidateQueries({ queryKey: ["exams", token] }); } });
  const photos = data.exams.filter((e) => e.category === "photo");
  const received = data.exams.filter((e) => e.status === "received" && e.category !== "photo");
  const requests = data.exams.filter((e) => e.status === "requested");
  const groups = [...new Set(received.map((e) => examCategories.find((c) => c.id === e.category)?.group ?? "Outros"))];
  const pair = scanPair(data.exams);
  return <div className="grid gap-4">
    <section className="pax-well pax-file-card sm:grid-cols-[1fr_auto]">
      <div><h2 className="pax-title text-xl">{data.patient}</h2><p className="mt-1 flex items-center gap-2 text-xs"><LockKeyhole size={14} />Teste privado · link válido por 30 dias</p></div>
      <div className="flex flex-wrap gap-2"><Link to="/clinica/odontograma" className="pax-key"><Scan size={15} />Apresentar arcada 3D</Link><Link to="/clinica/mapa-do-caso" className="pax-key">Mapa do caso</Link><Link to="/clinica/resultado" className="pax-key pax-primary">Ver o resultado</Link><Link to="/clinica/proposta-de-lentes" className="pax-key">Proposição de lentes</Link><Link to="/clinica/separacao" className="pax-key">Arcada separada</Link><Link to="/clinica/prova" className="pax-key">Prova na boca</Link><Link to="/clinica/fotos" className="pax-key">Fotos da arcada</Link><Link to="/clinica/oral-scan" className="pax-key">Oral Scan</Link><Link to="/clinica/vistorias" className="pax-key">Vistorias do motor</Link><button type="button" className="pax-key" onClick={() => { void navigator.clipboard.writeText(`${window.location.origin}/clinica/exames#acesso=${token}`).then(() => { setCopied(true); return true; }); }}>{copied ? "Link copiado" : "Copiar link privado"}</button></div>
      <p className="text-xs sm:col-span-2">{pair.upper !== null && pair.lower !== null ? "Arcadas superior e inferior disponíveis no 3D" : "Envie upper.stl e lower.stl para visualizar sua arcada"}</p>
    </section>
    <Fold title="Receber arquivos · upload segmentado">
      <div className="grid gap-3 sm:grid-cols-2"><CategorySelect label="Categoria do envio" value={category} change={setCategory} /><label className="grid gap-1"><span className="pax-label">Vincular ao pedido</span><select aria-label="Vincular ao pedido" className="pax-field" value={requestId ?? ""} onChange={(e) => { setRequestId(e.target.value === "" ? null : e.target.value); const r = requests.find((v) => v.id === e.target.value); if (r !== undefined) { setCategory(r.category); } }}><option value="">Novo arquivo</option>{requests.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
      <label className="pax-well pax-file-card sm:col-span-2"><span className="pax-label flex items-center gap-2"><Upload size={15} />Selecionar fotos ou exames</span><input aria-label="Selecionar fotos ou exames" type="file" multiple accept=".pdf,.zip,.stl,.ply,.obj,.dcm,.jpg,.jpeg,.png,.webp" onChange={(e) => { const selectedFiles = Array.from(e.target.files ?? []); setFiles(selectedFiles); const suggestion = classifyExam(selectedFiles[0]?.name ?? ""); if (requestId === null) { setCategory(suggestion.category); } setProgress(""); upload.reset(); }} /><span className="text-xs">50 MB por arquivo · ZIP extrai STL e PDF · categoria confirmada pelo doutor</span></label>
      <label className="grid gap-1"><span className="pax-label">Observações do recebimento</span><input className="pax-field" value={notes} maxLength={2000} onChange={(e) => { setNotes(e.target.value); }} /></label><button type="button" disabled={upload.isPending || files.length === 0} className="pax-key pax-primary self-end" onClick={() => { upload.mutate(); }}>{upload.isPending ? "Enviando…" : "Enviar arquivos"}</button></div>
      <ul className="mt-3 grid gap-1 text-xs">{files.map((f) => <li key={f.name}>{f.name}</li>)}</ul>{progress === "" ? null : <p role="status" className="mt-3 text-sm">{progress}</p>}{upload.error === null ? null : <p role="alert" className="mt-3 text-sm">{upload.error.message}</p>}
    </Fold>
    <Fold title={`Fotos · ${photos.length}`} initial={false}><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{photos.map((e) => <ExamRow key={e.id} exam={e} token={token} />)}</div>{photos.length === 0 ? <p className="pax-hint">Nenhuma foto recebida</p> : null}</Fold>
    <Fold title={`Exames · ${received.length}`}>{groups.map((g) => <section key={g} className="mb-4"><h3 className="pax-label mb-2">{g}</h3><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{received.filter((e) => (examCategories.find((c) => c.id === e.category)?.group ?? "Outros") === g).map((e) => <ExamRow key={e.id} exam={e} token={token} />)}</div></section>)}{received.length === 0 ? <p className="pax-hint">Nenhum exame recebido</p> : null}</Fold>
    <Fold title={`Solicitar e acompanhar exames · ${requests.length}`} initial={false}><form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); createRequest.mutate(); }}><CategorySelect label="Tipo de exame solicitado" value={requestCategory} change={setRequestCategory} /><label className="grid gap-1"><span className="pax-label">Nome do pedido</span><input className="pax-field" required minLength={2} maxLength={180} value={requestTitle} onChange={(e) => { setRequestTitle(e.target.value); }} /></label><label className="grid gap-1"><span className="pax-label">Indicação / orientações</span><textarea className="pax-field" maxLength={2000} value={requestNotes} onChange={(e) => { setRequestNotes(e.target.value); }} /></label><button type="submit" className="pax-key self-end" disabled={createRequest.isPending}>Salvar pedido</button></form><p className="mt-3 text-xs">Pedido registrado · sem assinatura digital · sem envio externo nesta fase</p>{createRequest.error === null ? null : <p role="alert">{createRequest.error.message}</p>}<div className="mt-4 grid gap-3 sm:grid-cols-2">{requests.map((e) => <div key={e.id}><ExamRow exam={e} token={token} /><button type="button" className="pax-key mt-2" onClick={() => { const blob = new Blob([`SOLICITAÇÃO DE EXAME\nPaciente: ${data.patient}\n${e.title}\n${examCategories.find((c) => c.id === e.category)?.label ?? e.category}\n${e.notes}\nSem assinatura digital — revisão e assinatura do profissional necessárias.`], { type: "text/plain;charset=utf-8" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "solicitacao-exame.txt"; a.click(); setTimeout(() => { URL.revokeObjectURL(url); }, 30_000); }}>Baixar pedido</button></div>)}</div></Fold>
    <p className="pax-hint">Escaneamento: superfícies dentárias · não substitui tomografia · premium e impressão direta aguardam integração</p>
  </div>;
}

function AccessCenter(): ReactNode {
  const access = useExamAccess();
  const create = useServerFn(createExamWorkspace);
  const [patient, setPatient] = useState("");
  const mutation = useMutation({ mutationFn: () => create({ data: { patient } }), onSuccess: (result) => { access.accept(result.token); } });
  if (!access.ready) { return <p role="status">Preparando acesso privado…</p>; }
  if (access.token !== null) { return <Suspense fallback={<p role="status">Carregando exames privados…</p>}><PrivateCenter token={access.token} /></Suspense>; }
  return <section className="pax-panel mx-auto max-w-xl"><h2 className="pax-plate">Espaço privado de teste</h2><p className="my-4 text-sm">Abra seu link privado ou crie um espaço para receber arquivos.</p><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}><label className="grid gap-1"><span className="pax-label">Nome do paciente</span><input className="pax-field" required minLength={2} maxLength={100} value={patient} onChange={(e) => { setPatient(e.target.value); }} /></label><button type="submit" disabled={mutation.isPending} className="pax-key pax-primary">Criar espaço privado</button></form>{mutation.error === null ? null : <p role="alert">{mutation.error.message}</p>}<p className="mt-3 text-xs">Quem possui o link acessa os exames · não compartilhe publicamente</p></section>;
}

export function ExamCenter(): ReactNode {
  return <main className="pax-console min-h-screen px-3 py-5 sm:px-6"><header className="mx-auto mb-5 flex max-w-[1500px] items-center gap-3"><Link to="/clinica/avaliacao" className="pax-key" aria-label="Voltar à avaliação clínica"><ArrowLeft size={15} /></Link><h1 className="pax-title text-2xl sm:text-3xl"><FolderOpen className="mr-2 inline" />Central de fotos e exames</h1></header><div className="mx-auto max-w-[1500px]"><Link to="/clinica/tomografia" className="pax-key mb-4"><Scan size={15} />Simulação de tomografia</Link><ClientOnly fallback={<p>Preparando central…</p>}><AccessCenter /></ClientOnly></div></main>;
}
