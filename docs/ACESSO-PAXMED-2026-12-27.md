# Acesso temporário PaxMed · 27/12/2026

## O que foi construído

A tela `/acesso` deixou de mostrar apenas “Acesso indisponível”. Ela agora chama o serviço PaxMed para autenticar paciente ou equipe, mantendo os dois acessos separados e sem criar cadastro permanente neste projeto.

| Perfil | Entrada no Manager | Depois do acesso |
|---|---|---|
| Paciente | `POST /area-paciente/login` | Nome, CPF mascarado e resumo de protocolos/sessões por `GET /area-paciente/resumo` |
| Clínica | `POST /collaborator/login` | Nome, função, categoria e destino informados pelo Manager; atalhos para as telas clínicas |

O endereço padrão do serviço é `https://paxmed.com.br/api`. Pode ser substituído apenas por configuração de servidor `PAXMED_API_BASE_URL`.

## Sessão e limites

- O token devolvido pelo Manager fica somente em cookie de sessão criptografado, `HttpOnly`, `Secure`, `SameSite=None` e `Partitioned`; não é enviado ao navegador como dado da resposta.
- A chave da sessão é `PAXMED_SESSION_SECRET`, gerada no armazenamento de segredos. Nenhum valor foi escrito no código ou nos documentos.
- A senha não é persistida. O CPF completo não é devolvido à tela; somente a forma mascarada.
- Paciente e clínica têm sessões independentes. Trocar de aba não concede permissão nem transforma um perfil em outro.
- O resumo usa o token da sessão do paciente. Um `401` do Manager encerra esse acesso; erros de credenciais são mostrados de forma genérica.
- Não há criação de perfil, banco próprio de usuários ou autorização local. Identidade, papéis e dados clínicos continuam no PaxMed.
- As telas clínicas locais continuam sendo visualização temporária; esta mudança não as transforma em áreas protegidas por papel.

## Verificação

- `bun run lint`: aprovado, com apenas o aviso já existente no arquivo gerado `drizzle/schema.ts`.
- `src/test/paxmed-access.test.ts`: 3 testes aprovados para perfis, rejeição de entrada inválida e mascaramento do CPF.
- Verificação automática mais recente: `build OK`.
- Navegador: formulário carregado, abas Paciente/Clínica, selos de segurança e largura de 390 px sem transbordamento.
- Navegador com credencial inválida: o Manager respondeu e a tela mostrou a mensagem genérica esperada, sem detalhes da conta.
- O login real do owner não foi executado, para não repetir nem registrar a senha compartilhada no chat.

## Pendências

1. O owner deve testar a entrada real na tela e confirmar se o cadastro do paciente e o perfil da clínica são os esperados.
2. A autorização de cada rota clínica por papel continua dependendo da integração completa do PaxMed; os atalhos não substituem essa proteção.
3. Persistência permanente de configurações e dados clínicos não foi adicionada.
4. Nada foi publicado.
