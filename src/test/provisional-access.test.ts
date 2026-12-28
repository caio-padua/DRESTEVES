import { describe, expect, it } from "vitest";
import { extractAccessToken, resolveWorkspaceAccess } from "@/lib/exam-workspace.server";

describe("acesso provisório ao espaço privado de exames", () => {
  it("aceita token de membro válido e recusa token expirado ou desconhecido", (): void => {
    const now = Date.parse("2026-12-28T18:00:00.000Z");
    const future = "2026-12-28T19:00:00.000Z";
    const past = "2026-12-28T17:00:00.000Z";

    expect(resolveWorkspaceAccess(null, { workspace_id: "ws-real-arch", session_expires_at: future }, now)).toBe("ws-real-arch");
    expect(resolveWorkspaceAccess(null, { workspace_id: "ws-real-arch", session_expires_at: past }, now)).toBeNull();
    expect(resolveWorkspaceAccess(null, null, now)).toBeNull();
    expect(resolveWorkspaceAccess({ id: "ws-link", expires_at: future }, null, now)).toBe("ws-link");
  });

  it("extrai o token de 64 caracteres de um link privado ou de um token puro", (): void => {
    const token = "a1".repeat(32);
    expect(extractAccessToken(token)).toBe(token);
    expect(extractAccessToken(`https://drbrunoesteves.com.br/clinica/exames#acesso=${token}`)).toBe(token);
    expect(extractAccessToken("link-invalido")).toBeNull();
  });
});