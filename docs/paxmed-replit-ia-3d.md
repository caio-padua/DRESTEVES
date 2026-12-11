# PAXMED × Dr. Bruno Esteves
## Guia Replit — telas clínicas e pipeline de IA 3D

**Destino:** Protocolo-Manager / PaxMed

**Origem visual:** DRESTEVES

**Escopo:** importar as telas, ligar o backend e substituir a reconstrução provisória por modelos 3D verdadeiros.

**Documento complementar:** `docs/paxmed-replit-handoff.md`.

> Texto para colar no Replit:
>
> Implemente no Protocolo-Manager as telas e o pipeline descritos em `docs/paxmed-replit-ia-3d.md`, junto com `docs/paxmed-replit-handoff.md`. Importe o padrão visual e as interações do DRESTEVES, mas não copie estados temporários, limitações ou falhas conhecidas. Reutilize login, pacientes, clínicas, profissionais, armazenamento, worker, OpenAPI, auditoria e Asaas já existentes. A reconstrução principal deve usar IA 3D que recebe STL/PLY/OBJ e devolve malhas, volumes, limites e numeração FDI; IA de texto ou de imagem não pode ser apresentada como reconstrução 3D. Processe tarefas longas no worker, salve os resultados no backend e permita retomar apenas etapas pendentes. Não cobre, publique nem migre produção sem minha autorização. Entregue testes determinísticos, evidências visuais e uma lista explícita do que foi implementado, testado e deixado pendente.

---

## 1. Resultado esperado

O fluxo completo deve funcionar assim:

```text
Paciente + consulta + data
          |
          v
STL superior/inferior originais e imutáveis
          |
          v
IA 3D 1 · segmentação, gengiva e numeração FDI
          |
          v
Revisão opcional das marcações pelo profissional
          |
          v
IA 3D 2 · coroas fechadas, gengiva volumétrica,
          raízes, canais e implantes encaixados
          |
          v
Validação geométrica determinística
          |
          v
IA 3 · auditoria das vistas e do relatório estruturado
          |
          v
GLB para interação + arquivos por dente + manifesto
          |
          v
7 fotos da arcada + 10 vistas do dente isolado
          |
          v
Prontuário da consulta, com histórico e downloads privados
```

O resultado não pode ser apenas:

- Uma imagem colada sobre o 3D.
- Um dente novo desenhado somente com formas geométricas simples.
- Um relatório de texto dizendo que o encaixe está correto.
- Um arquivo que existe somente no navegador.
- Um conjunto de imagens sem câmera e pose registradas.

---

## 2. Decisões que substituem a implementação provisória

Estas decisões têm prioridade sobre divergências na tela atual:

| Tema | Destino no Replit |
|---|---|
| Cores dos dentes | Somente BL1, BL2, A1 e A2 |
| Cores da gengiva | Somente **Rosa intenso** e **Rosa claro** |
| Seletor de cor | Um só para a tela; sem seletores concorrentes em cima e embaixo |
| Dente lateral | Coroa e raiz sempre em branco perolizado; não acompanha a cor da arcada |
| Fotos da arcada | 7 vistas clínicas fixas, pintadas pela IA e salvas no backend |
| Dente isolado | 10 vistas: 8 ao redor a cada 45°, topo da coroa e ponta da raiz |
| Giro do dente | Mouse ou toque; horizontal percorre as 8 vistas; vertical abre topo/ponta da raiz |
| Canal | Botão próprio; dente translúcido e canal/polpa vermelhos, lisos e arredondados |
| Implante | Um único grupo de controles; interruptor + tipo + material + coroa |
| Colocar/tirar implante | Dois cliques no dente com o interruptor ligado; dois cliques novamente para tirar |
| Botões em massa | Não recriar “Tudo implante” nem “Recolocar todos” |
| Avaliações | Achados, anotações, implantes, extrações e resultados ligados à consulta/data |
| Persistência | PostgreSQL e storage privado; nada essencial somente em memória ou IndexedDB |
| Preços | Configuração do PaxMed; nunca valor confiável enviado pelo navegador |

Não transportar estes estados provisórios:

- Quatro opções antigas de gengiva.
- Oito vistas antigas do dente.
- Botões de implante repetidos no painel da arcada e no painel do dente.
- Dois seletores de cor com efeitos diferentes.
- Avaliações por data que desaparecem ao recarregar.
- Geração que recomeça da primeira foto e apaga fotos já prontas.
- Mensagem técnica em inglês quando uma vista falha.

---

## 3. Telas a importar

### 3.1 Central de fotos e exames

Origem:

- `src/routes/clinica.exames.tsx`
- `src/components/ExamCenter.tsx`
- `src/lib/exam-catalog.ts`
- `docs/exam-center.md`

Entregar:

- Fotos separadas dos demais exames.
- Categorias recolhíveis para radiografias, tomografia, escaneamento e outros exames.
- Upload, prévia, download e exclusão conforme permissão.
- Sugestão de categoria por conteúdo, nome e formato.
- Confirmação do profissional quando a modalidade for ambígua.
- Par superior/inferior e arquivos de mordida associados ao mesmo exame.
- Pedido e recebimento vinculados ao paciente e à consulta.
- Storage privado e URLs assinadas curtas.

No destino:

- Trocar a capability temporária do DRESTEVES pela sessão PaxMed.
- Autorização por paciente, clínica e profissional no servidor.
- Não manter tokens clínicos permanentes no fragmento da URL.
- Não copiar dados da fase temporária sem autorização e procedimento de migração.

### 3.2 Marcação dos dentes

Origem:

- `src/routes/clinica.marcacao.tsx`
- `src/components/odontogram/ToothMarking.tsx`
- `src/lib/scan-marking.ts`

Entregar:

- Pintura por triângulos de gengiva e dentes FDI.
- Seleção, revisão e limpeza de regiões.
- Exportação das marcações em JSON com referência ao hash do STL.
- Nenhuma alteração do arquivo original.

No destino:

- Salvar marcações no backend por exame e versão.
- Enviar as marcações como correção/restrição para a IA 3D.
- Guardar autor, data e diferença em relação à segmentação automática.
- Recusar marcações cujo hash não corresponda ao STL atual.

### 3.3 Odontograma 3D

Origem principal:

- `src/routes/clinica.odontograma.tsx`
- `src/components/odontogram/Odontogram.tsx`
- `src/components/odontogram/ArchScene.tsx`
- `src/components/odontogram/ScannedArch.tsx`
- `src/components/odontogram/RealToothViewer.tsx`
- `src/components/odontogram/AtlasRoot.tsx`
- `src/components/odontogram/ArchPaint.tsx`
- `src/lib/odontogram.ts`
- `src/lib/implants.ts`
- `src/lib/clinical-views.ts`

Manter o padrão Paxter:

- Botões `.pax-key` e estados `.pax-well`.
- Conteúdo em tópicos curtos e alinhados.
- Mesma altura, tipografia, relevo e cantos dos demais controles.
- Nenhum estilo isolado criado apenas para a pintura por IA.

Organização de destino:

```text
+--------------------------------------------------------------+
| Odontograma 3D             Marcar dentes     Fotos e exames  |
+--------------------------------------------------------------+
| Filtros por prioridade                                       |
+----------------------+-------------------+-------------------+
| 1 · Arcadas          | 2 · Dente         | 3 · Ficha         |
| básica/real/premium  | coroa + raiz      | consulta/data     |
| ambas/sup/inf        | 10 vistas         | face e achados    |
| abrir/fechar         | Canal             | anotações         |
| Estruturas           | Manter fora       | marcações         |
| Implante (um grupo)  |                   |                   |
| seletor único de cor |                   |                   |
+----------------------+-------------------+-------------------+
| Orçamento por prioridade                                     |
+--------------------------------------------------------------+
```

Regras de interação:

- Um clique seleciona o dente quando o modo implante está desligado.
- Passar o mouse pode pré-visualizar o dente sem alterar o plano.
- **Manter fora / Recolocar dente** preserva o espaço ao abrir e fechar a boca.
- Com implante ligado, dois cliques no mesmo dente alternam implante presente/ausente.
- Desligar o modo implante restaura a seleção por um clique; não apaga implantes já planejados.
- Tipo, material e coroa editam o implante selecionado quando ele já existe.
- Opções incompatíveis com a posição FDI ficam indisponíveis.
- O implante atrás de dente ou gengiva sólida não aparece através deles.
- Transparência somente quando o profissional aciona a visualização interna.
- Arcada básica e real usam o mesmo estado de extrações e implantes da consulta.

Catálogo inicial:

- Tipos: cônico, cilíndrico, estreito, largo, curto, zigomático, pterigoide, basal e subperiosteal.
- Materiais: titânio grau 4, titânio grau 5, titânio-zircônio e zircônia.
- Reutilizar `fitsTooth`, `fitsMaterial` e `recommendedImplant` como regras iniciais testadas.
- Medidas e formatos comerciais definitivos devem vir de catálogo do fabricante, não da imagem gerada.

### 3.4 Ficha por consulta e data

Cada avaliação pertence a uma consulta real:

- Data e horário do servidor.
- Paciente, clínica e profissional derivados da sessão.
- Achados por dente e face.
- Anotação opcional.
- Dentes mantidos fora.
- Implantes, tipo, material e presença de coroa.
- Cores escolhidas.
- Versões dos modelos 3D e das fotos.
- Histórico de alterações e autor.

Ao trocar a data:

- Carregar o estado salvo daquela consulta.
- Não copiar automaticamente achados de outro dia.
- Permitir nova consulta com base anterior somente por ação explícita e auditada.
- Recarregar a página não pode apagar nenhuma marcação salva.

### 3.5 Sete fotos clínicas da arcada

Ordem e poses:

| ID | Rótulo | Arcada | Pose |
|---|---|---|---|
| `frente` | Frente | Ambas | Yaw 0°, pitch 0°, oclusão |
| `dir45` | Direita 45° | Ambas | Yaw −45°, pitch 0° |
| `dir90` | Direita 90° | Ambas | Yaw −90°, pitch 0° |
| `esq45` | Esquerda 45° | Ambas | Yaw +45°, pitch 0° |
| `esq90` | Esquerda 90° | Ambas | Yaw +90°, pitch 0° |
| `sup` | Superior oclusal | Superior | Vista oclusal maxilar |
| `inf` | Inferior oclusal | Inferior | Vista oclusal mandibular |

Regras:

- A API recebe o ID da vista, não um texto livre de prompt.
- O servidor possui o mapa `viewId → câmera/prompt`; sem limite frágil de 40 caracteres.
- Captura em alta resolução e com câmera registrada.
- Dentes ausentes aparecem com espaço fechado e gengiva contínua, sem buracos do escaneamento.
- Cada combinação de exame, modelo, cores e dentes ausentes forma uma versão própria.
- Fotos prontas continuam visíveis se outra vista falhar.
- Retomar gera somente vistas ausentes ou com falha.
- “Pintar de novo” exige escolha entre gerar só a vista atual ou criar uma nova versão do conjunto.
- Não cobrar novamente por repetição automática de falha do provedor.
- Uma combinação ainda não pintada mostra aviso curto em português e ação clara.
- Todas as sete vistas ficam acessíveis por botões no mesmo padrão Paxter.

### 3.6 Dez vistas do dente isolado

Identificadores:

```text
yaw000 · yaw045 · yaw090 · yaw135
yaw180 · yaw225 · yaw270 · yaw315
crown_top · root_apex
```

Composição:

- Coroa externa preservada do escaneamento do paciente.
- Bordas defeituosas reparadas e volume interno fechado.
- Raiz correspondente ao número FDI, encaixada no colo.
- Coroa e raiz perolizadas, lisas e arredondadas.
- Ranhuras radiculares discretas; nunca raiz marrom.
- Canal e polpa vermelhos, com centro e ramificações suaves.
- Fundo e iluminação consistentes entre as vistas.

Navegação:

- Arrastar na horizontal escolhe a vista de 45° mais próxima.
- Gesto vertical para cima abre `crown_top`.
- Gesto vertical para baixo abre `root_apex`.
- Botões de vista oferecem alternativa acessível ao gesto.
- Não prometer giro contínuo grau a grau quando a apresentação usa vistas discretas.
- O modelo GLB verdadeiro continua disponível para inspeção 3D contínua.

---

## 4. Pipeline obrigatório de IA 3D

### 4.1 Escolha do provedor

A primeira prova técnica deve avaliar uma API odontológica especializada. A página pública da **Dentbird AI API** descreve entrada de malha da arcada e saída de numeração FDI e segmentação de limites, além de módulos de análise e registro: [Dentbird AI API](https://dentbird.com/business/ai-api).

Isso é uma indicação para prova técnica, não uma contratação confirmada. O Replit deve verificar:

- Disponibilidade comercial e país de processamento.
- Entrada STL/PLY/OBJ real.
- Saída por vértice/triângulo ou malhas separadas.
- Numeração FDI e dentes ausentes.
- Arcadas completas e parciais.
- Dentes quebrados, restos radiculares e gengiva incompleta.
- Tempo, custo, retenção e exclusão dos dados.
- Licença para armazenar e apresentar os derivados.
- Ambiente de homologação com dados sintéticos ou autorizados.

Alternativas de engenharia, caso a API não esteja disponível:

- **ToothInstanceNet / 3DTeethLand:** segmentação e landmarks em scans STL/PLY/OBJ; requer inferência e checkpoints próprios: [repositório](https://github.com/nnistelrooij/3dteethland).
- **iMeshSegNet:** rotulagem de malhas intraorais; revisar licença e validação antes de uso: [repositório](https://github.com/Tai-Hsien/MeshSegNet).
- Trabalhos recentes mostram segmentação de arcadas completas e parciais, mas métricas de artigo não garantem o caso do paciente: [estudo de 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12392768/).

O servidor Express/worker do Replit deve orquestrar o trabalho. Se o modelo exigir GPU, usar provedor externo ou worker GPU separado; não bloquear a API HTTP.

### 4.2 Entrada normalizada

Cada job recebe:

```json
{
  "consultationId": "uuid",
  "examId": "uuid",
  "upperMediaId": "uuid ou null",
  "lowerMediaId": "uuid ou null",
  "biteMediaIds": ["uuid"],
  "markingVersionId": "uuid ou null",
  "requestedOperations": ["segment", "reconstruct", "render"],
  "idempotencyKey": "hash servidor"
}
```

Validações:

- Autorização da clínica antes de baixar qualquer arquivo.
- Hash SHA-256 de cada original.
- Assinatura real do arquivo, tamanho e parser seguro.
- Unidades documentadas; não adivinhar silenciosamente milímetros.
- Sistema de coordenadas e transformação superior/inferior registrados.
- Vértices finitos, triângulos válidos e limites de complexidade.
- Original imutável; toda limpeza ocorre em cópia derivada.

### 4.3 IA 3D 1 — proposta geométrica

Saída mínima:

- Rótulo por vértice/triângulo: gengiva ou dente FDI.
- Confiança por região e por dente.
- Lista de dentes presentes, ausentes e incertos.
- Malha ou índices de cada dente.
- Contorno cervical e pontos de referência quando disponíveis.
- Versão do modelo e parâmetros.

Correção:

- Baixa confiança abre revisão, não uma numeração inventada.
- Marcações do profissional têm prioridade sobre a proposta automática.
- Uma nova correção cria nova versão, sem apagar a anterior.

### 4.4 IA 3D 2 — reconstrução volumétrica

#### Coroas

- Extrair a coroa usando os limites segmentados.
- Preservar a superfície externa válida do paciente.
- Identificar explicitamente a região reparada.
- Fechar a casca aberta com volume interno.
- Remover buracos, ruído, bordas serrilhadas e fragmentos soltos.
- Produzir uma malha fechada, com normais coerentes.
- Não substituir a coroa inteira por uma forma genérica quando a superfície real estiver íntegra.

#### Gengiva

- Separar gengiva de dente por contorno cervical scalloped.
- Criar corpo volumétrico fechado, não apenas uma faixa de cor.
- Preencher falhas da superfície na cópia de apresentação.
- Manter papilas e continuidade ao redor dos espaços sem dente.
- Opacidade normal; transparência somente no modo interno.

#### Raízes

- Usar no máximo duas variantes anatômicas por FDI, fina e mais larga, quando necessário.
- Selecionar quantidade e morfologia pelo FDI e pelo atlas aprovado.
- Alinhar o eixo vertical da raiz ao eixo da coroa.
- Medir o colo da coroa e o colo da raiz no mesmo sistema de coordenadas.
- Ajustar escala e proporção sem deformar a coroa original.
- Esticar a borda cervical aberta da coroa em transição cônica suave até a raiz.
- Unir ou costurar as malhas; não apenas encostar dois objetos.
- Suavizar a junção e remover degraus, frestas e interseções espúrias.
- Guardar transformação, variante e métricas do encaixe.

#### Polpa e canais

- Centro e ramificações coerentes com o FDI.
- Geometria lisa, sem cilindros quadriculados ou espinhos.
- Camadas independentes no grafo de cena.
- Visualização vermelha apenas quando **Canal** estiver ativo.

#### Implantes

- Posição derivada do dente/plano selecionado, não de uma imagem 2D.
- Tipo, material, coroa e transformação persistidos.
- Corpo, rosca/ganchos e conexão como geometria 3D.
- Oclusão correta pela gengiva e demais sólidos.
- Não inferir osso, nervo ou posição cirúrgica real a partir do STL.

### 4.5 Validação determinística — portão obrigatório

Nenhuma IA pode aprovar a própria saída sem estes testes:

#### Arquivo e topologia

- Parser abre todos os arquivos entregues.
- Vértices e normais finitos.
- Sem triângulos degenerados fora da tolerância configurada.
- Arestas manifold e malha watertight nos objetos que devem ser sólidos.
- Componentes conectados esperados.
- Normais orientadas para fora.
- Unidades e escala preservadas.

#### Fidelidade

- Hash do original inalterado.
- Correspondência entre dentes FDI de entrada e saída.
- Nenhum dente ausente recriado sem operação explícita.
- Nenhum dente vizinho removido ou duplicado.
- Superfície original fora da máscara de reparo preservada dentro da tolerância numérica.
- Distância da superfície e regiões alteradas incluídas no relatório.

#### Encaixe

- Sem fresta aberta entre coroa e raiz.
- Sem raiz desconectada.
- Sem componente interno atravessando indevidamente a superfície externa.
- Junção suave dentro de tolerância configurada e versionada.
- Contagem de raízes/canais compatível com a variante FDI escolhida.

#### Cena

- Superior e inferior permanecem registrados na mesma mordida de origem.
- Câmera e pose de cada vista são reproduzíveis.
- Objetos têm nomes estáveis: `tooth_16`, `gingiva_upper`, `implant_16`, `pulp_16`.
- Oclusão de implante conferida em vistas frontal, lateral e posterior.

Falha geométrica:

- Marcar o job como `needs_correction` ou `failed`.
- Não substituir o último modelo válido.
- Não chamar isso de “aprovado pela IA”.
- Guardar erros estruturados e métricas, sem dados clínicos desnecessários.

### 4.6 IA 3 — auditoria independente

Usar um modelo diferente para conferir:

- Relatório estruturado das etapas 1 e 2.
- Métricas geométricas.
- Folha de contato com as vistas geradas.
- Numeração visível e dentes ausentes.
- Diferenças de silhueta, pose, cor e enquadramento entre vistas.
- Instruções de correção estruturadas para uma nova execução.

Limites da auditoria:

- Modelo de texto/multimodal não declara malha watertight sem o teste geométrico.
- Modelo de imagem não devolve nem corrige o arquivo 3D.
- Auditoria divergente exige revisão/correção, nunca “martelo” fictício.
- Registrar modelo, versão, horário, entradas por hash e decisão.

---

## 5. Formatos e armazenamento

Entregar por versão:

```text
original/
  upper.stl
  lower.stl
  bite-*.stl
models/{modelVersionId}/
  arch.glb
  upper.glb
  lower.glb
  teeth/11.glb ... teeth/48.glb
  gingiva-upper.glb
  gingiva-lower.glb
  manifest.json
  validation.json
renders/{renderSetId}/
  frente.webp
  dir45.webp
  dir90.webp
  esq45.webp
  esq90.webp
  sup.webp
  inf.webp
  teeth/16/yaw000.webp ... root_apex.webp
```

`manifest.json` deve conter:

- IDs da consulta, exame e versão.
- Hashes dos originais e derivados.
- Unidades, coordenadas e matrizes.
- Mapa FDI e dentes ausentes.
- Modelos e versões de cada etapa.
- Status de cada validação.
- Câmera de cada foto/vista.
- Autor, datas e origem das correções.

Regras:

- GLB para visualização e interação.
- STL/PLY/OBJ derivado somente quando houver finalidade e exportação autorizada.
- Exportação para laboratório preserva original e derivado separados.
- Não marcar arquivo como pronto para fabricação sem revisão do profissional/laboratório.
- Storage privado, URL assinada curta e auditoria de download.
- Nada essencial somente em IndexedDB ou na memória da aba.

---

## 6. Jobs assíncronos e contratos

Usar `api-worker` ou capacidade equivalente já existente.

### Endpoints sugeridos

Prefixo: `/api/dr-esteves/clinic`.

| Método e rota | Função |
|---|---|
| `POST /consultations/{id}/odontogram/state` | Salvar estado da avaliação/data |
| `GET /consultations/{id}/odontogram/state` | Recuperar achados, extrações, implantes e versões |
| `POST /exams/{examId}/3d-jobs` | Criar job idempotente; retorna `202` |
| `GET /3d-jobs/{jobId}` | Status, progresso, etapa e erro estável |
| `POST /3d-jobs/{jobId}/retry` | Retomar somente etapas permitidas |
| `POST /3d-jobs/{jobId}/corrections` | Enviar revisão e criar nova versão |
| `GET /3d-models/{modelId}` | Manifesto e arquivos autorizados |
| `POST /3d-models/{modelId}/render-sets` | Criar 7 fotos ou 10 vistas |
| `GET /render-sets/{setId}` | Progresso e vistas prontas |
| `POST /render-sets/{setId}/resume` | Gerar apenas vistas pendentes |
| `GET /media/{mediaId}` | Conteúdo/URL assinada após autorização |

### Estados

```text
queued
→ normalizing
→ segmenting
→ needs_review | reconstructing
→ validating
→ needs_correction | rendering
→ ready | partial | failed
```

Regras:

- `ready` somente quando todos os itens obrigatórios passaram.
- `partial` mantém resultados válidos e identifica exatamente o que falta.
- Uma foto nova falhando não apaga conjunto anterior nem as demais fotos.
- Retry usa a mesma autorização de consumo quando for falha do provedor.
- Idempotência por consulta + operação + hashes + parâmetros + versão.
- Progresso pode usar SSE/WebSocket existente; polling curto é alternativa.
- OpenAPI atualizado e cliente tipado gerado.

### Entidades adicionais

| Entidade | Conteúdo essencial |
|---|---|
| `dental_odontogram_states` | Consulta/data, achados, notas, extrações, cores, versão |
| `dental_implant_plans` | Consulta, FDI, tipo, material, coroa, transformação, autor |
| `dental_3d_jobs` | Exame, operação, etapa, status, idempotência, custo, erros |
| `dental_3d_models` | Versão, pais, manifesto, GLB, validação, datas |
| `dental_3d_teeth` | Modelo, FDI, arquivos, raiz/variante, métricas |
| `dental_3d_validations` | Regra, resultado, tolerância, métricas, evidência |
| `dental_render_sets` | Tipo arcada/dente, cores, pose, status, autorização |
| `dental_render_views` | Vista, câmera, mídia, hash, status, tentativas |
| `dental_ai_events` | Etapa, provedor/modelo, versão, custo, hashes, decisão |

Toda entidade herda tenant/clínica e autorização no servidor.

---

## 7. Cobrança e consumo

- Reutilizar Asaas e a política de autorização do documento principal.
- Pagador: **Paciente** ou **Clínica**.
- Clínica: PIX ou crédito da mensalidade, quando esse motor existir.
- Recebedor configurado: **PaxMed Odonto**, após confirmação da conta pelo proprietário.
- Preço e estimativa de custo vêm da configuração do servidor.
- Valores arredondados para cima conforme a regra de preços do produto.
- Não usar “IA” no controle de qualidade quando a tela adotar “Recursos simples/adicionais”.
- Nenhuma cobrança simulada ou botão que confirme pagamento localmente.
- Falha e retry técnico não consomem uma segunda autorização.
- Mudança consciente de cor/modelo pode ser uma nova operação; mostrar isso antes de gerar.

---

## 8. Testes determinísticos obrigatórios

### Fixtures geométricos

Criar casos sintéticos versionados:

1. Arcada superior completa.
2. Arcada inferior completa.
3. Dente 16 ausente.
4. Dente 11 quebrado.
5. Falha de gengiva entre 21 e 22.
6. Arcada parcial.
7. Terceiros molares presentes e ausentes.
8. Par superior/inferior com mordida.

### Segmentação

- Cada dente esperado recebe o FDI exato do fixture.
- Dente ausente não reaparece.
- Arcada parcial não recebe numeração deslocada.
- Baixa confiança exige revisão.
- Marcação manual corrigida prevalece na nova versão.

### Sólidos e encaixes

- Toda coroa/raiz marcada como sólida passa no teste watertight/manifold.
- Nenhum vértice `NaN` ou infinito.
- Coroa fora da máscara de reparo permanece inalterada na tolerância definida.
- Raiz e coroa formam o componente conectado esperado.
- Não há fresta na junção.
- Molares de teste usam as variantes de raízes definidas no fixture.
- O teste falha com uma raiz desconectada propositalmente.
- O teste falha com um dente duplicado propositalmente.

### Implantes e estados

- Interruptor desligado: um clique seleciona.
- Interruptor ligado: primeiro clique arma; segundo clique no mesmo dente coloca/tira.
- Cliques em dentes diferentes não alternam implante.
- Desligar o interruptor preserva o plano.
- Material incompatível fica indisponível.
- Implante atrás da gengiva não aparece em render normal.
- Estado permanece após abrir/fechar boca, recarregar e trocar de data.

### Fotos e vistas

- Um job de arcada produz os 7 IDs exatos.
- Um job de dente produz os 10 IDs exatos.
- Falha na segunda vista preserva a primeira e o conjunto anterior.
- Resume não regenera vistas válidas.
- Erro visível em português, sem texto de validação do servidor.
- Nova combinação de cor cria nova versão e não mistura arquivos.
- Câmera salva reproduz a mesma pose.

### API, privacidade e cobrança

- Clínica A não acessa job, modelo ou foto da clínica B.
- Paciente não cria job clínico nem lê outro paciente.
- Token expirado e vínculo inativo são recusados.
- Retry idempotente não duplica cobrança nem consumo.
- `ready` exige validações aprovadas.
- Nenhum STL, CPF ou imagem aparece em logs.

### Interface

- Desktop e 390 px sem transbordamento.
- Um seletor de cor e um grupo de implante.
- Todos os botões seguem o padrão Paxter.
- Mouse, toque e teclado têm alternativas operáveis.
- Capturas de tela das 7 fotos e das 10 vistas, com dados sintéticos/autorizados.

---

## 9. Sequência de execução sem retrabalho

1. **Mapa e contratos:** revisar módulos existentes, registrar OpenAPI e estados da consulta.
2. **Telas:** importar central, marcação, odontograma e ficha com o padrão Paxter e as decisões da seção 2.
3. **Persistência:** salvar datas, achados, extrações, implantes e marcações antes de ligar IA.
4. **Prova 3D mínima:** um STL autorizado/sintético, dente 16, segmentação real e GLB por dente.
5. **Arcada:** superior e inferior, gengiva, ausentes e casos quebrados.
6. **Raízes e encaixe:** variantes FDI, volume, junção e testes que realmente reprovam erros.
7. **Auditoria:** terceira IA sobre relatório e vistas, sem substituir os testes geométricos.
8. **Renderização:** 7 fotos da arcada e 10 vistas do dente, com retomada parcial.
9. **Cobrança:** Asaas e consumo idempotente, somente após fluxo técnico aprovado.
10. **Homologação:** segurança, celular, falhas, persistência, downloads e evidências.
11. **Publicação:** somente com autorização expressa do proprietário.

Em cada etapa:

- Escrever o critério de pronto antes da implementação.
- Rodar teste unitário e de integração.
- Abrir a tela e exercitar o fluxo real.
- Capturar desktop e celular.
- Corrigir antes de avançar.
- Relatar separadamente: implementado, testado, aprovado e pendente.

---

## 10. Critério de aceite para o DRESTEVES

O DRESTEVES só deve trocar a fase temporária pelo PaxMed quando existirem:

- URL e contratos OpenAPI de homologação.
- Login e autorização PaxMed funcionando.
- Consulta/data persistente.
- Upload privado e leitura dos STL.
- Job 3D assíncrono com manifesto e validações.
- GLB real por arcada e por dente.
- Sete fotos e dez vistas recuperáveis após novo login e em outro navegador.
- Retry parcial sem nova cobrança indevida.
- Testes de segurança e idempotência passando.
- Plano de migração e rollback aprovado.

Até lá:

- Não apagar o original nem o histórico temporário.
- Não afirmar integração concluída.
- Não direcionar pacientes reais para o novo fluxo.
- Não substituir o escaneamento original por imagens de IA.
