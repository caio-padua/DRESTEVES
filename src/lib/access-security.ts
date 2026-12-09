export type AccessProfile = "paciente" | "clinica";

export type SecurityBadge = {
  id: string;
  code: string;
  title: string;
  summary: string;
  detail: string;
};

export const accessProfiles: Record<AccessProfile, { label: string; title: string; subtitle: string; user: string; placeholder: string }> = {
  paciente: {
    label: "Paciente",
    title: "Portal do paciente",
    subtitle: "Acompanhe sua avaliação, seu planejamento do sorriso e cada etapa do tratamento.",
    user: "CPF ou e-mail",
    placeholder: "Seu CPF ou e-mail",
  },
  clinica: {
    label: "Clínica",
    title: "Acesso da clínica",
    subtitle: "Equipe Dr. Esteves: agenda, prontuários e pedidos de avaliação em um só lugar.",
    user: "Usuário da clínica",
    placeholder: "Usuário ou CNPJ",
  },
};

export const securityBadges: ReadonlyArray<SecurityBadge> = [
  {
    id: "oauth",
    code: "OAuth 2.1",
    title: "Autenticação de alto nível",
    summary: "Entrada protegida por token, sem senha circulando na rede.",
    detail: "O acesso é validado pelo motor PaxMed com tokens efêmeros, assinados e de escopo mínimo. Sua senha nunca é guardada em texto aberto e cada sessão expira de forma automática.",
  },
  {
    id: "hibp",
    code: "HIBP",
    title: "Verificação de vazamentos",
    summary: "Senhas conferidas contra credenciais expostas no mundo.",
    detail: "Toda nova senha é comparada a bases públicas de vazamentos por hash parcial. Se ela já apareceu em algum incidente, o cadastro é bloqueado antes de colocar seus dados em risco.",
  },
  {
    id: "tls",
    code: "TLS 1.3",
    title: "Canal cifrado moderno",
    summary: "Toda a comunicação viaja criptografada de ponta a ponta.",
    detail: "Entre o seu navegador e o consultório, o tráfego usa TLS 1.3, com sigilo de sessão obrigatório. Ninguém no caminho consegue ler ou alterar suas fotos, dados ou mensagens.",
  },
  {
    id: "lgpd",
    code: "LGPD",
    title: "Privacidade e LGPD",
    summary: "Seus dados clínicos só são vistos por quem cuida de você.",
    detail: "Fotos, exames e prontuário seguem a Lei Geral de Proteção de Dados. Cada registro é isolado no banco do PaxMed, e você pode pedir acesso, correção ou exclusão das suas informações.",
  },
];
