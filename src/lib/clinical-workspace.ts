/** Host-supplied presentation context; never an authorization credential. */
export type ClinicalWorkspace = {
  tenantId: string | null;
  encounterId: string | null;
  clinicLabel: string;
  specialtyLabel: string;
  licenseLabel: string;
};

export const unconnectedWorkspace: ClinicalWorkspace = {
  tenantId: null,
  encounterId: null,
  clinicLabel: "Área clínica",
  specialtyLabel: "Odontologia",
  licenseLabel: "Licença · aguardando integração",
};

/**
 * Separates transient plans when the host changes clinic or encounter.
 * @param workspace - Context supplied by the clinical host.
 * @returns Collision-free React scope key, not a storage or access token.
 */
export function clinicalWorkspaceKey(workspace: ClinicalWorkspace): string {
  return JSON.stringify([workspace.tenantId, workspace.encounterId]);
}