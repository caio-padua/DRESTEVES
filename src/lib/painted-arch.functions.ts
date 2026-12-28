import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { CLINICAL_VIEWS } from "./clinical-views";
import { accessSchema } from "./exam-catalog";
import { CREDITS_PER_EXAM } from "./exam-credits";
import { paintSetOf } from "./painted-arch";
import type { PaintStatus, SavedPaintView } from "./painted-arch";
import type { PaintSet } from "./painted-tissue";
import { viewCameraSchema } from "./tissue-projection";

/** The painted set already saved for this exam, with its cameras. Only reads: nothing is painted and nothing is charged. */
export const loadSavedPaint = createServerFn({ method: "POST" })
  .validator(accessSchema)
  .handler(async ({ data }): Promise<PaintStatus> => {
    setResponseHeader("Cache-Control", "no-store");
    const { authorizedWorkspace, creditBalance } = await import("./exam-workspace.server");
    const workspaceId = await authorizedWorkspace(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bucket = supabaseAdmin.storage.from("clinical-exams");
    const balance = await creditBalance(workspaceId);
    const root = `${workspaceId}/paint3d`;
    const folders = await bucket.list(root, { limit: 200 });
    const sets = await Promise.all((folders.data ?? []).map(async (entry): Promise<{ set: PaintSet; views: Array<SavedPaintView> } | null> => {
      const set = paintSetOf(entry.name);
      if (set === null) { return null; }
      const loaded = await Promise.all(CLINICAL_VIEWS.map(async (view): Promise<SavedPaintView | null> => {
        const [image, camera] = await Promise.all([bucket.download(`${root}/${entry.name}/${view.id}.webp`), bucket.download(`${root}/${entry.name}/${view.id}.json`)]);
        if (image.error !== null || camera.error !== null) { return null; }
        const parsed = viewCameraSchema.safeParse(JSON.parse(await camera.data.text()));
        if (!parsed.success) { return null; }
        const bytes = new Uint8Array(await image.data.arrayBuffer());
        let text = "";
        for (const b of bytes) { text += String.fromCodePoint(b); }
        return { id: view.id, image: `data:image/webp;base64,${btoa(text)}`, camera: parsed.data };
      }));
      const views = loaded.filter((v): v is SavedPaintView => v !== null);
      return views.length === 0 ? null : { set, views };
    }));
    // The most complete saved set is the one shown.
    const best = sets.reduce<{ set: PaintSet; views: Array<SavedPaintView> } | null>((top, next) => (next !== null && next.views.length > (top?.views.length ?? 0) ? next : top), null);
    return { paint: best, balance, perExam: CREDITS_PER_EXAM };
  });
