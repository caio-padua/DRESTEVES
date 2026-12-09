export type VeneerMaterial = {
  name: string;
  detail: string;
  label: string;
  /** Approximate flexural strength range reported in the literature (MPa). */
  strengthMpa: string;
  /** Relative mechanical resistance, 0–10. */
  resistance: number;
  /** Relative natural optical effect, 0–10. */
  aesthetics: number;
};

export const veneerMaterials: Array<VeneerMaterial> = [
  { name: "Resina composta", detail: "Esculpida diretamente sobre os dentes, combina uma matriz polimérica com partículas de carga. Permite ajustes e reparos, mas exige atenção ao polimento, às manchas e ao desgaste.", label: "Escultura direta · reparabilidade", strengthMpa: "≈ 100–160 MPa", resistance: 4, aesthetics: 7 },
  { name: "Porcelana feldspática", detail: "Cerâmica rica em fase vítrea, trabalhada em camadas para reproduzir textura, luminosidade e translucidez. O suporte dental, a espessura e a mordida fazem parte da indicação.", label: "Estratificação · delicadeza óptica", strengthMpa: "≈ 60–110 MPa", resistance: 3, aesthetics: 10 },
  { name: "Dissilicato de lítio", detail: "Vitrocerâmica com cristais de dissilicato de lítio em uma matriz vítrea. Combina propriedades ópticas e resistência mecânica; pode ser prensada ou usinada. IPS e.max é um exemplo comercial dessa família.", label: "Vitrocerâmica · estrutura cristalina", strengthMpa: "≈ 360–530 MPa", resistance: 8, aesthetics: 9 },
  { name: "Zircônia", detail: "Cerâmica policristalina à base de óxido de zircônio. Tem propriedades e protocolos adesivos diferentes das vitrocerâmicas. Sua utilização em laminados exige indicação específica; não é equivalente à porcelana feldspática.", label: "Cerâmica policristalina · indicação específica", strengthMpa: "≈ 600–1.200 MPa", resistance: 10, aesthetics: 6 },
];

export function rankByResistance(): Array<string> {
  return veneerMaterials.toSorted((a, b) => b.resistance - a.resistance).map((material) => material.name);
}
