import { describe, expect, it } from "vitest";
import { clinicalWorkspaceKey, unconnectedWorkspace } from "@/lib/clinical-workspace";

describe("escopo transitório da área clínica", () => {
  it("trocar a clínica cria outro escopo de plano", () => {
    const workspace = { ...unconnectedWorkspace, tenantId: "clinica-a", encounterId: "consulta-1" };
    expect(clinicalWorkspaceKey(workspace)).not.toBe(clinicalWorkspaceKey({ ...workspace, tenantId: "clinica-b" }));
  });
  it("trocar o atendimento reinicia o escopo mesmo na mesma clínica", () => {
    const workspace = { ...unconnectedWorkspace, tenantId: "clinica-a", encounterId: "consulta-1" };
    expect(clinicalWorkspaceKey(workspace)).not.toBe(clinicalWorkspaceKey({ ...workspace, encounterId: "consulta-2" }));
  });
  it("alterar o nome de apresentação não descarta o plano", () => {
    expect(clinicalWorkspaceKey(unconnectedWorkspace)).toBe(clinicalWorkspaceKey({ ...unconnectedWorkspace, clinicLabel: "Outra apresentação" }));
  });
  it("separadores em identificadores não misturam clínicas e atendimentos", () => {
    expect(clinicalWorkspaceKey({ ...unconnectedWorkspace, tenantId: "a:b", encounterId: "c" })).not.toBe(clinicalWorkspaceKey({ ...unconnectedWorkspace, tenantId: "a", encounterId: "b:c" }));
  });
});