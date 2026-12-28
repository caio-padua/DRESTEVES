import { separateJaw } from "./paint-separation";
import type { SeparationJob, SeparationMessage } from "./paint-separation";

self.addEventListener("message", (event: MessageEvent<SeparationJob>): void => {
  try {
    const data = separateJaw(event.data, (completed): void => {
      const progress: SeparationMessage = { kind: "phase", completed };
      self.postMessage(progress, { transfer: [] });
    });
    const reply: SeparationMessage = { kind: "done", data };
    self.postMessage(reply, { transfer: [] });
  } catch (error) {
    const reply: SeparationMessage = { kind: "error", message: error instanceof Error ? error.message : "Falha ao separar a arcada." };
    self.postMessage(reply, { transfer: [] });
  }
});
