import { createServerFn } from "@tanstack/react-start";
import { editImage, GatewayError } from "@lovable.dev/ai-gateway";
import { simulationForm, simulationPrompt } from "./smile-simulation";

export type SimulationResult = { image: string; error: null } | { image: null; error: string };

export const simulateSmile = createServerFn({ method: "POST" })
  .validator(simulationForm)
  .handler(async ({ data }): Promise<SimulationResult> => {
    try {
      const result = await editImage({
        model: "openai/gpt-image-2.5-sunburst",
        image: data.photo,
        prompt: simulationPrompt(data.shade),
        size: "1024x1024",
        quality: "medium",
        output_format: "webp",
      });
      const b64 = result.data?.[0]?.b64_json;
      if (b64 === undefined) {
        return { image: null, error: "Não foi possível gerar a simulação. Tente outra foto." };
      }
      return { image: `data:image/webp;base64,${b64}`, error: null };
    } catch (error) {
      if (error instanceof GatewayError) {
        return { image: null, error: "A simulação está indisponível no momento. Tente novamente em instantes." };
      }
      throw error;
    }
  });
