import { createServerFn } from "@tanstack/react-start";
import { editImage, GatewayError } from "@lovable.dev/ai-gateway";
import { gumCorrectedPrompt, gumForm, gumMarkPrompt, gumVeneerForm, gumVeneerPrompt } from "./gum-simulation";

export type GumResult =
  | { marked: string; corrected: string; error: null }
  | { marked: null; corrected: null; error: string };

async function edit(photo: File, prompt: string): Promise<string | null> {
  const result = await editImage({
    model: "openai/gpt-image-2.5-sunburst",
    image: photo,
    prompt,
    size: "1024x1024",
    quality: "medium",
    output_format: "webp",
  });
  const b64 = result.data?.[0]?.b64_json;
  return b64 === undefined ? null : `data:image/webp;base64,${b64}`;
}

export const simulateGum = createServerFn({ method: "POST" })
  .validator(gumForm)
  .handler(async ({ data }): Promise<GumResult> => {
    try {
      const [marked, corrected] = await Promise.all([edit(data.photo, gumMarkPrompt), edit(data.photo, gumCorrectedPrompt)]);
      if (marked === null || corrected === null) {
        return { marked: null, corrected: null, error: "Não foi possível gerar a simulação. Tente outra foto." };
      }
      return { marked, corrected, error: null };
    } catch (error) {
      if (error instanceof GatewayError) {
        return { marked: null, corrected: null, error: "A simulação está indisponível no momento. Tente novamente em instantes." };
      }
      throw error;
    }
  });

export type GumVeneerResult = { image: string; error: null } | { image: null; error: string };

export const simulateGumVeneers = createServerFn({ method: "POST" })
  .validator(gumVeneerForm)
  .handler(async ({ data }): Promise<GumVeneerResult> => {
    try {
      const image = await edit(data.photo, gumVeneerPrompt(data.shade));
      return image === null ? { image: null, error: "Não foi possível gerar as lentes. Tente novamente." } : { image, error: null };
    } catch (error) {
      if (error instanceof GatewayError) {
        return { image: null, error: "A simulação está indisponível no momento. Tente novamente em instantes." };
      }
      throw error;
    }
  });
