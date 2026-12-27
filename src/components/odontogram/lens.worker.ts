import { calculateLens } from "./lens-work";
import type { LensJob } from "./lens-work";

self.addEventListener("message", (event: MessageEvent<LensJob>): void => {
  void calculateLens(event.data).then((reply): null => {
  self.postMessage(reply, { transfer: [reply.mesh.positions.buffer, reply.mesh.index.buffer] });
  return null;
  }).catch((): void => { self.postMessage({ error: "Não foi possível ajustar a lente aos padrões. Revise a peça e os vizinhos." }, { transfer: [] }); });
});
