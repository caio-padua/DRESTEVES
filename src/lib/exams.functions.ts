import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { accessSchema, categorySchema, maxExamBytes, validateExamFile } from "./exam-catalog";
import { photoViewSchema } from "./photo-views";

export const createExamWorkspace = createServerFn({ method: "POST" })
  .validator(z.object({ patient: z.string().trim().min(2).max(100) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { hashAccess } = await import("./exam-workspace.server");
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) => v.toString(16).padStart(2, "0")).join("");
    const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const row = await supabaseAdmin.from("exam_workspaces").insert({ patient_label: data.patient, access_hash: await hashAccess(token), expires_at: expires });
    if (row.error !== null) { throw new Error("Não foi possível criar o espaço privado."); }
    return { token, expires };
  });

export const listExams = createServerFn({ method: "POST" }).validator(accessSchema).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "no-store");
  const { authorizedWorkspace, workspaceExams } = await import("./exam-workspace.server");
  return workspaceExams(await authorizedWorkspace(data.token));
});

export const prepareExamUpload = createServerFn({ method: "POST" })
  .validator(accessSchema.extend({ name: z.string().min(1).max(180), size: z.number().int().positive().max(maxExamBytes) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const invalid = validateExamFile(data.name, data.size);
    if (invalid !== null) { throw new Error(invalid); }
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    const id = await authorizedWorkspace(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const extension = data.name.split(".").at(-1)?.toLowerCase() ?? "bin";
    const path = `${id}/${crypto.randomUUID()}.${extension}`;
    const upload = await supabaseAdmin.storage.from("clinical-exams").createSignedUploadUrl(path, { upsert: false });
    if (upload.error !== null) { throw new Error("Não foi possível preparar o envio privado."); }
    return { path, uploadToken: upload.data.token };
  });

export const finishExamUpload = createServerFn({ method: "POST" })
  .validator(accessSchema.extend({ path: z.string().max(250), name: z.string().max(180), size: z.number().int().positive().max(maxExamBytes), category: categorySchema, notes: z.string().max(2000), requestId: z.uuid().nullable(), photoView: photoViewSchema.nullable().default(null) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    const id = await authorizedWorkspace(data.token);
    if (!new RegExp(`^${id}/[a-f0-9-]+\\.[a-z]+$`, "u").test(data.path) || validateExamFile(data.name, data.size) !== null) { throw new Error("Arquivo inválido para este espaço."); }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const info = await supabaseAdmin.storage.from("clinical-exams").info(data.path);
    if (info.error !== null || info.data.size !== data.size) { throw new Error("Envio incompleto. Tente novamente."); }
    const values = { category: data.category, title: data.name, file_name: data.name, storage_path: data.path, byte_size: data.size, status: "received", notes: data.notes, photo_view: data.category === "photo" ? data.photoView : null };
    if (data.requestId === null) {
      const row = await supabaseAdmin.from("clinical_exams").insert({ ...values, workspace_id: id });
      if (row.error !== null) { throw new Error("Não foi possível registrar o arquivo."); }
    } else {
      const row = await supabaseAdmin.from("clinical_exams").update(values).eq("id", data.requestId).eq("workspace_id", id).eq("status", "requested").select("id").single();
      if (row.error !== null) { throw new Error("Pedido não encontrado neste espaço."); }
    }
    return { success: true };
  });

export const requestExam = createServerFn({ method: "POST" })
  .validator(accessSchema.extend({ category: categorySchema, title: z.string().trim().min(2).max(180), notes: z.string().max(2000) }))
  .handler(async ({ data }) => {
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    const id = await authorizedWorkspace(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = await supabaseAdmin.from("clinical_exams").insert({ workspace_id: id, category: data.category, title: data.title, notes: data.notes, status: "requested" });
    if (row.error !== null) { throw new Error("Não foi possível salvar o pedido."); }
    return { success: true };
  });

export const examFileUrl = createServerFn({ method: "POST" })
  .validator(accessSchema.extend({ examId: z.uuid(), download: z.boolean() }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    const id = await authorizedWorkspace(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = await supabaseAdmin.from("clinical_exams").select("storage_path,file_name").eq("id", data.examId).eq("workspace_id", id).single();
    if (row.error !== null || row.data.storage_path === null) { throw new Error("Arquivo não encontrado neste espaço."); }
    const signed = await supabaseAdmin.storage.from("clinical-exams").createSignedUrl(row.data.storage_path, 300, data.download ? { download: row.data.file_name ?? "exame" } : {});
    if (signed.error !== null) { throw new Error("Não foi possível abrir o exame."); }
    return { url: signed.data.signedUrl };
  });

export const setPhotoView = createServerFn({ method: "POST" })
  .validator(accessSchema.extend({ examId: z.uuid(), view: photoViewSchema.nullable() }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    const id = await authorizedWorkspace(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = await supabaseAdmin.from("clinical_exams").update({ photo_view: data.view }).eq("id", data.examId).eq("workspace_id", id).eq("category", "photo").select("id").single();
    if (row.error !== null) { throw new Error("Foto não encontrada neste espaço."); }
    return { success: true };
  });

export const photoUrls = createServerFn({ method: "POST" }).validator(accessSchema).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "no-store");
  const { authorizedWorkspace } = await import("./exam-workspace.server");
  const id = await authorizedWorkspace(data.token);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows = await supabaseAdmin.from("clinical_exams").select("id,storage_path").eq("workspace_id", id).eq("category", "photo").eq("status", "received").not("storage_path", "is", null).limit(200);
  if (rows.error !== null) { throw new Error("Não foi possível carregar as fotos."); }
  const paths = rows.data.flatMap((r) => (r.storage_path === null ? [] : [r.storage_path]));
  if (paths.length === 0) { return { urls: [] }; }
  const signed = await supabaseAdmin.storage.from("clinical-exams").createSignedUrls(paths, 900);
  if (signed.error !== null) { throw new Error("Não foi possível abrir as fotos."); }
  return { urls: rows.data.flatMap((r) => { const url = signed.data.find((s) => s.path === r.storage_path)?.signedUrl ?? ""; return url === "" ? [] : [{ id: r.id, url }]; }) };
});
