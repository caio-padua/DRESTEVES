/** Where a clinical function runs. */
export type Surface = "phone" | "computer";
/** How a function is offered on a surface. */
export type Access = "open" | "system" | "extra";

/** One function and how each surface offers it. */
export type DeviceFeature = { id: string; label: string; phone: Access; computer: Access; plan: string };

/** Access policy: the function table and whether the phone may buy autonomy. */
export type AccessPolicy = { features: ReadonlyArray<DeviceFeature>; phoneAutonomy: boolean };

/** Screen wording of each access level. */
export const accessLabels: Readonly<Record<Access, string>> = { open: "Liberado", system: "Pelo sistema", extra: "Adicional" };

/** Starting policy: the phone shows what is not charged; files and orders pass through the system. Autonomy on the phone is not offered yet. */
export const defaultAccess: AccessPolicy = {
  phoneAutonomy: false,
  features: [
    { id: "live-readings", label: "Ver as leituras do aparelho", phone: "open", computer: "open", plan: "PAX Odonto" },
    { id: "arch-3d", label: "Girar a arcada em 3D", phone: "open", computer: "open", plan: "PAX Odonto" },
    { id: "landmarks", label: "Acidentes e achados visuais", phone: "open", computer: "open", plan: "PAX Odonto" },
    { id: "stl", label: "Gerar STL e separar dentes", phone: "system", computer: "open", plan: "PAX Odonto" },
    { id: "lens-design", label: "Projetar lente ou coroa", phone: "system", computer: "open", plan: "PAX Odonto" },
    { id: "lab-order", label: "Enviar e receber pedido do protético", phone: "system", computer: "open", plan: "PAX Dentalworks" },
  ],
};

/** How one function is offered on one surface. A function that passes through the system becomes a paid extra on the phone only when autonomy is offered.
 * @param policy Access policy in force.
 * @param id Function id.
 * @param surface Phone or computer.
 * @returns The access level, or null for an unknown function.
 */
export function featureAccess(policy: AccessPolicy, id: string, surface: Surface): Access | null {
  const feature = policy.features.find((f): boolean => f.id === id);
  if (feature === undefined) { return null; }
  if (surface === "computer") { return feature.computer; }
  return feature.phone === "system" && policy.phoneAutonomy ? "extra" : feature.phone;
}
