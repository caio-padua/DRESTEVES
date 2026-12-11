import { createServerFn } from "@tanstack/react-start";
import { editImage, GatewayError } from "@lovable.dev/ai-gateway";
import { partialVeneerForm, partialVeneerPrompt } from "./partial-veneer";
import type { SimulationResult } from "./smile-simulation.functions";

export const simulatePartialVeneers = createServerFn({ method: "POST" })
  .validator(partialVeneerForm)
  .handler(async ({ data }): Promise<SimulationResult> => {
    try {
      const result = await editImage({
        model: "openai/gpt-image-2.5-sunburst",
        image: data.photo,
        prompt: partialVeneerPrompt(data.shade, data.teeth),
        size: "1536x1024",
        quality: data.mode === "simples" ? "medium" : "high",
        output_format: "webp",
      });
      const b64 = result.data?.[0]?.b64_json;
      if (b64 === undefined) {
        return { image: null, error: "Não foi possível gerar a simulação." };
      }
      return { image: `data:image/webp;base64,${b64}`, error: null };
    } catch (error) {
      if (error instanceof GatewayError) {
        return { image: null, error: "Simulação indisponível no momento. Tente de novo." };
      }
      throw error;
    }
  });
