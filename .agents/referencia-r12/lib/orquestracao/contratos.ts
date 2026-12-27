// O que a IA de projeto e a IA de auditoria podem devolver. Contrato fechado: campo a mais, dente fora do pedido ou número fora da faixa derruba a resposta inteira.
export interface ReceitaDaLente { fdi: number; espessuraCervicalMm: number; espessuraMeioMm: number; espessuraIncisalMm: number }
export interface SaidaProjeto { propostas: Array<ReceitaDaLente & { justificativa: string }> }
export interface Achado { fdi: number; severidade: "info" | "atencao" | "bloqueio"; descricao: string; evidencia: string }
export interface SaidaAuditoria { parecer: "sem_ressalva" | "com_ressalva" | "recomenda_nao_seguir"; achados: Achado[] }

/** Faixa que o motor aceita. É limite de programa, não recomendação clínica. */
export const FAIXA_MM = { min: 0.2, max: 1.2 } as const;

export const INSTRUCAO_PROJETO = `Você propõe a espessura de lentes de contato dental para um dentista revisar. Use só as medidas recebidas. Para cada dente pedido, devolva cervical, meio e incisal em milímetros, entre ${FAIXA_MM.min} e ${FAIXA_MM.max}, e uma justificativa de até 300 letras. Você não escreve malha 3D, não diagnostica e não libera fabricação. Responda só com o JSON {"propostas":[{"fdi","espessuraCervicalMm","espessuraMeioMm","espessuraIncisalMm","justificativa"}]}.`;
export const INSTRUCAO_AUDITORIA = `Você audita peças que outra IA propôs, sem conhecer a justificativa dela. Compare as medidas da peça pronta com o pedido. Todo achado traz evidência retirada dos dados. Se faltar base, registre um achado "info" que comece com "Abstenção:". Um achado "bloqueio" exige o parecer "recomenda_nao_seguir". Você nunca libera fabricação. Responda só com o JSON {"parecer","achados":[{"fdi","severidade","descricao","evidencia"}]}.`;

type Objeto = Record<string, unknown>;
function objeto(x: unknown, campos: readonly string[], onde: string): Objeto {
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new Error(`${onde}: precisa ser um objeto.`);
  const sobra = Object.keys(x).filter((k) => !campos.includes(k)), falta = campos.filter((k) => !(k in x));
  if (sobra.length) throw new Error(`${onde}: campo fora do contrato: ${sobra.join(", ")}.`);
  if (falta.length) throw new Error(`${onde}: falta ${falta.join(", ")}.`);
  return x as Objeto;
}
function texto(x: unknown, max: number, onde: string): string {
  if (typeof x !== "string" || !x.trim() || x.length > max) throw new Error(`${onde}: texto vazio ou longo demais.`);
  return x;
}
function lista(x: unknown, onde: string): unknown[] { if (!Array.isArray(x)) throw new Error(`${onde}: precisa ser uma lista.`); return x; }
function dente(x: unknown, pedidos: readonly number[], onde: string): number {
  if (typeof x !== "number" || !pedidos.includes(x)) throw new Error(`${onde}: dente ${String(x)} não foi pedido.`);
  return x;
}

export function conferirProjeto(pedidos: readonly number[]) {
  return (x: unknown): SaidaProjeto => {
    const propostas = lista(objeto(x, ["propostas"], "projeto")["propostas"], "propostas").map((y, i) => {
      const onde = `propostas[${i}]`, o = objeto(y, ["fdi", "espessuraCervicalMm", "espessuraMeioMm", "espessuraIncisalMm", "justificativa"], onde);
      const mm = (campo: string): number => { const v = o[campo]; if (typeof v !== "number" || !(v >= FAIXA_MM.min && v <= FAIXA_MM.max)) throw new Error(`${onde}: ${campo} fora de ${FAIXA_MM.min} a ${FAIXA_MM.max} mm.`); return v; };
      return { fdi: dente(o["fdi"], pedidos, onde), espessuraCervicalMm: mm("espessuraCervicalMm"), espessuraMeioMm: mm("espessuraMeioMm"), espessuraIncisalMm: mm("espessuraIncisalMm"), justificativa: texto(o["justificativa"], 300, onde) };
    });
    if (new Set(propostas.map((p) => p.fdi)).size !== pedidos.length || propostas.length !== pedidos.length) throw new Error("Precisa haver exatamente uma proposta por dente pedido.");
    return { propostas };
  };
}

export function conferirAuditoria(pedidos: readonly number[]) {
  return (x: unknown): SaidaAuditoria => {
    const o = objeto(x, ["parecer", "achados"], "auditoria"), parecer = o["parecer"];
    if (parecer !== "sem_ressalva" && parecer !== "com_ressalva" && parecer !== "recomenda_nao_seguir") throw new Error("Parecer desconhecido.");
    const achados = lista(o["achados"], "achados").map((y, i): Achado => {
      const onde = `achados[${i}]`, a = objeto(y, ["fdi", "severidade", "descricao", "evidencia"], onde), s = a["severidade"];
      if (s !== "info" && s !== "atencao" && s !== "bloqueio") throw new Error(`${onde}: severidade desconhecida.`);
      return { fdi: dente(a["fdi"], pedidos, onde), severidade: s, descricao: texto(a["descricao"], 400, onde), evidencia: texto(a["evidencia"], 200, onde) };
    });
    if (achados.some((a) => a.severidade === "bloqueio") && parecer !== "recomenda_nao_seguir") throw new Error("Achado de bloqueio exige o parecer recomenda_nao_seguir.");
    if (parecer === "sem_ressalva" && achados.some((a) => a.severidade !== "info")) throw new Error("Sem ressalva só aceita achados info.");
    return { parecer, achados };
  };
}
