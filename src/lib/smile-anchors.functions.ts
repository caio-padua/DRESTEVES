import { createServerFn } from "@tanstack/react-start";
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import type { PhotoMarks } from "./lens-proposal";
import { anchorForm, anchorPrompt, anchorSchema, marksFromAnswer } from "./smile-anchors";

const CHUNK = 32_768;

export type AnchorResult = { marks: PhotoMarks; error: null } | { marks: null; error: string };

/** Suggests the facial anchors on a front photo of an open private exam. The photo is read and discarded: nothing is stored. */
export const readSmileAnchors = createServerFn({ method: "POST" })
  .validator(anchorForm)
  .handler(async ({ data }): Promise<AnchorResult> => {
    const { authorizedWorkspace } = await import("./exam-workspace.server");
    await authorizedWorkspace(data.token);
    const bytes = new Uint8Array(await data.photo.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += CHUNK) { binary += String.fromCodePoint(...bytes.subarray(i, i + CHUNK)); }
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6.1-sol",
        input: [{ role: "user", content: [{ type: "input_text", text: anchorPrompt }, { type: "input_image", detail: "high", image_url: `data:${data.photo.type};base64,${btoa(binary)}` }] }],
        text: { format: { type: "json_schema", name: "ancoras_do_sorriso", schema: anchorSchema, strict: true } },
      });
      let text = "";
      let done = false;
      for await (const event of stream) {
        if (event.type === "response.output_text.delta") { text += event.delta; }
        if (event.type === "response.completed") { done = true; }
      }
      const marks = done ? marksFromAnswer(text) : null;
      return marks === null ? { marks: null, error: "Não foi possível ler a foto. Marque os pontos tocando na imagem." } : { marks, error: null };
    } catch (error) {
      if (error instanceof GatewayError) { return { marks: null, error: "A leitura da foto está indisponível agora. Marque os pontos tocando na imagem." }; }
      throw error;
    }
  });
