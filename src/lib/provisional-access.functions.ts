import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ProvisionalExamAccessResult =
  | { status: "ok"; token: string; patient: string }
  | { status: "no-workspace" };

export const openProvisionalExamAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ProvisionalExamAccessResult> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const membership = await context.supabase
      .from("exam_workspace_members")
      .select("id, workspace_id")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (membership.error !== null || membership.data === null) {
      return { status: "no-workspace" };
    }
    const { issueMemberWorkspaceToken } = await import("./exam-workspace.server");
    const issued = await issueMemberWorkspaceToken(membership.data.id, membership.data.workspace_id);
    return { status: "ok", token: issued.token, patient: issued.patient };
  });

export const closeProvisionalExamAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: true }> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { revokeMemberWorkspaceToken } = await import("./exam-workspace.server");
    await revokeMemberWorkspaceToken(context.userId);
    return { ok: true };
  });

export const linkProvisionalWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ link: z.string().trim().min(10).max(500) }))
  .handler(async ({ context, data }): Promise<{ status: "ok"; token: string; patient: string }> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { linkMemberWorkspaceByCapability } = await import("./exam-workspace.server");
    const issued = await linkMemberWorkspaceByCapability(context.userId, data.link);
    return { status: "ok", token: issued.token, patient: issued.patient };
  });