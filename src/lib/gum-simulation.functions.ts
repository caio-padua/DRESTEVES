import { z } from "zod";
import { createServerFn } from "@tanstack/react-start";
import { editImage, generateChatCompletion, GatewayError } from "@lovable.dev/ai-gateway";
import { gumCorrectedPrompt, gumEstimatePrompt, gumForm, gumMarkPrompt, parseGumEstimate } from "./gum-simulation";
import type { GumEstimate } from "./gum-simulation";

export type GumResult =
  | { marked: string; corrected: string; estimate: GumEstimate | null; error: null }
  | { marked: null; corrected: null; estimate: null; error: string };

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

async function estimate(photo: File): Promise<GumEstimate | null> {
  const bytes = Buffer.from(await photo.arrayBuffer()).toString("base64");
  const response = await generateChatCompletion({
    model: "google/gemini-3-flash-preview",
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: gumEstimatePrompt },
          { type: "image_url", image_url: { url: `data:${photo.type};base64,${bytes}` } },
        ],
      },
    ],
  });
  const text = z.string().safeParse(response.choices[0]?.message.content);
  return text.success ? parseGumEstimate(text.data) : null;
}

export const simulateGum = createServerFn({ method: "POST" })
  .validator(gumForm)
  .handler(async ({ data }): Promise<GumResult> => {
    try {
      const [marked, corrected, mm] = await Promise.all([
        edit(data.photo, gumMarkPrompt),
        edit(data.photo, gumCorrectedPrompt),
        estimate(data.photo).catch(() => null),
      ]);
      if (marked === null || corrected === null) {
        return { marked: null, corrected: null, estimate: null, error: "Não foi possível gerar a simulação. Tente outra foto." };
      }
      return { marked, corrected, estimate: mm, error: null };
    } catch (error) {
      if (error instanceof GatewayError) {
        return { marked: null, corrected: null, estimate: null, error: "A simulação está indisponível no momento. Tente novamente em instantes." };
      }
      throw error;
    }
  });
