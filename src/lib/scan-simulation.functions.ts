import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { editImage, GatewayError } from "@lovable.dev/ai-gateway";
import { paintedViewsInput, paintFolder, scanSimulationForm, scanSimulationPrompt } from "./scan-simulation-form";
import type { SimulationResult } from "./smile-simulation.functions";

export const simulateScanGingiva = createServerFn({ method: "POST" })
  .validator(scanSimulationForm)
  .handler(async ({ data }): Promise<SimulationResult> => {
    setResponseHeader("Cache-Control", "no-store");
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    const workspaceId = await authorizedWorkspace(data.token);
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
      const path = data.viewId === "" ? `${workspaceId}/preview-${crypto.randomUUID()}.webp` : `${workspaceId}/${paintFolder(data.gumName, data.toothName, data.missing)}/${data.viewId}.webp`;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const upload = await supabaseAdmin.storage.from("clinical-exams").upload(path, bytes, { contentType: "image/webp", upsert: true });
      if (upload.error !== null) { return { image: null, error: "A imagem foi gerada, mas não pôde ser salva." }; }
      const record = await supabaseAdmin.from("clinical_exams").upsert({
        workspace_id: workspaceId,
        category: "photo",
        title: "Arcada pintada com IA",
        file_name: "arcada-pintada-ia.webp",
        storage_path: path,
        byte_size: bytes.byteLength,
        status: "received",
        notes: "Imagem estática de apresentação · cobrança aguarda PaxMed",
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
    const folder = `${workspaceId}/${paintFolder(data.gumName, data.toothName, data.missing)}`;
    return Promise.all(data.viewIds.map(async (id) => {
      const file = await supabaseAdmin.storage.from("clinical-exams").download(`${folder}/${id}.webp`);
      if (file.error !== null) { return null; }
      const bytes = new Uint8Array(await file.data.arrayBuffer());
      let text = "";
      for (const b of bytes) { text += String.fromCodePoint(b); }
      return `data:image/webp;base64,${btoa(text)}`;
    }));
  });
