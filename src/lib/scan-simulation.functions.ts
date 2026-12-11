import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { editImage, GatewayError } from "@lovable.dev/ai-gateway";
import { scanSimulationForm, scanSimulationPrompt } from "./scan-simulation-form";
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
        image: data.photo,
        prompt: scanSimulationPrompt(data.gumColor, data.toothColor),
        size: "1536x1024",
        quality: "high",
        output_format: "webp",
      });
      const b64 = result.data?.[0]?.b64_json;
      if (b64 === undefined) { return { image: null, error: "Não foi possível gerar a imagem." }; }
      const bytes = Uint8Array.from(atob(b64), (letter) => letter.codePointAt(0) ?? 0);
      const path = `${workspaceId}/preview-${crypto.randomUUID()}.webp`;
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const upload = await supabaseAdmin.storage.from("clinical-exams").upload(path, bytes, { contentType: "image/webp", upsert: false });
      if (upload.error !== null) { return { image: null, error: "A imagem foi gerada, mas não pôde ser salva." }; }
      const record = await supabaseAdmin.from("clinical_exams").insert({
        workspace_id: workspaceId,
        category: "photo",
        title: "Arcada pintada com IA",
        file_name: "arcada-pintada-ia.webp",
        storage_path: path,
        byte_size: bytes.byteLength,
        status: "received",
        notes: "Imagem estática de apresentação · cobrança aguarda PaxMed",
      });
      if (record.error !== null) { return { image: null, error: "A imagem foi salva, mas não pôde ser registrada." }; }
      const signed = await supabaseAdmin.storage.from("clinical-exams").createSignedUrl(path, 300);
      if (signed.error !== null) { return { image: null, error: "A imagem foi salva na central de exames." }; }
      return { image: signed.data.signedUrl, error: null };
    } catch (error) {
      if (error instanceof GatewayError) { return { image: null, error: "Recurso indisponível no momento. Tente novamente." }; }
      throw error;
    }
  });
