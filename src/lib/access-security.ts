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
    user: "E-mail, CPF ou usuário",
    placeholder: "E-mail, CPF ou usuário",
  },
};

export const securityBadges: ReadonlyArray<SecurityBadge> = [
  {
    id: "password",
    code: "Senha",
    title: "Senha protegida",
    summary: "A validação é feita pelo Manager, sem gravar sua senha aqui.",
    detail: "A senha é enviada somente para a entrada do PaxMed e não fica no código, no navegador ou nos registros desta tela.",
  },
  {
    id: "session",
    code: "Sessão",
    title: "Acesso temporário",
    summary: "A sessão expira e não cria um cadastro permanente neste site.",
    detail: "O acesso autorizado pelo PaxMed fica em uma sessão protegida. Você pode sair a qualquer momento e entrar novamente quando precisar.",
  },
  {
    id: "https",
    code: "HTTPS",
    title: "Conexão protegida",
    summary: "A comunicação com o Manager usa conexão segura.",
    detail: "O endereço do serviço usa HTTPS para proteger a comunicação entre este site e o PaxMed.",
  },
  {
    id: "profile",
    code: "Perfil",
    title: "Permissões preservadas",
    summary: "Cada pessoa vê somente o que o seu perfil autoriza.",
    detail: "Paciente e equipe têm entradas separadas. A troca de aba não altera permissões nem transforma um acesso em outro.",
  },
];
