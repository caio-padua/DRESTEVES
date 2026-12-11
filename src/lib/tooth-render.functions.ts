import { createServerFn } from "@tanstack/react-start";
import { editImage, GatewayError } from "@lovable.dev/ai-gateway";
import { toothRenderPrompt, toothViewInput } from "./tooth-render";
import { authorizedWorkspace } from "./exam-workspace.server";

export type ToothViewResult = { image: string; error: null } | { image: null; error: string };

export const renderToothView = createServerFn({ method: "POST" })
  .validator(toothViewInput)
  .handler(async ({ data }): Promise<ToothViewResult> => {
    await authorizedWorkspace(data.token);
    const b64 = data.image.slice("data:image/png;base64,".length);
    const bytes = Uint8Array.from(atob(b64), (c) => c.codePointAt(0) ?? 0);
    try {
      const result = await editImage({
        model: "openai/gpt-image-2.5-sunburst",
        image: new Blob([bytes], { type: "image/png" }),
        prompt: toothRenderPrompt(data.tooth, data.shade),
        size: "1024x1024",
        quality: "high",
        output_format: "webp",
      });
      const out = result.data?.[0]?.b64_json;
      if (out === undefined) { return { image: null, error: "Vista não gerada." }; }
      return { image: `data:image/webp;base64,${out}`, error: null };
    } catch (error) {
      if (error instanceof GatewayError) { return { image: null, error: "Renderização indisponível agora." }; }
      throw error;
    }
  });
