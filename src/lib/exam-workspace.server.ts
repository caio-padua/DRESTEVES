import { z } from "zod";
import type { ClinicalExam } from "./exam-catalog";
import { examSchema } from "./exam-catalog";

/** Resolves only the workspace whose private capability was supplied, and rejects expired links.
 * @param token Private capability.
 * @returns Authorized workspace ID.
 */
export async function authorizedWorkspace(token: string): Promise<string> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const hash = await hashAccess(token);
  const result = await supabaseAdmin.from("exam_workspaces").select("id, expires_at").eq("access_hash", hash).maybeSingle();
  if (result.error !== null || result.data === null || Date.parse(result.data.expires_at) <= Date.now()) { throw new Error("Link privado inválido ou expirado."); }
  return result.data.id;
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
