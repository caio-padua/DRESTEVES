/** Clinical screen addresses reachable from the single sliding bar. */
export type ClinicPath =
  | "/clinica/exames" | "/clinica/fotos" | "/clinica/odontograma" | "/clinica/mapa-do-caso" | "/clinica/proposta-de-lentes"
  | "/clinica/resultado" | "/clinica/prova" | "/clinica/avaliacao" | "/clinica/consulta" | "/clinica/marcacao" | "/clinica/medidas"
  | "/clinica/tomografia" | "/clinica/separacao" | "/clinica/oral-scan" | "/clinica/vistorias" | "/clinica/configuracao";

/** Who is looking at the bar: the dentist (cara) or the dental technician (coroa). A view filter, never a permission. */
export type ClinicProfile = "dentista" | "protetico";

/** The buttons of one profile: numbered steps, then the secondary screens. */
export type ClinicBarList = { steps: ReadonlyArray<ClinicScreen>; more: ReadonlyArray<ClinicScreen> };

/** One button of the sliding bar. */
export type ClinicScreen = { path: ClinicPath; label: string; hint: string };

const screens: Record<ClinicPath, ClinicScreen> = {
  "/clinica/exames": { path: "/clinica/exames", label: "Exame", hint: "Arquivos do paciente" },
  "/clinica/fotos": { path: "/clinica/fotos", label: "Fotos", hint: "Fotos da arcada" },
  "/clinica/odontograma": { path: "/clinica/odontograma", label: "Arcada 3D", hint: "Dente a dente" },
  "/clinica/mapa-do-caso": { path: "/clinica/mapa-do-caso", label: "Mapa do caso", hint: "O que fazer em cada dente" },
  "/clinica/proposta-de-lentes": { path: "/clinica/proposta-de-lentes", label: "Lentes e gengiva", hint: "Altura, alinhamento e recorte" },
  "/clinica/resultado": { path: "/clinica/resultado", label: "Resultado", hint: "Antes e depois" },
  "/clinica/prova": { path: "/clinica/prova", label: "Prova na boca", hint: "Encaixe e correção" },
  "/clinica/avaliacao": { path: "/clinica/avaliacao", label: "Avaliação", hint: "Ficha clínica" },
  "/clinica/consulta": { path: "/clinica/consulta", label: "Consulta", hint: "Atendimento" },
  "/clinica/marcacao": { path: "/clinica/marcacao", label: "Marcar dentes", hint: "Numeração" },
  "/clinica/medidas": { path: "/clinica/medidas", label: "Medidas", hint: "Sondagem" },
  "/clinica/tomografia": { path: "/clinica/tomografia", label: "Tomografia", hint: "Imagem do osso" },
  "/clinica/separacao": { path: "/clinica/separacao", label: "Separação", hint: "Dente e gengiva" },
  "/clinica/oral-scan": { path: "/clinica/oral-scan", label: "Oral Scan", hint: "Leitura do aparelho" },
  "/clinica/vistorias": { path: "/clinica/vistorias", label: "Vistorias", hint: "Histórico por data" },
  "/clinica/configuracao": { path: "/clinica/configuracao", label: "Preços e travas", hint: "Regras da clínica" },
};

const order: Record<ClinicProfile, { steps: ReadonlyArray<ClinicPath>; more: ReadonlyArray<ClinicPath> }> = {
  dentista: {
    steps: ["/clinica/exames", "/clinica/fotos", "/clinica/odontograma", "/clinica/mapa-do-caso", "/clinica/proposta-de-lentes", "/clinica/resultado", "/clinica/prova"],
    more: ["/clinica/avaliacao", "/clinica/consulta", "/clinica/marcacao", "/clinica/medidas", "/clinica/tomografia", "/clinica/separacao", "/clinica/oral-scan", "/clinica/vistorias", "/clinica/configuracao"],
  },
  protetico: {
    steps: ["/clinica/mapa-do-caso", "/clinica/odontograma", "/clinica/proposta-de-lentes", "/clinica/prova", "/clinica/resultado"],
    more: ["/clinica/separacao", "/clinica/vistorias"],
  },
};

/** Profile labels shown on the bar. */
export const clinicProfiles: ReadonlyArray<{ id: ClinicProfile; label: string }> = [
  { id: "dentista", label: "Dentista" },
  { id: "protetico", label: "Protético" },
];

/** Lists the numbered steps and the secondary screens of one profile, in working order.
 * @param profile Who is looking at the bar.
 * @returns Numbered steps followed by the secondary screens.
 */
export function clinicBar(profile: ClinicProfile): ClinicBarList {
  const chosen = order[profile];
  return { steps: chosen.steps.map((path) => screens[path]), more: chosen.more.map((path) => screens[path]) };
}

/** Reads a stored profile name, falling back to the dentist.
 * @param value Raw stored text.
 * @returns A valid profile.
 */
export function profileFrom(value: string | null): ClinicProfile {
  return value === "protetico" ? "protetico" : "dentista";
}
