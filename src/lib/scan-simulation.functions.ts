import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { editImage, GatewayError } from "@lovable.dev/ai-gateway";
import { accessSchema } from "@/lib/exam-catalog";
import { paintedViewsInput, paintFolder, projectedPaintFolder, scanSimulationForm, scanSimulationPrompt } from "./scan-simulation-form";
import { CREDITS_PER_EXAM, examChargeLabel } from "./exam-credits";
import { viewCameraSchema } from "./tissue-projection";
import type { ViewCamera } from "./tissue-projection";
import type { SimulationResult } from "./smile-simulation.functions";

export const simulateScanGingiva = createServerFn({ method: "POST" })
  .validator(scanSimulationForm)
  .handler(async ({ data }): Promise<SimulationResult> => {
    setResponseHeader("Cache-Control", "no-store");
    const { alreadyCharged, authorizedWorkspace, chargeCredits, creditBalance } = await import("./exam-workspace.server");
    const workspaceId = await authorizedWorkspace(data.token);
    const label = examChargeLabel(data.camera === null ? paintFolder(data.gumName, data.toothName, data.missing) : projectedPaintFolder(data.gumName, data.toothName, data.missing));
    const paid = await alreadyCharged(workspaceId, label);
    if (!paid && await creditBalance(workspaceId) < CREDITS_PER_EXAM) { return { image: null, error: "Saldo de créditos insuficiente para processar este exame." }; }
    try {
      const result = await editImage({
        model: "openai/gpt-image-2.5-sunburst",
        image: [data.photo, data.segmentation],
        prompt: scanSimulationPrompt(data),
        size: "1536x1024",
        quality: "high",
        output_format: "webp",
      });
      const b64 = result.data?.[0]?.b64_json;
      if (b64 === undefined) { return { image: null, error: "Não foi possível gerar a imagem." }; }
      const bytes = Uint8Array.from(atob(b64), (letter) => letter.codePointAt(0) ?? 0);
      const folder = data.camera === null ? paintFolder(data.gumName, data.toothName, data.missing) : projectedPaintFolder(data.gumName, data.toothName, data.missing);
      const path = data.viewId === "" ? `${workspaceId}/preview-${crypto.randomUUID()}.webp` : `${workspaceId}/${folder}/${data.viewId}.webp`;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const upload = await supabaseAdmin.storage.from("clinical-exams").upload(path, bytes, { contentType: "image/webp", upsert: true });
      if (upload.error !== null) { return { image: null, error: "A imagem foi gerada, mas não pôde ser salva." }; }
      if (data.camera !== null && data.viewId !== "") {
        const meta = await supabaseAdmin.storage.from("clinical-exams").upload(`${workspaceId}/${folder}/${data.viewId}.json`, new TextEncoder().encode(JSON.stringify(data.camera)), { contentType: "application/octet-stream", upsert: true });
        if (meta.error !== null) { return { image: null, error: "A câmera da vista não pôde ser salva." }; }
      }
      if (!paid) { await chargeCredits(workspaceId, CREDITS_PER_EXAM, label); }

      const record = await supabaseAdmin.from("clinical_exams").upsert({
        workspace_id: workspaceId,
        category: "photo",
        title: "Arcada pintada com IA",
        file_name: "arcada-pintada-ia.webp",
        storage_path: path,
        byte_size: bytes.byteLength,
        status: "received",
        notes: data.camera === null ? "Imagem estática de apresentação" : "Vista pintada com câmera salva para projeção 3D",
      }, { onConflict: "storage_path" });
      if (record.error !== null) { return { image: null, error: "A imagem foi salva, mas não pôde ser registrada." }; }
      return { image: `data:image/webp;base64,${b64}`, error: null };
    } catch (error) {
      if (error instanceof GatewayError) { return { image: null, error: "Recurso indisponível no momento. Tente novamente." }; }
      throw error;
    }
  });

/** Painted views already saved for this exam and colour set; missing ones come back null. */
export const loadPaintedViews = createServerFn({ method: "POST" })
  .validator(paintedViewsInput)
  .handler(async ({ data }): Promise<Array<string | null>> => {
    setResponseHeader("Cache-Control", "no-store");
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    const workspaceId = await authorizedWorkspace(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const folder = `${workspaceId}/${data.projected === true ? projectedPaintFolder(data.gumName, data.toothName, data.missing) : paintFolder(data.gumName, data.toothName, data.missing)}`;
    return Promise.all(data.viewIds.map(async (id) => {
      const file = await supabaseAdmin.storage.from("clinical-exams").download(`${folder}/${id}.webp`);
      if (file.error !== null) { return null; }
      const bytes = new Uint8Array(await file.data.arrayBuffer());
      let text = "";
      for (const b of bytes) { text += String.fromCodePoint(b); }
      return `data:image/webp;base64,${btoa(text)}`;
    }));
  });

/** Cameras saved with each projected painted view; views without one come back null. */
export const loadPaintCameras = createServerFn({ method: "POST" })
  .validator(paintedViewsInput)
  .handler(async ({ data }): Promise<Array<ViewCamera | null>> => {
    setResponseHeader("Cache-Control", "no-store");
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    const workspaceId = await authorizedWorkspace(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const folder = `${workspaceId}/${projectedPaintFolder(data.gumName, data.toothName, data.missing)}`;
    return Promise.all(data.viewIds.map(async (id): Promise<ViewCamera | null> => {
      const file = await supabaseAdmin.storage.from("clinical-exams").download(`${folder}/${id}.json`);
      if (file.error !== null) { return null; }
      const parsed = viewCameraSchema.safeParse(JSON.parse(await file.data.text()));
      return parsed.success ? parsed.data : null;
    }));
  });

/** Prepaid credit balance of the exam workspace. */
export const loadCreditBalance = createServerFn({ method: "POST" })
  .validator(accessSchema)
  .handler(async ({ data }): Promise<{ balance: number; perExam: number }> => {
    setResponseHeader("Cache-Control", "no-store");
    const { authorizedWorkspace, creditBalance } = await import("./exam-workspace.server");
    const workspaceId = await authorizedWorkspace(data.token);
    return { balance: await creditBalance(workspaceId), perExam: CREDITS_PER_EXAM };
  });
