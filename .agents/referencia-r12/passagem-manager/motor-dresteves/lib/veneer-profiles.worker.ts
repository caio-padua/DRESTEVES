import { chooseVeneerSource } from "./veneer-margin-fit";
import type { VeneerSources } from "./veneer-margin-fit";
import { veneerFromTriangles, veneerProfiles } from "./scan-restorations";
import type { SolidMesh } from "./tooth-reconstruction";

self.addEventListener("message", (event: MessageEvent<{ sources: VeneerSources; cementMm: number }>): void => {
  const source = chooseVeneerSource(event.data.sources, event.data.cementMm);
  const batch = new Map<number, SolidMesh | null>();
  const buffers: Array<Transferable> = [];
  for (const profile of veneerProfiles) {
    const mesh = veneerFromTriangles(source, profile.thicknessMm, event.data.cementMm);
    batch.set(profile.thicknessMm, mesh);
    if (mesh !== null) { buffers.push(mesh.positions.buffer, mesh.index.buffer); }
  }
  self.postMessage(batch, { transfer: buffers });
});
