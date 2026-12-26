# PAXMED × Dr. Bruno Esteves
## Especificação para implementação no Replit / Protocolo-Manager

**Data da leitura pública:** 10/12/2026  
**Projeto visual de origem:** https://github.com/caio-padua/DRESTEVES  
**Backend de destino:** https://github.com/caio-padua/Protocolo-Manager  
**Destino operacional:** módulo odontológico do Dr. Bruno Esteves dentro do Manager/PAXMED.

> Texto inicial para colar no Replit:
>
> Implemente no Protocolo-Manager o módulo odontológico Dr. Bruno Esteves descrito neste documento e no guia complementar `docs/paxmed-replit-ia-3d.md`. Reutilize autenticação, clientes, profissionais, clínicas, armazenamento, IA, Asaas, OpenAPI e testes já existentes. Não crie uma base paralela de pacientes, um segundo login, um segundo financeiro nem um backend no Lovable. O Lovable continua responsável pela apresentação pública; o Manager passa a ser a única fonte de verdade para login, dados clínicos, mídia, simulações, pagamentos, planos e prontuários. O odontograma deve usar o pipeline de IA 3D do guia complementar: entrada STL/PLY/OBJ e saída de malhas volumétricas, numeração FDI, validação geométrica e vistas persistidas. Antes de migrar banco, cobrar ou publicar, apresente o plano e aguarde minha autorização. Não marque nada como enviado, pago ou conectado sem confirmação real do servidor.

**Escopo complementar obrigatório:** central de exames, marcação FDI, odontograma, avaliações por data, implantes, sete fotos clínicas, dez vistas do dente e pipeline assíncrono de IA 3D estão especificados em `docs/paxmed-replit-ia-3d.md`. Para esses módulos, as decisões mais recentes do guia complementar prevalecem sobre estados provisórios da interface.

---

## 1. O que foi verificado no GitHub

Leitura somente de código público; nenhum ambiente Replit, banco ou produção foi executado.

| Item observado | Evidência no repositório |
|---|---|
| Monorepo TypeScript com pnpm | `package.json`, `pnpm-workspace.yaml` |
| API HTTP em Express 5 | `artifacts/api-server/package.json` |
| Frontend administrativo React/Vite/Wouter | `artifacts/padcom/package.json` |
| Drizzle e PostgreSQL | `lib/db`, dependências da API |
| Worker separado para tarefas agendadas | `artifacts/api-worker` |
| Portal do paciente com CPF + nascimento e token HMAC de 30 min | `docs/PADCOM-FUNCIONALIDADES.md` (não está neste repositório; procurar no Protocolo-Manager) |
| Upload multipart e proteção contra acesso a outro paciente | `POST /api/client-portal/identify`, `POST /api/client-portal/upload` |
| Google Drive e estrutura privada por cliente | integrações descritas em `docs/PADCOM-FUNCIONALIDADES.md` (não está neste repositório; procurar no Protocolo-Manager) |
| Anthropic e Google Gemini disponíveis na API | dependências de `artifacts/api-server` |
| Asaas com cobrança, webhook, polling e idempotência | `specs/pagamento-concierge-asaas.md` |
| Controle de colaboradores e vínculo com clínica | `specs/seguranca-envio-clinica-autenticada.md` |
| Consulta/prontuário e portal do paciente já possuem módulos gerais | `specs/tela-consulta-prontuario.md`, `specs/portal-paciente.md` |
| OpenAPI e geração de cliente são o padrão de contrato | `lib/api-spec/openapi.yaml` e comandos documentados |

O repositório `caio-padua/paxmed` é uma vitrine/catálogo em TanStack Start. A implementação pedida pertence ao **Protocolo-Manager**, não a uma cópia da vitrine.

Os documentos do Manager contém registros de diferentes datas. O Replit deve verificar o estado atual antes de alterar qualquer módulo; documentação antiga não prova que uma função esteja publicada.

---

## 2. Arquitetura obrigatória

```text
Site Dr. Bruno Esteves / telas clínicas
                  |
                  | HTTPS + token de sessão
                  v
       Protocolo-Manager / api-server
                  |
     +------------+-------------+-------------+
     |            |             |             |
 Autenticação   PostgreSQL   Arquivos       Asaas
 e permissões   Drizzle      privados       PIX
                  |
             Provedor de IA
             no servidor Replit
```

- **Lovable:** layout, navegação e formulários; nenhuma senha, chave privada ou prontuário no navegador.
- **Manager:** autenticação, autorização, regras, banco, mídia, IA, cobrança, entrega e auditoria.
- **Banco atual de clientes:** reutilizar; CPF é um identificador, nunca uma autorização.
- **Clínica e profissional:** derivados da sessão e dos vínculos no servidor; nunca aceitar `clinicId`, `professionalId` ou perfil do navegador como prova de permissão.
- **Rotas abaixo:** contratos sugeridos. Se já existir capacidade equivalente, adaptar o contrato existente em vez de duplicá-lo.
- **OpenAPI:** registrar todos os contratos novos em `lib/api-spec/openapi.yaml` e gerar o cliente tipado.

---

## 3. Telas e fluxos a transportar

### 3.1 Acesso de paciente e clínica

Origem visual: `src/routes/acesso.tsx` e `src/lib/access-security.ts`.

- Alternância **Paciente / Clínica**.
- Paciente: CPF ou e-mail + senha; integrar com o acesso já existente sem criar contas duplicadas.
- Clínica: usuário/CPF/CNPJ + senha, conforme a política atual de colaboradores.
- Mostrar/ocultar senha, recuperação, saída e expiração de sessão.
- Senha com hash pela política atual do Manager; nunca em texto aberto ou logs.
- Tokens curtos, renovação segura e revogação no logout/troca de senha.
- Erros genéricos para não revelar se CPF, e-mail ou usuário existe.
- Os quatro selos visuais — OAuth 2.1, HIBP, TLS 1.3 e LGPD — só podem afirmar uma proteção quando ela estiver realmente ativa; caso contrário, trocar por texto informativo neutro.
- Paciente acessa somente o próprio prontuário, planos e arquivos.
- Clínica acessa somente pacientes da clínica vinculada e somente com permissão no servidor.

### 3.2 Pedido público de avaliação estética

Origem: `src/routes/avaliacao.tsx`, `src/components/EvaluationMedia.tsx`, `src/lib/evaluation.ts` e `docs/paxmed-evaluation.md`.

Três etapas:

1. **Seus dados:** nome, WhatsApp, e-mail, UF, município IBGE, período de contato, objetivo e mensagem opcional.
2. **Fotos e vídeo:** exemplos de enquadramento, prévia, ver, baixar e remover antes do envio.
3. **Revisão:** dados, anexos e consentimento obrigatório.

Valores de objetivo:

- `porcelain-veneers`
- `dental-contact-lenses`
- `smile-aesthetics`
- `guidance`

Campos multipart estáveis:

| Campo | Conteúdo |
|---|---|
| `photo_face_front_1.._3` | Rosto frontal neutro |
| `photo_smile_front_1.._3` | Rosto frontal sorrindo |
| `photo_smile_close_1.._3` | Sorriso aproximado |
| `photo_profile_right_1.._3` | Perfil direito |
| `photo_profile_left_1.._3` | Perfil esquerdo |
| `photo_teeth_upper_1.._3` | Dentes superiores, opcional |
| `photo_teeth_lower_1.._3` | Dentes inferiores, opcional |
| `video_smile` | Um vídeo do sorriso |

Regras:

- Até três fotos por ângulo; não usar campo genérico de anexos.
- Fotos JPEG/PNG/WebP, até 15 MiB cada.
- Vídeo MP4/MOV/WebM, até 100 MiB.
- Enviar `state`, `city_id` e `city_name`; trocar UF limpa a cidade.
- Não enviar campos de arquivo vazios e não converter arquivos para base64.
- Revalidar no servidor extensão, MIME real, assinatura do arquivo, tamanho, campos e consentimento.
- Consentimento para avaliação não autoriza marketing ou divulgação pública.
- Retornar `evaluationId` e status real; só então a tela pode mostrar “enviado”.

### 3.3 Consulta clínica por CPF

Origem: `src/components/ClinicalConsultation.tsx`, `src/components/GumSimulator.tsx` e `src/lib/cpf.ts`.

- Entrada restrita a profissional autenticado.
- CPF com máscara `000.000.000-00` e validação dos dois dígitos verificadores.
- Buscar o paciente na base existente; se não existir, abrir cadastro assistido, sem duplicar por grafia ou pontuação.
- Criar consulta vinculada a `patientId`, `clinicId`, `professionalId` e data/hora do servidor.
- Upload da foto real frontal: JPEG/PNG/WebP, até 8 MiB.
- Guardar original e resultados em armazenamento privado quando houver finalidade clínica e consentimento.
- Exibir original, recorte, correção, lentes e comparativo final com visualização e download autorizados.

### 3.4 Simulação de gengivoplastia e lentes

Origem: `src/lib/gum-simulation.ts` e `src/lib/gum-simulation.functions.ts`.

Sequência:

1. **Original:** foto real sem linha e sem correção.
2. **Recorte sugerido:** mesma foto com linha vermelha fina na gengiva; linha tracejada em área de possível enxerto.
3. **Resultado corrigido:** mesma pessoa e dentes; margem gengival mais alta, com resultado estético amplo.
4. **Lentes:** escolha de BL1, BL2, BL3, BL4, A1 ou B1; edição sobre o resultado corrigido, cobrindo a área cervical prevista.
5. **Antes e depois:** original e gengiva + lentes lado a lado.

Regras clínicas:

- Toda imagem é uma **simulação digital**, não diagnóstico nem garantia.
- A IA não informa milímetros e não escolhe técnica cirúrgica.
- Medidas, indicação de gengivoplastia, gengivectomia, osteotomia ou enxerto pertencem ao exame do doutor.
- Preservar identidade, lábios, pele, barba, luz, enquadramento e posição dos dentes; não colar uma boca genérica.
- Salvar modelo, versão do prompt, horário, autor, custo e origem de cada imagem para auditoria.
- A etapa de lentes deve referenciar o ID da simulação corrigida, sem depender de base64 ou de uma URL pública.

### 3.5 Medidas com sonda periodontal

Origem: `src/components/PeriodontalMeasures.tsx`, `src/lib/periodontal-measures.ts` e `src/test/periodontal-measures.test.ts`.

Dentes da tela: `13, 12, 11, 21, 22, 23`.

Campos por dente, em milímetros:

- `probingMm`: profundidade de sondagem.
- `boneSoundingMm`: margem gengival até crista óssea.
- `crownLengthMm`: comprimento atual da coroa.
- `crownWidthMm`: largura da coroa.
- `targetLengthMm`: comprimento desejado.

Cálculo atual, com margem biológica de 3 mm:

```text
desired       = max(0, targetLengthMm - crownLengthMm)
softLimit     = max(0, boneSoundingMm - 3)
gumCutMm      = round1(min(desired, softLimit))
boneRemovalMm = round1(desired - gumCutMm)
veneerLengthMm = targetLengthMm
veneerWidthMm  = crownWidthMm
widthRatioPercent = round(100 × crownWidthMm / targetLengthMm)
sulcusAlert   = gumCutMm > probingMm
```

Procedimento apresentado:

- `Sem recorte`: corte e remoção óssea iguais a zero.
- `Gengivoplastia`: corte maior que zero e remoção óssea zero.
- `Aumento de coroa com osteotomia`: remoção óssea maior que zero.

Alertas:

- Corte maior que a profundidade de sondagem.
- Proporção largura/comprimento fora de 75–85%.
- Valores fora de 0–20 mm ou incompletos não entram no cálculo.
- Resultado apoia o doutor; radiografia/tomografia e julgamento clínico continuam necessários.
- Persistir cada medida por consulta e dente, com autor e histórico de alterações.

### 3.6 Avaliação clínica e plano de tratamento

Origem: `src/components/ClinicalEvaluation.tsx`, `src/lib/treatment-plan.ts` e `docs/paxmed-treatment-plan.md`.

- Comparar simulações e escolher uma opção antes de preparar o plano.
- Campos: simulação/cor, material, número de dentes, observações clínicas e mensagem ao paciente.
- Materiais confirmados: resina composta, porcelana feldspática, dissilicato de lítio e zircônia.
- Sem preços, parcelas ou condições comerciais no plano clínico.
- Status: `draft` → revisado/aprovado → `sent` somente após entrega confirmada.
- Guardar `sentAt`, canal, destinatário, ID de entrega e falha, quando houver.
- Paciente autenticado vê apenas planos efetivamente entregues a ele.
- Reenvio cria evento de auditoria sem apagar o histórico anterior.

### 3.7 Prontuário odontológico

Nova capacidade solicitada, a implementar no módulo de consulta/prontuário já existente.

- Busca restrita por CPF, com validação e sessão clínica.
- Cabeçalho: nome, CPF mascarado e foto principal autorizada.
- Lista cronológica de consultas: data, profissional, objetivo e quantidade de mídias/simulações.
- Filtros: período e tipo de registro.
- Detalhe: original, recorte, gengiva corrigida, lentes, cor, medidas e plano.
- Downloads por URL assinada e curta; nenhum bucket público.
- Paginação no servidor e ausência de dados sem tela quebrada.
- Paciente não pode pesquisar outro CPF; profissional sem vínculo recebe 403.
- Não criar registros de exemplo com pacientes reais ou inventados na base clínica.

---

## 4. Contratos de API sugeridos

Prefixo sugerido: `/api/dr-esteves`. Reutilizar equivalentes existentes quando possível.

| Método e rota | Acesso | Resultado |
|---|---|---|
| `POST /auth/login` | Público, protegido contra abuso | Sessão e perfil validados |
| `POST /auth/refresh` | Sessão | Novo token curto |
| `POST /auth/logout` | Sessão | Revogação |
| `POST /auth/password-recovery` | Público | Resposta genérica e fluxo seguro |
| `POST /evaluations` | Público, multipart | `evaluationId`, status e protocolo |
| `GET /clinic/evaluations` | Clínica | Pedidos da clínica, paginados |
| `POST /clinic/records/search` | Clínica | Busca por CPF no corpo, sem CPF na URL/logs |
| `POST /clinic/consultations` | Clínica | Consulta vinculada ao paciente |
| `GET /clinic/patients/{patientId}/consultations` | Clínica | Histórico cronológico |
| `GET /clinic/consultations/{consultationId}` | Clínica | Detalhe, mídias, medidas e planos |
| `PUT /clinic/consultations/{consultationId}/periodontal-measures` | Clínica | Medidas validadas e auditadas |
| `POST /clinic/consultations/{consultationId}/simulations` | Clínica + autorização de uso | Simulação de sorriso/gengiva |
| `POST /clinic/simulations/{simulationId}/veneers` | Clínica + autorização de uso | Lentes encadeadas à correção |
| `POST /clinic/consultations/{consultationId}/treatment-plans` | Clínica | Rascunho do plano |
| `POST /clinic/treatment-plans/{planId}/send` | Clínica | Entrega real com ID e horário |
| `GET /patient/record` | Paciente | Somente o próprio histórico |
| `GET /patient/treatment-plans` | Paciente | Somente planos entregues ao titular |
| `GET /media/{mediaId}` | Titular ou clínica autorizada | Redirecionamento/conteúdo por URL assinada |
| `POST /simulation-payments` | Público autenticado ou fluxo seguro | Cobrança idempotente e checkout HTTPS |
| `GET /simulation-payments/{paymentId}` | Titular do fluxo | Status real, sem confirmação do navegador |

Requisitos transversais:

- IDs opacos/UUID; validação Zod de entrada e saída.
- `404` ou resposta genérica onde necessário para impedir enumeração.
- Idempotência em avaliação, cobrança, geração e envio.
- Erros com código estável, sem vazar dados clínicos, provedor, stack trace ou segredo.
- CORS restrito aos domínios confirmados do site; credenciais somente no servidor.

---

## 5. Modelo de dados sugerido

Reutilizar `clients`, `professionals`, clínicas/empresas, pagamentos e vínculos existentes. Novas tabelas somente para o que não existe.

| Entidade | Conteúdo essencial |
|---|---|
| `dental_evaluations` | ID, clínica, cliente/lead, contato, IBGE, objetivo, mensagem, consentimento, status, datas |
| `dental_consultations` | ID, clínica, paciente, profissional, data, objetivo, status |
| `dental_media` | ID, consulta/avaliação, tipo/ângulo, posição, chave privada, MIME, bytes, hash, autor, data |
| `dental_simulations` | ID, consulta, operação, cor, mídia original, mídias geradas, simulação pai, modelo, promptVersion, custo, status |
| `periodontal_measurements` | ID, consulta, dente, cinco medidas, resultados calculados, autor, versão, datas |
| `treatment_plans` | ID, consulta, simulação escolhida, material, quantidade, notas, mensagem, status, entrega |
| `simulation_payments` | ID, fluxo, operação, valor em centavos, moeda, provedor, chargeId, status, expiração, autorização consumida |
| `dental_audit_events` | Ator, clínica, ação, entidade, data, resultado e metadados não sensíveis |

Toda entidade clínica carrega o tenant/clínica no servidor. Índices mínimos: paciente + data, consulta, clínica + status, chargeId e chaves de idempotência.

---

## 6. IA e pagamento no Replit

### IA

- As funções atuais `simulateSmile`, `simulateGum` e `simulateGumVeneers` usam o AI Gateway do Lovable apenas no servidor.
- Ao migrar o motor, o Replit deve usar credenciais próprias em Secrets; **não copiar `LOVABLE_API_KEY` nem chamar o gateway Lovable a partir do navegador**.
- Manter os prompts e validações de `src/lib/smile-simulation.ts` e `src/lib/gum-simulation.ts` como referência.
- Saída atual: WebP, 1024×1024, qualidade média; limites e provedor definitivo devem ser configuráveis.
- Não registrar foto, base64, CPF ou nome do paciente em logs de IA.
- Falha da IA não pode marcar pagamento como consumido; definir política de nova tentativa sem nova cobrança.

### Preços atualmente apresentados no frontend

- Simulação de lentes com uma edição: **453 centavos / R$ 4,53**.
- Gengiva com duas edições: **906 centavos / R$ 9,06**.
- Base histórica: média de `0,0795546667` crédito × 10 × câmbio `5,6887`, arredondada para centavos.
- Valores devem vir de configuração do servidor; nunca confiar em `amountCents` enviado pelo navegador.
- Recebedor **PaxMed Odonto** e conta Asaas precisam ser confirmados pelo proprietário antes de produção.

### PIX

Reutilizar o motor Asaas existente:

1. Criar cobrança idempotente vinculada ao fluxo.
2. Abrir somente `checkoutUrl` HTTPS fornecida pelo backend.
3. Confirmar por webhook validado e/ou consulta ao Asaas.
4. Estados: `pending | paid | expired | failed`.
5. Após `paid`, emitir autorização curta, vinculada e de uso único.
6. Upload/geração paga somente após autorização válida.
7. Callback repetido não gera segundo crédito; autorização consumida não gera segunda imagem.
8. Nenhum botão “já paguei” altera status sem consulta ao provedor.

---

## 7. Segurança, LGPD e operação

- Autorização no servidor em toda rota, mídia e download.
- Testar acesso cruzado entre clínicas e entre pacientes.
- Não permitir prontuário público por CPF.
- Arquivos em storage privado, URLs assinadas curtas e `Content-Disposition` seguro.
- Validar conteúdo real dos arquivos; remover metadados desnecessários quando aplicável.
- Definir retenção, exportação, correção e exclusão conforme finalidade e obrigações clínicas.
- Separar consentimento de avaliação, tratamento, IA e divulgação.
- Auditoria de login, leitura, criação, alteração, download, pagamento e envio.
- Rate limit e limites de requisição para login, recuperação, avaliação, pagamento e IA.
- Segredos somente no Replit Secrets; nenhum segredo no repositório ou frontend.
- Não implantar worker duplicado nem webhook Asaas duplicado.
- Migração de banco aditiva, backup testado e homologação antes de produção.
- Publicação somente com autorização expressa do proprietário.

---

## 8. Testes obrigatórios e critérios de pronto

### Autenticação e privacidade

- Paciente A não lê dados, planos ou mídias do paciente B.
- Clínica A não pesquisa nem lê paciente da clínica B.
- Token inválido, expirado, ausente e vínculo inativo são recusados.
- CPF não aparece em URL, logs ou mensagens de erro.

### Avaliação

- Cada ângulo aceita no máximo três fotos e mantém nomes `_1`, `_2`, `_3`.
- Arquivo acima do limite ou com conteúdo divergente é recusado no servidor.
- Sucesso somente com `evaluationId` persistido e mídias confirmadas.

### Medidas — valores exatos

Para dente 11, sondagem 3 mm, largura 8,5 mm e coroa atual 9 mm:

| Sondagem ao osso | Alvo | Corte esperado | Osso esperado | Procedimento |
|---|---|---|---|---|
| 5 mm | 11 mm | 2 mm | 0 mm | Gengivoplastia |
| 4 mm | 11 mm | 1 mm | 1 mm | Aumento de coroa com osteotomia |

Com alvo 10,5 mm e largura 8,5 mm: lente 10,5 × 8,5 mm e proporção **81%**.

### Simulações e PIX

- Gengiva gera recorte + correção a partir da mesma foto real.
- Lentes usam a correção como origem e preservam a nova margem.
- Falha da IA produz erro honesto e não entrega imagem vazia.
- Preço atual do servidor: 453 centavos para uma edição e 906 para gengiva com duas.
- PIX repetido é idempotente; status pago exige confirmação; autorização é de uso único.

### Plano e prontuário

- Plano começa como rascunho e não contém preço.
- `sent` exige confirmação de entrega real.
- Consulta recém-criada aparece no histórico após recarregar.
- Prontuário mostra foto, simulações, medidas e plano da mesma consulta.
- Downloads negados fora do titular/clínica autorizada.
- Telas verificadas em 390 px e desktop, sem transbordamento.

### Entrega técnica

- OpenAPI e cliente gerado atualizados.
- Typecheck, testes unitários, testes de API e fluxo ponta a ponta.
- Evidências com dados sintéticos, sem pacientes reais.
- Relatório separando: implementado, testado, publicado e pendente.
- Nenhuma publicação ou cobrança real sem autorização final.

---

## 9. Ordem recomendada de implementação

1. **Fundação:** revisar módulos atuais, tenant, autenticação, cliente único e contratos OpenAPI.
2. **Avaliação:** multipart, consentimento, storage privado e pedido persistido.
3. **Consulta e prontuário:** CPF, consulta, histórico e mídias.
4. **Medidas:** cálculo, persistência, alertas e testes exatos.
5. **IA:** simulação de sorriso, gengiva e lentes encadeadas.
6. **Plano:** revisão, entrega real e portal do paciente.
7. **PIX:** Asaas, confirmação e autorização de uso único.
8. **Homologação:** segurança, celular, falhas, retenção e só então publicação autorizada.

## 10. Fontes no projeto DRESTEVES

- Avaliação pública: `src/routes/avaliacao.tsx`, `src/lib/evaluation.ts`, `docs/paxmed-evaluation.md`
- Consulta: `src/components/ClinicalConsultation.tsx`, `src/lib/cpf.ts`
- Gengiva/lentes: `src/components/GumSimulator.tsx`, `src/lib/gum-simulation.ts`, `src/lib/gum-simulation.functions.ts`
- Medidas: `src/components/PeriodontalMeasures.tsx`, `src/lib/periodontal-measures.ts`
- Plano: `src/components/ClinicalEvaluation.tsx`, `src/lib/treatment-plan.ts`, `docs/paxmed-treatment-plan.md`
- IA do sorriso: `src/components/SmileSimulator.tsx`, `src/lib/smile-simulation.ts`, `src/lib/smile-simulation.functions.ts`
- Preço/PIX: `src/lib/smile-pricing.ts`, `docs/paxmed-smile-payment.md`
- Testes: `src/test/periodontal-measures.test.ts`, `src/test/cpf.test.ts`, `src/test/gum-pricing.test.ts`, `src/test/treatment-plan.test.ts`

**Resultado esperado:** o Replit implementa o motor completo no Manager e devolve endpoints, contratos, credenciais configuráveis, testes e limitações; o site Dr. Bruno Esteves passa a consumir essas APIs sem manter dados clínicos próprios.
