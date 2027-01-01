import { z } from "zod";
import type { ClinicalExam } from "./exam-catalog";
import { examSchema } from "./exam-catalog";

export type WorkspaceLookupRow = { id: string; expires_at: string } | null;
export type MemberLookupRow = { workspace_id: string; session_expires_at: string | null } | null;

/** Pure resolution rule: accepts a non-expired workspace link or a non-expired member session.
 * @param workspace Row matched on exam_workspaces.access_hash.
 * @param member Row matched on exam_workspace_members.session_hash.
 * @param nowMs Current epoch milliseconds.
 * @returns Authorized workspace ID or null.
 */
export function resolveWorkspaceAccess(
  workspace: WorkspaceLookupRow,
  member: MemberLookupRow,
  nowMs: number,
): string | null {
  if (workspace !== null && Date.parse(workspace.expires_at) > nowMs) {
    return workspace.id;
  }
  if (
    member !== null &&
    member.session_expires_at !== null &&
    Date.parse(member.session_expires_at) > nowMs
  ) {
    return member.workspace_id;
  }
  return null;
}

/** Resolves only the workspace whose private capability was supplied, and rejects expired links.
 * @param token Private capability.
 * @returns Authorized workspace ID.
 */
export async function authorizedWorkspace(token: string): Promise<string> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const hash = await hashAccess(token);
  const result = await supabaseAdmin.from("exam_workspaces").select("id, expires_at").eq("access_hash", hash).maybeSingle();
  const member = await supabaseAdmin
    .from("exam_workspace_members")
    .select("workspace_id, session_expires_at")
    .eq("session_hash", hash)
    .maybeSingle();
  const workspaceId = resolveWorkspaceAccess(
    result.error === null ? result.data : null,
    member.error === null ? member.data : null,
    Date.now(),
  );
  if (workspaceId !== null) {
    return workspaceId;
  }
  const ownerKey = await supabaseAdmin
    .from("exam_workspace_keys")
    .select("workspace_id, expires_at")
    .eq("key_hash", hash)
    .maybeSingle();
  if (
    ownerKey.error === null &&
    ownerKey.data !== null &&
    Date.parse(ownerKey.data.expires_at) > Date.now()
  ) {
    return ownerKey.data.workspace_id;
  }
  throw new Error("Link privado inválido ou expirado.");
}

const MEMBER_SESSION_MS = 12 * 60 * 60 * 1000;

/** Issues a fresh tab-scoped capability for an already-verified workspace member row.
 * @param membershipId Verified exam_workspace_members row ID.
 * @param workspaceId Authorized workspace ID.
 * @returns Fresh capability token and workspace label.
 */
export async function issueMemberWorkspaceToken(
  membershipId: string,
  workspaceId: string,
): Promise<{ token: string; patient: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) => v.toString(16).padStart(2, "0")).join("");
  const expires = new Date(Date.now() + MEMBER_SESSION_MS).toISOString();
  const updated = await supabaseAdmin
    .from("exam_workspace_members")
    .update({ session_hash: await hashAccess(token), session_expires_at: expires })
    .eq("id", membershipId);
  if (updated.error !== null) {
    throw new Error("Não foi possível liberar o acesso à arcada.");
  }
  const workspace = await supabaseAdmin.from("exam_workspaces").select("patient_label").eq("id", workspaceId).single();
  if (workspace.error !== null) {
    throw new Error("Não foi possível carregar o espaço da arcada.");
  }
  return { token, patient: workspace.data.patient_label };
}

/** Revokes the active member capability for a signed-out user.
 * @param userId Authenticated user ID.
 */
export async function revokeMemberWorkspaceToken(userId: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("exam_workspace_members")
    .update({ session_hash: null, session_expires_at: null })
    .eq("user_id", userId);
}

/** Links an authenticated user to a workspace after verifying possession of the workspace capability.
 * @param userId Authenticated user ID.
 * @param rawLink Full private link or 64-hex capability token.
 * @returns Fresh member session token and workspace label.
 */
export async function linkMemberWorkspaceByCapability(
  userId: string,
  rawLink: string,
): Promise<{ token: string; patient: string }> {
  const token = extractAccessToken(rawLink);
  if (token === null) {
    throw new Error("Link privado inválido.");
  }
  const workspaceId = await authorizedWorkspace(token);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const upserted = await supabaseAdmin
    .from("exam_workspace_members")
    .upsert({ workspace_id: workspaceId, user_id: userId }, { onConflict: "workspace_id,user_id" })
    .select("id")
    .single();
  if (upserted.error !== null) {
    throw new Error("Não foi possível vincular a arcada.");
  }
  return issueMemberWorkspaceToken(upserted.data.id, workspaceId);
}

/** Extracts a 64-hex capability token from either a full private link or raw token string.
 * @param raw User-pasted link or token.
 * @returns Valid 64-hex token or null.
 */
export function extractAccessToken(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^[a-f0-9]{64}$/u.test(trimmed)) {
    return trimmed;
  }
  const match = /(?:#|&)acesso=([a-f0-9]{64})\b/u.exec(trimmed);
  return match?.[1] ?? null;
}

/** Stores a one-way digest, not the workspace bearer credential.
 * @param token Private capability.
 * @returns SHA-256 digest.
 */
export async function hashAccess(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
}

/** Lists a bounded private workspace; the hash never leaves the server.
 * @param id Authorized workspace ID.
 * @returns Patient label and exam records.
 */
export async function workspaceExams(id: string): Promise<{ patient: string; exams: Array<ClinicalExam> }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [workspace, rows] = await Promise.all([
    supabaseAdmin.from("exam_workspaces").select("patient_label").eq("id", id).single(),
    supabaseAdmin.from("clinical_exams").select("id,category,title,file_name,storage_path,byte_size,status,notes,created_at,photo_view").eq("workspace_id", id).order("created_at", { ascending: false }).limit(200),
  ]);
  if (workspace.error !== null || rows.error !== null) { throw new Error("Não foi possível carregar os exames."); }
  return { patient: workspace.data.patient_label, exams: z.array(examSchema).parse(rows.data) };
}

/** Current prepaid credit balance of one exam workspace.
 * @param id Authorized workspace ID.
 * @returns Sum of grants minus charges.
 */
export async function creditBalance(id: string): Promise<number> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows = await supabaseAdmin.from("exam_credit_ledger").select("credits").eq("workspace_id", id).limit(10_000);
  if (rows.error !== null) { throw new Error("Não foi possível ler o saldo de créditos."); }
  return rows.data.reduce((sum, row) => sum + row.credits, 0);
}

/** Whether this workspace already paid for the given exam label.
 * @param id Authorized workspace ID.
 * @param description Charge label.
 * @returns True when charged.
 */
export async function alreadyCharged(id: string, description: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows = await supabaseAdmin.from("exam_credit_ledger").select("id").eq("workspace_id", id).eq("description", description).limit(1);
  if (rows.error !== null) { throw new Error("Não foi possível ler o saldo de créditos."); }
  return rows.data.length > 0;
}

/** Records one consumption on the workspace ledger.
 * @param id Authorized workspace ID.
 * @param credits Credits consumed (positive).
 * @param description What was processed.
 */
export async function chargeCredits(id: string, credits: number, description: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result = await supabaseAdmin.from("exam_credit_ledger").insert({ workspace_id: id, kind: "charge", credits: -credits, description });
  if (result.error !== null) { throw new Error("Não foi possível registrar o consumo de créditos."); }
}
