# Documento mestre · Área clínica odontológica no PaxMed

Repositório: **https://github.com/caio-padua/DRESTEVES** (ramo `main`). Este arquivo: https://github.com/caio-padua/DRESTEVES/blob/main/docs/DOCUMENTO-MESTRE.md

Este é o ponto de partida do Replit. Leia este arquivo primeiro, depois os arquivos que ele cita.

**28/12/2026 · Mapa do caso:** `/clinica/mapa-do-caso` na prévia, estado/decisão por dente, orçamento, ponte, trava, JSON e gravação no espaço privado existente. Leia `docs/MAPA-DO-CASO-2026-12-28.md` para limites de integração e verificação. Não publicado.
**28/12/2026 · Teste de lentes e escopo:** navegador confirmou colocar/remover lentes em 11 e 31 sobre as duas arcadas reais, com 21 e 41 mantidos fora da geração em lote e do orçamento. 457 testes passaram e 9 pulados. Resultado e limites em `docs/TESTE-LENTES-E-ESCOPO-2026-12-28.md`. O mapa de teste ficou no navegador isolado, sem mudar a prescrição gravada no exame; nenhuma IA paga ou publicação.
**R12 · situação atual:** comparação executada; 20/20 lentes com encaixe de bancada no candidato, cobertura cervical completa ainda não comprovada. Manter o motor atual. Leia `docs/R12-MISSAO-1-2026-12-27.md` e o índice `docs/PACOTE-REPLIT.md`.

**Antes de qualquer etapa nova: `docs/CONSOLIDACAO-BASE-MANAGER-2026-12-26.md` (ordem única atual), depois `docs/TRANSFERENCIA-MOTOR.md` (inventário do motor).**
Ele é atualizado a cada pedido do Caio. Antes de cada rodada, **puxe a versão mais nova do GitHub** e leia a seção "Histórico".

---

## 1. Regra principal

- O PaxMed é multi-tenant B2B: cada clínica tem uma especialidade.
- O odontograma é reutilizável por clínica: identidade e rótulos vêm do contexto do host, sem marca exclusiva; o site público continua separado. Protocolos comercializáveis e HOF/DICOM são extensões futuras, não serviços ativados.
- `src/lib/clinical-workspace.ts` define o contexto de apresentação por clínica e atendimento. Sua chave reinicia os planos transitórios ao mudar o escopo; NÃO autentica usuários, valida licenças ou isola dados de servidor. O host PaxMed deve fornecer identidade verificada e acesso aos exames, sem usar parâmetros de URL como autorização.
- **Mantenha o design e o layout do cockpit do Protocolo-Manager.** Só as ações mudam com a especialidade.
- Login, paciente, prontuário, financeiro e Telegram continuam sendo os do PaxMed.
- Ao clicar num botão odontológico, abre a tela correspondente deste repositório, importada como skill do PaxMed.
- Não invente botões. As trocas abaixo vêm do código real do Protocolo-Manager (`caio-padua/Protocolo-Manager`).

## 2. Ver as telas funcionando (parte visual)

Site publicado: **https://www.drbrunoesteves.com.br**

| Tela | Endereço |
|---|---|
| Site público | https://www.drbrunoesteves.com.br/ |
| Avaliação do paciente | https://www.drbrunoesteves.com.br/avaliacao |
| Login PaxMed (paciente e clínica) | https://www.drbrunoesteves.com.br/acesso |
| Consulta (CPF + fotos) | https://www.drbrunoesteves.com.br/clinica/consulta |
| Avaliação clínica / simulações | https://www.drbrunoesteves.com.br/clinica/avaliacao |
| Periograma (medidas com sonda) | https://www.drbrunoesteves.com.br/clinica/medidas |
| Simulação de tomografia (após publicar) | https://www.drbrunoesteves.com.br/clinica/tomografia |
| Central de exames e escaneamentos | https://www.drbrunoesteves.com.br/clinica/exames |
| Marcação dos dentes no escaneamento | https://www.drbrunoesteves.com.br/clinica/marcacao |
| Odontograma 3D | https://www.drbrunoesteves.com.br/clinica/odontograma |
| Configuração de preços | https://www.drbrunoesteves.com.br/clinica/configuracao |

- A arcada real do paciente só abre com um link de acesso privado. Peça o link ao Caio, nunca o publique.
- Para ver os exemplos sem dados reais, use as telas sem link de acesso.

## 3. Cockpit: o que muda e o que fica

### Fica igual (barra horizontal)
- Prescrição
- Pedido de exames
- Atestado
- Laudo
- Paciente, prontuário, financeiro e as demais ações comuns a todas as especialidades

### Topo do paciente (avaliações)
| Médico (hoje) | Odontologia | Abre |
|---|---|---|
| Bioimpedância | **Periograma** | `/clinica/medidas` |
| Antropometria | **Análise do sorriso** | `/clinica/medidas` (parte da coroa) |
| Dinamometria | **Escaneamento intraoral** | `/clinica/exames` + `/clinica/odontograma` |
| Calorimetria | **Fotografias** (intra e extraorais) | `/clinica/consulta` |
| Ultrassom | (vago, pode receber HOF) | a definir |

### Barra de ferramentas (só as médicas são trocadas)
| Médico | Odontologia | Abre |
|---|---|---|
| Injetáveis | Odontograma 3D | `/clinica/odontograma` |
| Implantes (hormonais) | Implantes dentários | `/clinica/odontograma` (modo implante) |
| Protocolos | Plano de lentes | `/clinica/avaliacao` |
| Dieta e Treino | Medidas periodontais | `/clinica/medidas` |
| — (novo) | Marcação dos dentes | `/clinica/marcacao` |
| — (novo) | Simulação de sorriso e gengiva | `/clinica/avaliacao` |

Proposta de subpainéis (faixas que abrem, maximizam e minimizam): Anamnese, Análise facial, Radiologia, Periodonto, Lentes, HOF, Implantes e cirurgia, Plano de tratamento. Veja a seção 6.

## 4. Onde está cada coisa no código

| Assunto | Arquivos |
|---|---|
| Rotas (telas) | `src/routes/*.tsx` (nomes iguais aos endereços da seção 2) |
| Odontograma 3D | `src/components/odontogram/Odontogram.tsx`, `ArchScene.tsx`, `ToothViewer.tsx`, regras em `src/lib/odontogram.ts`, guia em `src/components/odontogram/AGENTS.md` |
| Arcada real (escaneamento) | `ScannedArch.tsx`, `RealToothViewer.tsx`, `ScanStructures.tsx`, `src/lib/arch-teeth.ts`, `src/lib/tooth-reconstruction.ts` |
| Gengiva, recorte e lentes no STL | `ClinicalDesignPanels.tsx`, `src/lib/scan-restorations.ts`, `src/lib/scan-capture.ts`; detalhes em `docs/scan-restorations.md` |
| Raiz do atlas encaixada na coroa | `src/components/odontogram/AtlasRoot.tsx`, `anatomy-assets.ts` |
| Pintura por IA (7 fotos) | `ArchPaint.tsx`, `src/lib/clinical-views.ts`, `src/lib/scan-simulation*.ts`, `src/lib/arch-view-store.ts`. As fotos prontas ficam no armazenamento privado do exame (pasta `clinical-exams`, uma subpasta por combinação de gengiva, cor e dentes faltando) e são lidas por `loadPaintedViews`; o navegador guarda uma cópia rápida. |
| Dente isolado (vistas) | `src/lib/scan-crown.ts` copia a coroa original do STL, sem reconstrução procedural; `src/lib/tooth-render.ts`, `src/lib/tooth-render.functions.ts` fazem o acabamento das 10 vistas. Raiz e canais vêm do atlas anatômico. |
| Implantes | `src/lib/implants.ts`, `src/lib/implant-placement.ts`, `src/lib/implant-fit.ts`, `Implant3D.tsx`; a coroa original não é substituída nem deformada, a conexão termina dentro da coroa e a transparência é limitada à arcada implantada. Eixo, ajustes e saída compartilhados entre os painéis; exportação local em `ImplantCrownExport.tsx`, `implant-crown-frame.ts` e `implant-crown-boolean.ts` |
| Marcação manual | `ToothMarking.tsx`, `src/lib/scan-marking.ts` |
| Periograma | `src/components/PeriodontalMeasures.tsx`, `src/lib/periodontal-measures.ts` |
| Consulta e CPF | `src/components/ClinicalConsultation.tsx`, `src/lib/cpf.ts` |
| Exames | `src/components/ExamCenter.tsx`, `src/lib/exam-catalog.ts`, `src/lib/exams.functions.ts`, `docs/exam-center.md` |
| Simulações (sorriso, gengiva, lentes) | `SmileSimulator.tsx`, `GumSimulator.tsx`, `PartialVeneerPreview.tsx`, `src/lib/*-simulation*.ts` |
| Preços | `src/lib/veneer-pricing.ts`, `src/lib/pricing-config.ts`, `src/lib/smile-pricing.ts`, `PricingSettings.tsx` |
| Avaliação do paciente | `src/routes/avaliacao.tsx`, `src/lib/evaluation.ts`, `docs/paxmed-evaluation.md` |

## 5. Documentos de apoio (mesma pasta `docs/`)

- `paxmed-replit-arcada-implantes-codigo.md` · código completo da arcada, inspetor, implantes e encaixe da raiz
- `paxmed-replit-handoff.md` · arquitetura de telas, login e prontuário
- `paxmed-replit-ia-3d.md` · pipeline de IA 3D (segmentação, reconstrução, validação, auditoria)
- `paxmed-evaluation.md` · contrato do formulário de avaliação e envio de fotos
- `exam-center.md` · central privada de exames
- `paxmed-treatment-plan.md` · plano de tratamento, preços e pagamentos
- `paxmed-smile-payment.md` · cobrança das simulações (recebedor PaxMed Odonto)
- `gemini-stl-cervical/` · pacote para o Gemini: histórico dos pedidos, conceitos (cervical), diagnóstico e solução final do STL aprimorado
- `paxmind/CARTA-CHATGPT-GEMINI-REPLIT.md` · carta de colaboração e perguntas para auditoria externa
- `paxmind/RELATORIO-TECNICO.md` · anatomia, implantes, STL, lentes, tomografia e fluxo protético no mesmo dia
- `paxmind/VALIDACAO.md` · testes e limites das verificações desta rodada
- `paxmind/PAXMIND-PACOTE-AUDITORIA.zip` · fontes e documentos selecionados, sem dados privados
- `paxmind/ETAPAS-2-3-FECHAMENTO.md` · fechamento técnico de giro, cervical/palatina, implante/colar elíptico e lente única
- `paxmind/PAXMIND-ETAPAS-2-3-CODIGO-COMPLETO.md` · 20 arquivos completos de fontes e testes; giro incluído como referência inalterada, sem ZIP
- `paxmind/PAXMIND-CODIGO-COMPLETO-5-ARQUIVOS.md` · código integral atual de implant-placement, Implant3D, tooth-fill, AtlasCrownFill e RealToothViewer, em um único Markdown sem ZIP
- `paxmind/IMPLANTE-EIXO-VISTAS-INTEGRACAO.md` · integração, verificação e limites do eixo protético, vistas sincronizadas e exportação booleana
- `paxmind/PAXMIND-IMPLANTE-EIXO-VISTAS-ORIGEM.md` · documento integral recebido, com os 21 arquivos de origem e o contrato de API proposto para o Replit; os refinamentos posteriores estão descritos no relatório de integração
- `paxmind/COROA-FECHADA-INTEGRACAO.md` · mesclagem dos 49 arquivos, verificação na arcada privada e limite medido da margem da lente 11
- `paxmind/RECUPERACAO-COROA-LENTES-INTEGRACAO.md` · integração dos 42 arquivos, coroa anatômica, reforma, entrega local e verificação técnica; evidências privadas ficam fora do Git

## 6. Decisões do Caio (valem para tudo)

- Textos em tópicos curtos e alinhados, sem parágrafos longos.
- Cores dos dentes: BL1, BL2, A1, A2. Gengivas: Rosa intenso e Rosa claro. Um único seletor de cor.
- Arcada e dente isolado: clique seleciona o painel; botão direito arrastado gira nos dois eixos; rodinha aproxima/afasta; setas giram o painel ativo. Sem giro automático, amortecimento ou inércia.
- Arcada: 7 fotos pintadas pela IA (frente, direita e esquerda em 45° e 90°, oclusal superior e inferior).
- Dente isolado: 10 vistas (8 ao redor a cada 45°, topo da coroa, ponta da raiz).
- Implante: um só grupo. Com o modo ligado, dois cliques põem e dois cliques tiram. Sem "Tudo implante" nem "Recolocar todos".
- Coroa do implante: fechada ou vazada; contorno anatômico curvo e perfil de emergência na gengiva, sem corte reto. Gengiva opaca, salvo quando Raízes é acionado.
- Vistas rápidas e ficha compartilham seis faces e a orientação do dente. Ajustes do implante são compartilhados em 0,1 mm/1°. Exportar coroa sobre implante exige coroa e encaixe STL fechados, diâmetro e rotação; o cálculo fica no navegador, sem persistência nesta etapa.
- Arcada básica: versão atual Dental Scope/BodyParts3D, dentes lisos e nervos âmbar de referência em Estruturas; nervos não são medidos do paciente. Créditos em `docs/anatomy-credits.md`.
- Moldura no painel ativo.
- Achados e anotações por dente e por data, com comparação entre avaliações.
- Recursos pagos não usam a palavra "IA" na tela: "Recursos simples" e "Recursos adicionais". Pagador: Paciente (PIX) ou Clínica (PIX ou crédito). Recebedor: PaxMed Odonto.
- Preços só em `/clinica/configuracao`, arredondados para cima. Nada de promoção falsa (CDC).
- A simulação não precisa de aviso de "simulação". Defeitos reais do escaneamento são sinalizados para o dentista, não apagados.
- Antes da pintura, a arcada envia também a máscara automática por dente. Gengiva pode ser isolada; lentes têm Resina 0,6 mm, Porcelana 0,4 mm e Ultrafina 0,2 mm, medidas por FDI e STL individual. Recorte estético é revisto pelo dentista; sondagem define o limite cirúrgico.
- Próxima evolução aprovada: uma única etapa paga de IA aprimora o escaneamento e gera um modelo 3D derivado, colorido, girável e selecionável, com dentes e gengiva segmentados, espaços de dentes ausentes medidos e base para lentes individuais. O original permanece intacto; o formato colorido deve suportar cor (GLB/3MF), com STL para geometria e impressão. O tom de gengiva atual está aprovado e não deve mudar.
- Durante os testes, todos os custos de processamento e IA são autorizados por conta do Caio. A divisão entre paciente e clínica será decidida antes da produção.
- No teste, validação não trava o fluxo. Depois do processamento inicial, um clique no dente produz um flash imediato, separa o dente e cria seu STL individual: superfície original onde o escaneamento capturou e geometria simulada nas partes ausentes. O modelo colorido gira livremente em 3D, sem fotos estáticas.

### Benefício clínico e receita honesta
- Um STL reúne revisão da arcada, dentes isolados, medidas, gengiva, lentes, implantes e exportações.
- O dentista revisa limites e condutas; o sistema não decide o tratamento.
- A clínica reduz desenho repetitivo e mostra o plano de forma organizada ao paciente e ao protético.
- Recursos de imagem podem ser pagos pelo paciente ou pela clínica, sempre com recebedor e condição visíveis.
- Crescimento depende de privacidade, revisão clínica e cobrança real confirmada; não de promoção artificial.

## 7. O que está pronto e o que falta

### Revisão da gengiva, da cervical e das fotos da arcada

Na arcada STL, o pincel em Marcar dentes corrige os rótulos persistidos em memória por exame, conteúdo e arcada. A cervical exposta tem marcação própria por FDI. Um setor sem transição radial suficiente conserva o ajuste da margem. No caso privado, o recorte automático ainda deixou rosa sobre os 11 e 21; a superfície vestibular dos dois dentes precisou de revisão manual. Depois do retoque, a frente deixou de ficar rosada e os dentes permaneceram opacos sob gengiva translúcida; pequenas pontas claras na margem superior ainda exigem refinamento clínico. O marrom apareceu somente no ponto marcado como cervical exposta.

A arcada abre em 3D. As sete fotografias já produzidas ficam em Fotos salvas, com ocultação reversível por vista neste navegador. Girar retorna à malha. A captura para nova pintura usa somente as superfícies do STL na mesma câmera da máscara. O giro acumula todos os deltas do mouse e mantém 1,25° por pixel. Validação: 348 testes em 63 arquivos, sem pulos, lint sem erros e build OK. Três arrastes de 120 px desenharam 150° cada; 16 eventos de 2 px chegaram a 40°, e o dente isolado chegou a 100°. Direita 90° foi ocultada e restaurada sem perder as outras seis vistas. Detalhes em `paxmind/RECORTE-FOTOS-GIRO-VALIDACAO.md`.

### Recuperação local sobre 9cbed11 · 13/12/2026

Em Minha arcada, os dois painéis compartilham a coroa anatômica e exibem a origem da proposta no painel isolado. A escolha prioriza o contralateral aproveitável, a reconstrução do próprio dente e a referência do catálogo FDI, nessa ordem. A estimativa de espaço exige conferência dos contatos e da altura. Sem fonte ou espaço aceitável, a proposta fica indisponível.

- O seletor de peças respeita o contexto. O estúdio separa o encaixe da forma externa, oferece perfis de correção, ajuste de quinas e extensão incisal condicionada à geometria. As versões permanecem em memória durante a sessão.
- A inspeção compara a borda da lente e a referência cervical estimada em milímetros, sinaliza trechos pendentes e destaca o maior desvio. O STL de revisão é separado do pacote local para o protético. A liberação exige validação, versão salva e confirmação. Um arquivo fechado ainda pode conter interseções.
- A preparação reutiliza cálculos da arcada e distribui tarefas de lentes em trabalhadores do navegador. A detecção de componentes separados sinaliza possíveis misturas de dentes e impede autorização automática. Uma bancada construída com 16 dentes superiores resultou em 14 identificações, com mistura de 26 e 27. A segmentação, a altura incisal e a adaptação no exame original seguem em revisão.
- A entrega é local. O teste com catálogo usa PAXMIND_ATLAS_DIR e PAXMIND_ATLAS_11. Integração com prontuário, persistência externa de versões, envio e publicação continuam pendentes.
- Colocar implante abre o 3D automaticamente, sem a foto pintada na frente. A revalidação privada foi concluída; relatórios e imagens ficam nos Files, fora do Git. A restauração V1 foi idêntica byte a byte, mas margem e interseções continuam bloqueando a liberação privada ao protético. Detalhes técnicos em `paxmind/RECUPERACAO-COROA-LENTES-INTEGRACAO.md`.

### Revisão local da arcada · 13/12/2026

Em Minha arcada, esta revisão sobre `997d49f` substitui o comportamento legado descrito abaixo nos pontos em que os fluxos diferem. O escaneamento original é preservado para comparação.

- A gengiva tem opacidade independente. O esmalte perolizado e a faixa cervical pertencem ao dente. O modo Canal usa uma referência anatômica.
- O limite entre vizinhos segue o sulco em faixas de altura com suporte geométrico. Sem esse suporte, o algoritmo conserva o limite anterior.
- A coroa moldada recebe fechamento orientado e verificação de cruzamentos. Se o reparo falhar, o painel identifica a reconstrução alternativa. A raiz e os canais são objetos separados.
- As lentes partem de uma superfície vestibular conectada. A tampa basal fica fora da seleção. O painel e a arcada compartilham as coordenadas locais usadas para baixar a lente.
- O progresso mede etapas concluídas. O texto verde é decorativo. Os atalhos de vista, o comparador, os comandos em português e os gestos permanecem disponíveis.
- O gabarito do 11 e os 32 modelos paramétricos fazem parte da verificação técnica. A cobertura da margem no exame individual permanece por medir.

### Pronto (neste repositório)
- Recuperação da coroa anatômica e reforma de lentes sobre `9cbed11`: 42 arquivos, seletor de sete peças, V1/V2, inspeção cervical, entrega local bloqueada por revisão e abertura automática do 3D no modo implante. 338 testes sem pulos com os 32 GLBs, lint e compilação aprovados; navegador privado sem erros nem transbordamento em 390/768/1.440 px. Não publicado nem enviado ao laboratório.
- Pacote de coroa fechada, contatos, lentes, comparador e voz integrado sobre `997d49f`, preservando a organização posterior dos painéis e a correção do giro. 257 testes sem pulos, análise estrita, compilação e navegador aprovados. No exame privado, a lente 11 gerou STL com 4.888 triângulos; a margem teve 26/32 amostras a até 0,25 mm e maior distância de 2,73 mm, portanto cobertura contínua e precisão clínica não foram comprovadas. Detalhes em `paxmind/COROA-FECHADA-INTEGRACAO.md`.
- Eixo protético estimado na coroa preenchida, seis vistas sincronizadas, ajustes compartilhados de 0,1 mm/1°, guia/ponto de saída e exportação booleana local da coroa sobre implante; 217 testes, análise estrita, compilação e navegador aprovados. O download de ensaio usou sólidos sintéticos fechados e gerou 656 triângulos; não houve ensaio de impressão nem validação clínica de precisão.
- Etapas 2 e 3 no escopo técnico solicitado: cervical/palatina protegidas, rosca óssea e colar elíptico da coroa preenchida, lente única e retorno de baseZ à arcada; 201 testes, lint, compilação e navegador aprovados. Selamento cervical festonado perfeito não foi concluído.
- Todas as telas da seção 2, funcionando no computador e no celular.
- Odontograma 3D com arcadas, seleção, implantes e achados por data (na página).
- Central privada de exames com envio e download.
- Simulações de sorriso, gengiva e lentes parciais.
- Mapeamento do cockpit (seção 3).
- Pintura das 7 fotos da arcada até o fim, retomando só as que faltam.
- Fotos pintadas guardadas no exame privado do paciente, abre pintado em qualquer dispositivo.
- Um único seletor de cor (BL1, BL2, A1, A2) e duas gengivas (Rosa intenso, Rosa claro), no quadro da arcada.
- Dente isolado perolizado com raiz, botão Canal e 10 vistas.
- Implante refeito na arcada básica e real: coroa original preservada, conexão interna, duplo clique para pôr/tirar e arcada oposta imóvel; versão anterior preservada em `public.implant_version_backups`.
- Painel 2 da arcada real com acabamento 3D: solda vértices pela posição, remove só fragmentos minúsculos, fecha contornos quase planos usando coordenadas originais e suaviza a raiz do atlas; ângulos arredondados nos mostradores.
- Gengiva isolada, proposta de gengivoplastia por dente, lentes em três espessuras na arcada e no dente isolado, download de STL da gengiva e de cada lente; detalhes em `scan-restorations.md`.
- Delimitação compartilhada: contatos incisais anteriores e excesso de largura posterior são revistos nos triângulos; a auditoria informa superfície sem dono. A máscara oclusal inclui somente a arcada presente na foto.

### Falta (depende do PaxMed/Replit)
- Login real e escolha da especialidade por clínica.
- Salvar marcações, achados e avaliações no prontuário (hoje somem ao recarregar).
- Cobrança PIX real e liberação do recurso pago.
- Tabela de preços ligada ao financeiro do PaxMed.
- Envio do plano ao paciente.
- Pipeline de IA 3D (ver `paxmed-replit-ia-3d.md`).
- Persistência de casos, envios retomáveis, versões de lentes, séries DICOM e registros de alinhamento; contrato proposto no anexo de `paxmind/PAXMIND-IMPLANTE-EIXO-VISTAS-ORIGEM.md`, ainda não implementado nem conectado.

### Falta (ainda em construção aqui)
- Pontes direto na arcada real; revisão da cobertura marginal das lentes no exame individual.
- Substituir a arcada básica por anatomia premium comprada: aguarda pacote licenciado com dentes individualizados, raízes, gengiva, ossos, nervos, artérias e veias. Pesquisa de 12/12 encontrou Zygote 3D Teeth and Nerves como candidato profissional, não como compra aprovada: US$ 1.625 anunciados, vasos/inervação descritos apenas para quatro dentes inferiores, separação dos 32 dentes e licença de distribuição no aplicativo ainda não confirmadas.

## 8. Histórico

| Data | Mudança |
|---|---|
| 2026-12-28 | Teste interativo de lentes nas duas arcadas privadas: colocar/remover 11 e 31, manter 21 e 41 fora da geração e do orçamento; repetição completa PASS em 47 s, sem erro de página. Uma regressão explícita adicionada; suíte 457/9 e lint sem erros. Nenhum mapa de teste gravado no exame. Ver `docs/TESTE-LENTES-E-ESCOPO-2026-12-28.md`. |
| 2026-12-26 | Vistoria da base antes dos 5 STL + 5 GLB: `src/test/vistoria-arcada-real.test.ts` roda `compileScan` nos dois STL reais do Dr. Caio (pasta indicada por `PAXMIND_SCAN_DIR`, nada de paciente no repositório). Somas fecham; 15 dentes na superior e 16 na inferior, todos sólidos fechados. Pendências: 35, divisa 11/21, 28 não encontrado, lado não provado. Detalhe em `docs/VISTORIA-BASE-2026-12-26.md`. Tela e fotos não conferidas nesta rodada; sem publicação. |
| 2026-12-14 | Abertura pública reorganizada: somente a logo dourada permanece no canto superior esquerdo, sem a frase “Odontologia Estética de Precisão”. A seção inicial cresce quando necessário em vez de cortar seu conteúdo; notebooks de pouca altura usam espaçamento e título compactos. Chromium confirmou nome do Dr. Bruno, botões e “Deslize para descobrir” visíveis em 1850×917, 1366×600, 1280×800, 608×678 e 390×844, sem transbordamento horizontal. Demais seções, marcas flutuantes e funcionalidades preservadas; sem publicação. |
| 2026-12-14 | Giro dos painéis 1/2 ajustado para resposta rápida (1,5°/px), com inércia limitada a 180ms e velocidade residual pequena. Novo contato interrompe o movimento; movimento reduzido desliga a inércia. Soltura capturada antes dos controles internos; cálculo suporta quadros demorados. Chromium confirmou giro e parada nos dois modelos básicos; 35 testes de navegação, inércia e orçamento passaram. Arcada privada não testada nesta rodada. Seleção, zoom, disposição, anatomia e valores preservados; sem publicar. |
| 2026-12-14 | Guia visual Paxter conferido no GitHub do Protocolo-Manager pela conexão caiolovable. Painéis 1/2 com alturas iguais, títulos alinhados, conteúdo rolável e acabamentos distintos com relevo e filete pontilhado. Caio delegou a organização: barras inferiores fixas separam rolagem de vista; planejamento fica no painel 1 e ações do dente no 2. Gavetas preservadas; navegador confirmou alturas iguais, títulos alinhados, setas, posição fixa, expansão e rascunho do orçamento em 394px e 1280px. Sem mudanças no motor 3D ou publicação. |
| 2026-12-14 | Marcas flutuantes reposicionadas no alto à esquerda da cena panorâmica com distância limitada do topo, evitando sobreposição à mensagem em telas baixas. Textos, cadeira, tamanhos e animações preservados; sem publicação. |
| 2026-12-14 | Somente a frase “Clinical Intelligent System” reduzida em mais 10%, com largura do nome Pax Odonto e texto centralizado. Peso, cor, marcas e animações preservados; sem publicação. |
| 2026-12-14 | Frase “Clinical Intelligent System” ampliada, com peso 500 e mais próxima de Pax Odonto; proporção final reduzida em 5% a pedido do Caio. Dourado suave, alinhamento, marcas e movimento preservados. Ajuste somente visual na prévia, sem publicação. |
| 2026-12-14 | Pax Odonto na cena panorâmica recebe “Clinical Intelligent System” centralizado em dourado suave. Flutuação reduzida para 3px em 9s; BE, marca, cadeira e restante do site preservados. Sem publicação. |
| 2026-12-14 | BE e Pax Odonto adicionados como marcas decorativas flutuantes na cena do consultório panorâmico, à esquerda da cadeira e mais acima no celular. Mesma cena, textos e cabeçalho preservados; brilho reutilizado, movimento reduzido respeitado. Sem publicação. |
| 2026-12-14 | Logo enviada pelo Caio aplicada apenas no canto superior esquerdo do site público. Símbolo e wordmark substituídos, com o mesmo PaxmedRasterGlow e animações intactas; favicon derivado do símbolo. Sem publicação ou alterações clínicas. |
| 2026-12-13 | Pedido de atualização do GitHub e entrega do código completo em ZIP. Exportação da versão atual com fontes, testes, documentação, configurações e referências de assets; sem `.git`, dependências instaladas, resultados de compilação, `.env`, credenciais ou exames privados. O commit é encaminhado pelo Git sync do Lovable; a confirmação remota deve ser conferida em Project settings → Git. Nenhuma publicação do site solicitada nesta rodada. |
| 2026-12-13 | Auditoria após 1857451. Revisão manual de tecidos, separação das fotografias do giro da malha e isolamento do STL para a pintura. |
| 2026-12-13 | Correção local sobre bcd12ef para cor por tecido, revisão do recorte e retorno da marcação ao 3D. |
| 2026-12-13 | Recuperação local da regressão de e75cc9d sobre 9cbed11. Quarenta e dois arquivos conferidos por hash; coroa anatômica compartilhada, sete peças, reforma externa, inspeção cervical, entrega local e duplo clique de 700 ms condicionado ao mesmo exame/dente. Modo implante abre 3D automaticamente. 338 testes sem pulos, lint e build aprovados. Prévia privada revalidada em 11/23/26, V1 restaurada byte a byte e 390/768/1.440 px sem erros; liberação privada bloqueada por margem/interseções. Evidências privadas fora do Git; sem publicação ou conexões externas. |
| 2026-12-13 | Integração dos 49 arquivos de coroa fechada/contatos/lentes sobre `997d49f`, mesclada sem perder a reorganização dos painéis nem a correção do giro. Pseudocódigo decorativo ganhou pausa visível. 257 testes sem pulos, lint sem erros e compilação OK. Navegador no exame privado: 31 dentes, comparador, cor gengival, comando textual e lente 11 com STL íntegro de 4.888 triângulos; 390/768 sem transbordamento ou erros. Margem: 26/32 amostras a até 0,25 mm, máximo 2,73 mm; sem declarar cobertura contínua ou precisão clínica. Detalhes em `paxmind/COROA-FECHADA-INTEGRACAO.md`. |
| 2026-12-13 | Reorganização dos painéis: planejamento no painel 1, vistas e ajustes no painel 2, registros e patologias sempre abertos no painel 3; removidas vistas duplicadas, Centralizar e Canal sobre a imagem. Último dente apontado permanece no painel 2 e a vista o seleciona. |
| 2026-12-13 | Revisão da arcada sobre `997d49f`. Contato curvo, fechamento da coroa e do perímetro da lente, inspeção de arestas e do STL, nova pintura, terminal nos três painéis e correção do raio dos molares inferiores. Ensaio local com atlas do 11 e arcada sintética. |
| 2026-12-13 | Integral da proposta de eixo/vistas/exportação sobre `7f8edd7`: 21 arquivos e `manifold-3d@4.0.0`; eixo estimado por faixas da coroa, seis vistas sincronizadas, ajustes de 0,1 mm/1° compartilhados, guia/saída e exportação booleana local no referencial original. Refinamentos após inspeção: formulários novos empilhados com `.pax-stack` e erro compreensível para malha aberta. 216 testes na suíte + atlas 11 executado separadamente = 217 aprovados; lint sem erros e compilação OK. Navegador validou vistas, ajustes, guia/saída no exame privado 11, download de coroa sintética fechada com 656 triângulos e 390/768 sem transbordamento. Não se declara precisão clínica de 0,1 mm, registro de scanbody, biblioteca de componente, impressão ou coroa clínica exportada. Nenhum backend/storage novo; contrato Replit preservado como proposta. Detalhes em `docs/paxmind/IMPLANTE-EIXO-VISTAS-INTEGRACAO.md`. |
| 2026-12-13 | Fechamento técnico das Etapas 2 e 3 autorizado: giro mantido em 1,25°/pixel; cervical e face palatina protegidas na difusão/relaxamento; rosca inclinada limitada ao lado ósseo, colar com largura e profundidade independentes; lente única da coroa preenchida e retorno de baseZ à arcada. 201 testes aprovados em 37 arquivos; análise estrita sem erros. Colar refinado pelo centro/semieixos da própria coroa preenchida e imagens renderizadas vinculadas ao plano/scan atual. Navegador aprovado no exame existente: frente/lateral do 11, rosca óssea e colar elíptico nas duas cenas, lente com os mesmos vértices/triângulos nos dois painéis e STL (10.724 triângulos, zero arestas irregulares), giro/reset, 390/768 sem transbordamento e sem exceções na rodada final. Capturas em 3D revisadas; compilação aprovada. A junção cervical ainda apresenta irregularidades visíveis; não se declara selamento festonado perfeito. Detalhes em `docs/paxmind/ETAPAS-2-3-FECHAMENTO.md`. |
| 2026-12-13 | Entrega para auditoria em um único Markdown: cinco arquivos completos pedidos pelo Caio, conferidos contra as fontes atuais, sem modificar o código. Protocolo de segmentação anexado lido, mas não aplicado; precisão universal, isolamento perfeito e processamento em 3–5 segundos não foram verificados. Nenhuma nova validação clínica ou visual nesta rodada. |
| 2026-12-11 | Criado o documento mestre: cockpit por especialidade, ferramentas comuns mantidas (prescrição, exames, atestado, laudo), nomes odontológicos do topo (Periograma, Análise do sorriso, Escaneamento intraoral, Fotografias). |
| 2026-12-13 | Etapa 1 PaxMind autorizada: cabeçalho fixo genérico, painéis 62/38 com expansão reversível, foco único, giro direto 1,25°/pixel, setas padrão 10°, reset por clique central, indicadores do dente e gavetas de implantes/estética/patologias. Contexto de apresentação por clínica/atendimento preparado; nenhuma alteração na geometria, login, cobrança ou arquivos privados. Validação: 192 testes, lint e compilação aprovados; navegador com foco, setas, arraste, zoom/reset, expansão, implantes/coroa, polpa, gavetas e apresentação; 390/768 sem excesso e sem erros de execução. Visualizadores sob demanda para não redesenhar continuamente parados. Detalhes em `docs/paxmind/ETAPA-1-INTERFACE.md`. |
| 2026-12-11 | Telas concluídas: 7 fotos completas, seletor único, duas gengivas, dente perolizado com Canal e 10 vistas. |
| 2026-12-11 | Fotos pintadas da arcada passam a ficar guardadas no exame privado (pasta `clinical-exams`), com cópia rápida no navegador. |
| 2026-12-12 | Dente isolado corrigido: coroa copiada do STL original, sem coroa/polpa procedural; raiz e canais anatômicos; acabamento pago limpa falhas do escaneamento sem trocar a anatomia real. Selecionar um dente não o oculta mais da arcada, e os botões do painel não são mais bloqueados pelo gesto de giro. |
| 2026-12-12 | Implante reescrito após backup integral no banco: sem coroa procedural, conexão ocluída dentro da coroa, corpo na base óssea e transparência apenas na arcada implantada. Testado antes/depois, giro, tipos/materiais, com/sem coroa, duplo clique e celular. Código completo reunido em `paxmed-replit-arcada-implantes-codigo.md`. |
| 2026-12-12 | Correções do Gemini: implante obedece à profundidade (sem `depthTest=false`), painel "2 · Dente" mostra o implante no lugar da raiz (arcada básica e real) e a raiz do atlas entra 0,15 mm na coroa escaneada, sem vão. Arquivo de código atualizado. Aguardando a última correção do Gemini. |
| 2026-12-12 | Painel do meio renomeado para "2 · Identificação isolada do dente". Testado na arcada real: dois cliques põem o implante, que aparece na arcada (Ver 3D) e no painel isolado, sob a coroa do STL. As 7 fotos pintadas são imagens e não mostram o implante. |
| 2026-12-12 | Vistas de 90° corrigidas para qualquer STL: a captura vai centralizada no quadro 3:2 da IA (`src/lib/paint-frame.ts`, testado), sem esticar, e o prompt proíbe inventar, aumentar ou redesenhar dentes; base do escaneamento vira só gengiva. Vistas renomeadas `dir90b`/`esq90b` para repintar só as duas. |

| 2026-12-12 | Arcada básica esconde a raiz natural do dente com implante; implante com acabamento metálico renderizado e roscas arredondadas. |
| 2026-12-12 | Controles dos painéis 1 e 2 refeitos: clique ativa a moldura, botão direito segue o arraste nos dois eixos, setas mudam giro/inclinação e rodinha aproxima. Removidos giro automático, giro livre com botão esquerdo e toda inércia de rotação; regras em `src/lib/viewer-navigation.ts`, com testes. |
| 2026-12-12 | Arcada básica atualizada para Dental Scope/BodyParts3D v2: raízes lisas, gengiva aprimorada e nervos orais âmbar de referência (Z-Anatomy). Implante sem corte plano: ImplantCrown preserva esmalte/dentina e a margem curva; gengiva opaca; botões Coroa fechada/vazada e parafuso interno. Referências clínicas e licenças em `anatomy-credits.md`; inspeção visual nos dois painéis. |
| 2026-12-12 | Gengiva e lentes no STL: isolamento dos tecidos, recorte estético por FDI, três espessuras, máscara por dente obrigatória antes da pintura e STL individual fechado. No escaneamento fornecido, lente 11 validada com 12.040 triângulos e zero arestas irregulares; gengiva superior com 101.127 triângulos; celular sem overflow. Nenhuma foto paga foi gerada na validação. |
| 2026-12-12 | Painel 2: `scan-surface-finish.ts` solda pela posição, remove fragmentos minúsculos apenas quando há superfície principal, fecha somente contornos quase planos com vértices existentes e suaviza a raiz anatômica. Dobras permanecem abertas para não criar remendos deformados. |
| 2026-12-12 | Validação completa no STL fornecido: 31 dentes, gengiva, lentes, implantes, movimentos, downloads e celular. Lente 11 final com 9.696 triângulos e zero arestas irregulares; máscara oclusal sem a arcada oculta. Auditoria superior 84, com 10% sem dono para revisão. 155 testes, lint e compilação aprovados; nenhuma imagem paga gerada. |
| 2026-12-12 | Direção confirmada para aprimorar o STL em uma única etapa paga de IA: segmentar dentes/gengiva, gerar modelo 3D colorido e girável, medir espaços e preparar lentes, preservando o original e o tom de gengiva aprovado. Custos dos testes autorizados ao Caio. Registro de decisão; nenhum processamento pago executado nesta rodada. |
| 2026-12-12 | Fluxo de teste esclarecido: sem bloqueio de validação; após o processamento inicial, clique com flash separa o dente e gera STL individual com superfície original e complementos simulados. Modelo colorido gira livremente em 3D. Registro de requisito, sem alteração de código nesta rodada. |
| 2026-12-12 | Esclarecimento técnico confirmado no código e nos quatro prints: lentes, isolamento da gengiva, recorte e identificação dos dentes usam cálculos geométricos determinísticos; a IA atual somente edita as sete imagens e não reconstrói o STL. O modelo 3D aprimorado por IA continua sendo requisito futuro, não recurso já implementado. Nenhum código alterado nesta rodada. |
| 2026-12-12 | Ordem confirmada pelo Caio: primeiro aprimorar o STL malfeito (uma vez, créditos do sistema), depois delimitar dente, cervical e gengiva, e só então extrair lentes, gengiva e dentes. Registro de requisito, sem código nesta rodada. |
| 2026-12-12 | Requisito do Caio: a IA precisa receber a definição de cervical (faixa entre o fim da gengiva e o início do dente, onde a superfície muda e o escaneamento borra). Ordem: aprimorar → identificar dentes → delimitar cervical/gengiva/dente → extrair dente inteiro preenchido com inserção simulada → lentes fina/média/grossa e implante. Registro de requisito, sem código nesta rodada. |
| 2026-12-12 | Pacote para o Gemini em `docs/gemini-stl-cervical/`: últimos 5 pedidos com as palavras do Caio, o que foi feito, erros, conceitos-base e solução final (STL aprimorado → 4 classes esmalte/cervical/gengiva/base → dente fechado → lentes cobrindo a cervical). Cervical redefinida pelo Caio: raiz exposta por retração da gengiva; a lente cobre coroa + cervical. Sem código nesta rodada. |
| 2026-12-12 | Pacote v2 (Gemini + ChatGPT): nova proposta do Caio (preencher antes de cortar, vizinhos esquerdo/direito, dente terminal, cervical acastanhada/coroa perolizada), mapa detalhado da tela e prompts prontos. Sem código. |

## 12/12/2026 · Pacote para o ChatGPT
- Criado docs/gemini-stl-cervical/09-ORQUESTRACAO-CHATGPT.md (dor, solução, papéis das LLMs, mapa do código).
- Site publicado em drbrunoesteves.com.br.

## 12/12/2026 · Revisão do Gemini aplicada (passo 4: lentes)
- createVeneerMesh: removido o corte fixo de 52%; seleciona toda face voltada para a frente (normal vestibular > 0,15), da borda incisal à cervical.
- Normais suavizadas (3 passes) e borda em bisel: espessura cai até 0,05 mm nos últimos 0,8 mm da margem cervical e proximal.
- Pendentes da revisão: 4 classes (cervical/base), dente-modelo ajustado antes do corte, corte com vizinhos, cor acastanhada da cervical.

## 12/12/2026 · Visual claro no padrão do Gemini
- Odontograma com tema claro (.pax-light): fundo creme, cartões brancos, destaque verde-água. Nenhum botão removido; arcada, dentes e fotos pintadas sem mudança.

## 12/12/2026 · Dente isolado preenchido e clique rápido
- AtlasCrownFill: coroa do dente-modelo do mesmo número, no tamanho da coroa escaneada, por dentro da casca original.
- Cada dente fica guardado depois do primeiro clique.

## 12/12/2026 · Código atual em texto puro para o Gemini
- O Gemini pediu os arquivos da última atualização em texto puro para escrever o ajuste ponto a ponto, a cervical acastanhada, o corte com vizinhos e a lente a partir do dente preenchido.
- Arquivo: `docs/gemini-stl-cervical/12-GEMINI-CODIGO-ATUAL.md` (6 arquivos de código + 4 testes, completos, com as regras de lint).
- Nada nas telas mudou nesta rodada.

## 12/12/2026 · Os 4 ajustes do Gemini aplicados no dente isolado
- Dente inteiro do mesmo número (coroa, colo, raiz e canais numa peça só), moldado ponto a ponto ao escaneamento: `src/lib/tooth-fill.ts` (testado) e `AtlasCrownFill.tsx`.
- Colo fechado: a borda da coroa encosta na raiz seguindo a junção curva; a raiz entra por dentro da coroa.
- Cervical acastanhada (`#c9a273`) na faixa do colo, mais forte onde a superfície é rugosa; esmalte e lente perolizados.
- Corte olhando os vizinhos: `cutPlan` em `tooth-contact.ts`; lado com vizinho usa só a superfície do próprio dente, dente terminal fica com a face livre arredondada.
- Lente do painel do dente nasce do dente preenchido (`createVeneerMesh(..., filledCrown)`).
- Correção do Gemini: o mapeamento vestibular do atlas estava espelhado; agora vestibular do modelo = vestibular do scan.
- Testado no escaneamento do Caio: 47, 23 e 11, frente, lado, baixo e Canal; 170 testes.
- STL da lente para o protético (botão Baixar STL) também nasce do dente preenchido (`loadFilledCrown` em `filled-tooth.ts`); conferido baixando a lente do 11.
- As lentes desenhadas sobre a arcada continuam na casca original, porque a arcada mostra o escaneamento original.
- Falta: aleta lingual no 11 visto de lado.

- 12/12/2026 · Implantes posteriores na arcada básica refeitos: assentamento pela junção cemento-esmalte do próprio dente, plataforma 2 mm abaixo, perfil de emergência até o contorno da gengiva.
- 12/12/2026 · Pesquisa de arcada premium solicitada pelo Caio, sem repetir o modelo de US$ 50 rejeitado. Candidato profissional: https://www.zygote.com/poly-models/3d-human-teeth/3d-teeth-and-nerves (US$ 1.625 anunciados; raízes, gengiva e grupos anatômicos; rede neurovascular descrita em quatro dentes inferiores). O fornecedor oferece integração em software, mas escopo e licença precisam de proposta específica: https://www.zygote.com/contact. Nenhum anúncio pesquisado foi confirmado como atendendo todos os requisitos. Nenhuma compra, importação ou troca de modelo realizada.

- 12/12/2026 · Tela /clinica/tomografia: leitura local DICOM Part 10 CT nativo de 16 bits (cortes individuais), ZIP com limite de 256 MB/600 cortes, organização por série e validação espacial, cortes axial/coronal/sagital e superfície por limiar via MarchingCubes (48/64/96). Não separa dentes, vasos ou nervos automaticamente nem acrescenta detalhes do atlas ao paciente. Comparação visual lado a lado com GLB licenciado incorporado, sem alinhamento clínico automático. Sem armazenamento, envio ou mudanças no login PaxMed. DICOM comprimido, multiframe, séries inclinadas/deslocadas e espaçamento irregular exigem processamento especializado. Aguardando série anonimizada do Caio e pacote premium comprado; o nível de detalhe é limitado pela aquisição e pela grade da prévia. Arquivos: src/lib/tomography.ts, src/lib/tomography-import.ts e src/components/Tomography*.tsx.

- Validação da tomografia: 178 testes passaram; lint sem erros. Navegador validou ZIP DICOM sintético com 24 cortes, três planos, superfície 3D, limpeza da sessão e celular sem transbordamento. Aguardando série do aparelho do Caio; não foi validado nível premium em paciente real.

- 13/12/2026 · PaxMind: pacote para ChatGPT, Gemini e Replit em `docs/paxmind/`, com carta, relatório técnico, fontes selecionadas e ZIP sem dados privados. O implante passa a usar assentamento cervical na arcada básica e em seu painel isolado; na arcada real e em seu painel, usa o centro, eixo e raio do referencial cervical reconstruído, sem inferir uma margem completa do STL aberto; Coroa vazada alcança a coroa original do STL, Só implante remove a coroa no painel e Canal/Polpa e canais usam o mesmo estado. O relatório descreve o fluxo desejado do STL remoto à fabricação, prova e correção de lentes no mesmo dia como objetivo condicionado à revisão clínica, ao protético e ao equipamento, sem promessa universal nem impressora conectada. A inspeção real da lente 11 encontrou 33 arestas irregulares; a correção final separa leques em vértices não manifold e o novo STL apresentou 10.812 triângulos e zero arestas irregulares. Selecionar a lente do dente já aberto não fecha mais seu painel, Canal/Polpa e canais compartilham estado e o cabeçalho quebra de linha no celular. Validação final: 35 arquivos e 185 testes aprovados, lint sem erros e capturas revisadas dos implantes 16/46 na anatomia básica e no STL privado, sem incluir dados privados no pacote.

- 13/12/2026 · Proposta sobre `997d49f`. Minha arcada particiona o STL por gengiva, FDI e região sem identificação com um worker por arcada. Os assentos do volume reconstruído são compartilhados entre arcada, painel e exportação. Inclui coroa de planejamento, sítios com apoio no rebordo ou marcação manual, guia de seleção e lentes com espaçador interno graduado de 0 a 0,04 mm. O teste em navegador usa uma arcada controlada, mede separadamente primeiro acionamento e acionamentos seguintes e preserva os vizinhos opacos.

- 13/12/2026 · Revisão de visualização sobre `997d49f`. O compilador conserva os índices de origem, remove micro-ilhas e identifica referências e sinais geométricos por FDI. O rosa da paleta e a cervical vestibular têm materiais independentes. O comparador usa o STL original e a mesma câmera. O assentamento tem duração nominal de 180 ms e respeita movimento reduzido. O Ouvinte Clínico aceita ações encadeadas em pt-BR. As lentes comparam a superfície interna com até 32 amostras da margem vestibular estimada, em milímetros.

- 13/12/2026: cor por tecido do escaneamento real deixou de pintar faixas marrons no meio da coroa (tom cervical medido a partir da borda do próprio dente); recorte automático gengiva/dente medido com coroas 11/21 de 6,2 mm (abaixo do esperado) e ainda pendente.

- 13/12/2026 · Projeção IA → 3D e créditos. Cada vista pintada salva a câmera (MVP por arcada) em `paint3d/`; `src/lib/tissue-projection.ts` classifica cada pixel pintado (gengiva, esmalte, cervical) e vota no triângulo do STL visto pela mesma câmera (render de IDs de face em `ScanCanvas.tsx`); a maioria vira marcação de tecido e recompila a arcada. Créditos: tabela privada `exam_credit_ledger`, 10 créditos fixos por exame (`src/lib/exam-credits.ts`), saldo exibido na arcada. Pendente: puxador da margem com o mouse.

- 13/12/2026 · Entrega para auditoria externa: código completo empacotado em ZIP a partir do commit `090e50e`, sem `.env`, sem credenciais e sem dados de exame. O repositório permanece em `main` com a árvore de trabalho limpa; a sincronização com o GitHub é feita pela plataforma ao encerrar a resposta.
- 14/12/2026: Orçamento no Odontograma 3D (importa plano FDI, tabela matricial em Configuração, PDF ao paciente, revisões), preset Canino mais pontudo no Estúdio de Lentes.
| 14/12/2026 | Preços comerciais aprovados, coroa isolada, ressincronização por conteúdo, revisões por paciente e PDF numerado. |
| 14/12/2026 | Orçamento legível (grade própria, campos claros, rótulos visíveis), datas em São Paulo, material e complexidade no PDF, atalho para a tabela de preços. |
| 16/12/2026 | Assinatura do rodapé: novas marcas PAXMED e PAXMKT em ouro escovado (10% menores, frases em inglês no mesmo tamanho), símbolo com o ouro das marcas e sem halo atrás, alinhamento em linha no computador e centralizado no celular. Brilho em um relógio de 12 s: raio rápido passa de PAXMED para PAXMKT; brilho suave ocorre nas duas ao mesmo tempo. |
| 17/12/2026 | Rodapé: wordmark e nome PAXMED trocados por PAX ODONTO (imagem do próprio dono, mesmo ouro escovado do site, símbolo, frases em inglês, alinhamento e coreografia do brilho intactos); tela de acesso inalterada. |
| 17/12/2026 | Localização escolhida após pergunta ignorada: marca PAX ODONTO acima da cadeira panorâmica atualizada para a imagem nova do dono, no mesmo ouro do rodapé. Mantidos caixa, posição, frase e motor de brilho; cabeçalho DR. ESTEVES, acesso e projeto externo não alterados. |
| 17/12/2026 | Entrega: pacote `PAX-RODAPE-ASSINATURA.zip` (Arquivos do dono) com a faixa do rodapé para reuso em outros projetos — especificação única para IA (medidas por tela, cor, coreografia do brilho, variações PAXMED/PAXFIT/PAXPRICE), código, imagens e ferramenta de preparo de wordmark. Nenhum código do site alterado. |
| 18/12/2026 | Segurança: corrigido somente o acesso excessivo a `implant_version_backups`, pela migração `0003_restrict_implant_backup_access.sql`. Leitura direta de visitantes e usuários autenticados bloqueada, recuperação interna preservada. PASS: privilégios efetivos negados, proteção por linha ativa, um backup preservado e nova verificação básica sem o alerta selecionado. Nenhuma tela, preço, crédito, exame ou integração PaxMed alterado; sem publicação. |
| 25/12/2026 | Recuperação da pintura: lido o pacote MASTERMIND e, no GitHub, o ramo `homologacao/paxmed-modelo-2b` do Protocolo-Manager (topo `3104451`). Melhorias propostas para unir pintura, separador geométrico e lente encaixável em `docs/respostas/KAIZEN-RECUPERACAO-PINTURA-2026-12-25.md`. Nenhum código do site ou do Manager alterado; nada executado sobre STL real. |
| 25/12/2026 | Auditoria só de leitura do ramo `homologacao/paxmed-modelo-2b` do Protocolo-Manager (versão `3104451`): separador geométrico, lente do servidor, réguas e pasta kaizen comparados ao Kaizen K1–K9. Definidos a Prova de Encaixe (medidores Folga, Entrada, Borda, Berço), o encaixe por construção e a combinação coloração × geometria por retalhos. Documento em `docs/respostas/AUDITORIA-MANAGER-PROVA-DE-ENCAIXE-2026-12-25.md`. Nenhum código alterado, nada executado. |
| 25/12/2026 | Lidos o texto do Gemini e os pacotes ESCADA_MD e MASTER_IMPLEMENTACAO. Registrado em `docs/respostas/VISAO-SOBRE-GEMINI-REFINAMENTOS-2026-12-25.md`: o que aproveitar (contratos de revisão por hash, recibos, abstenção por ângulo), 17 defeitos do código proposto e 12 refinamentos (cimento antes do eixo, céu de entrada, pureza do retalho, margem como linha, sabotagem controlada). Nenhum código alterado, nada executado. |
| 25/12/2026 | Desenho, sem código: três camadas separadas por triângulo (humano, coloração, geometria) com caderno de eventos e revisão por impressão digital, regra de combinação com origem registrada, Prova de Encaixe (Folga, Entrada, Borda, Berço) ligada à origem da margem e rodada em laço com perguntas sim/não em vez de pincel. Em `docs/respostas/DESENHO-ORIGEM-DAS-DECISOES-E-PROVA-DE-ENCAIXE-2026-12-25.md`. Nada executado nem medido. |
| 25/12/2026 | Desenho, sem código: validação do protético em um clique por lote (o sistema prova, o humano assina; exceções como opções A/B/C já medidas, sem arrastar linha), declaração do paciente sobre lentes existentes com manter/substituir e projeto em dois tempos, kaizens K1–K7, protótipo do laço com dentes sintéticos e seis níveis de teste de encaixe. Em `docs/respostas/KAIZEN-UM-CLIQUE-E-LENTES-EXISTENTES-2026-12-25.md`. Verificado: o site não tem campo de lentes existentes. Nada executado. |
| 25/12/2026 | Lido o dossiê do Replit (`PAXODONTO-apresentacao-aos-agentes`, 15 arquivos). Registrado em `docs/respostas/ANALISE-REPLIT-E-TELA-DE-DESIGN-2026-12-25.md`: 8 acertos e 12 pontos a melhorar na coloração (dente ainda vem de faixa manual, largura idêntica não é concordância, Jaccard esconde ~1.000 triângulos de borda por dente, 15% do dente sem voto, sem conferência de alinhamento), respostas às 7 confirmações e 5 pedidos dele, e a arquitetura da Tela de Design (design só na face externa, DNA de design copiado das lentes existentes, cervical coberta, borda rente, abaulado, teste da língua, interruptor do protético com tela espelhada e versões). Sem código, sem execução, sem publicação. |
| 25/12/2026 | Pacote master PAXODONTO (`docs/respostas/PAXODONTO-MASTER-2026-12-25.md`): um documento que reúne tela, motor, régua, contratos, ordem de construção e o livro-razão de todas as ideias das rodadas anteriores (nossas, do Gemini e do Replit). Conferido no GitHub: o ramo `homologacao/paxmed-modelo-2b` do Protocolo-Manager continua em `3104451` e não contém a coloração descrita pelo Replit (0 arquivos `pintura-*`). Código de referência da régua e das decisões em `docs/respostas/referencia-prova-de-encaixe/` (final `.ts.txt`, fora do site): 63 PASS, 0 FAIL em formas matemáticas; não prova encaixe em boca. Gravado no Protocolo-Manager em ramo próprio `lovable/paxodonto-master-2026-12-25` (commit `f243412`, 16 arquivos novos, nenhum existente alterado; homologação intocada). Nenhum código do site alterado; nada publicado. |
| 26/12/2026 | Tela `/clinica/fotos` (Fotos da arcada): fotos gravadas por vista no espaço privado, com os 12 nomes de vista do Manager e 4 novos; campo `photo_view` em `clinical_exams` (migração 0004). 27 fotos do dono gravadas e classificadas por leitura visual; 4 antigas ficaram a classificar; imagens pintadas não contam como foto. Sequência nova dos arquivos (5 STL + 5 GLB com dependências) em `src/lib/arch-pipeline.ts` e `docs/respostas/ESTEIRA-STL-GLB-2026-12-26.md`, com comando para o Replit. Manager lido em `e9d28539`; nada alterado lá. PASS: 8 testes das regras, lint, tela conferida no navegador. Sem publicação. |
| 26/12/2026 | Transferência do motor: `docs/TRANSFERENCIA-MOTOR.md` lista o que viaja pelo GitHub (código, regras, estrutura do banco) e o que não viaja (arquivos, registros, chave de IA), a ordem real de `compileScan` (limpar, classificar, identificar, preencher, repartir, assentar) e a prova de importação por números. GitHub conferido na revisão `e05576e`; 346 testes passam. Nenhum código do site alterado; nada publicado. |

| 26/12/2026 | Consolidação da base: ordem única em `docs/CONSOLIDACAO-BASE-MANAGER-2026-12-26.md`. GitHub Manager lido em `c5ef8b26`: último commit só de memória; Matrix chama o núcleo DRESTEVES, pintura e consulta de lente automática ainda chamam `lerArcadaReal`. Corrigida a inferência de cópia antiga baseada em hashes brutos; comparação integral não repetida nesta rodada. Nenhum teste, chamada paga, alteração no Manager ou publicação. |
| 26/12/2026 | Conferência da entrega `c0a108cf` do Manager (pintura no servidor usa `compileScan`). Medido aqui no escaneamento real: na arcada superior o lado esquerdo está numerado uma casa adiante — o dente chamado 21 tem centro em x = +11,17 mm (espelho do 12, em −9,91 mm), o incisivo central esquerdo verdadeiro não foi separado (fica entre os 10.729 triângulos sem identificação) e o 28 dado como ausente existe. A auditoria deu nota 91 e aprovou: falha do nosso identificador, que numera por ordem ao longo do arco sem conferir simetria nem forma. Base NÃO liberada para os 5 STL + 5 GLB. Kaizens propostos: leitura por acidentes anatômicos e forma, conferência de simetria, detectores (ausente, desgaste, fratura, lasca), coroa pelo contralateral espelhado, camadas visíveis (gengiva, dentes, raiz), entrada para scanner com cor (PLY/OBJ). Nenhum código do site alterado; nada publicado. |
| 26/12/2026 | Primeiro kaizen da fundação: `anteriorGaps` em `src/lib/arch-teeth.ts` confere os vizinhos anteriores a partir dos centrais; se dois vizinhos estão mais afastados que 1,45 largura de coroa, a auditoria acusa "Dente sem separar entre vizinhos", tira 25 pontos e não aprova. Na arcada real: superior passou de nota 91 aprovada para 66 NÃO aprovada (par 11/21); inferior inalterada. A separação do 21 verdadeiro ainda NÃO foi corrigida, só deixou de ser aprovada em silêncio. A assinatura de `arch-teeth.ts` mudou: o Manager precisa puxar esta revisão. PASS: 349 testes (3 novos), vistoria real, lint. Direção registrada pelo Caio: identificar por âncora e vizinhos, pares espelhados, mapa 3D de acidentes; ortodontia (rotação, posição de bráquete, arco); cervical pela rugosidade. Nada publicado. |
| 26/12/2026 | Numeração corrigida e mapa de acidentes: `arch-teeth.ts` não deixa um dente anterior engolir uma ameia (custo de entalhe no miolo da coroa); `tooth-landmarks.ts` mapeia os acidentes de cada coroa em 3D (bordas e ângulos incisais, ponta e arestas do canino, cúspides nomeadas, sulco/fossa, cristas marginais, cíngulo, bossa), lê a família da forma e confere a numeração por âncoras (canino na posição 3, primeiro molar na 6). No escaneamento real: superior 16 dentes (11 e 21 separados, 28 encontrado), nota 99, aprovada; inferior 16, pendência no 35; 32 de 32 sólidos fechados; forma confere em 28 de 28 coroas julgadas (terceiros molares fora). Limiares de forma ajustados neste único paciente: validar em outros escaneamentos. 360 testes passam. |
| 26/12/2026 | Ponta dos caninos medida e comparada com o espelho (`src/lib/tooth-wear.ts`, `Inspection.wear`): aresta plana, área, saliência e altura; pontos da área plana aparecem no 3D com Acidentes ligado e o painel do dente mostra o achado visual, com botão para registrar em Acompanhar — sem diagnóstico. Na arcada real: 23 e 33 (antagonistas) têm a ponta mais plana que 13 e 43. Molares: bochecha captada na altura da coroa empurrava a referência vestibular e a coroa do 37 e do 47 virava gengiva; `crownBuccal` segue o grosso da coroa nos molares (36/37 de 18,1 para 13,1 mm; 46/47 de 19,0 para 12,4 mm; 16 e 26 recuperaram a cúspide palatina). Nova conferência `posteriorGaps`: superior cai de 99 aprovada para 78 NÃO aprovada por espaço sem dono em 16/17 (16,4 mm) e 26/27 (14,5 mm) — aberto. 35: coroa cerca de 2 mm abaixo dos vizinhos, com fragmento solto junto ao 36; segue em revisão. 369 testes; tela 3D não aberta nesta rodada; sem publicação. |
| 26/12/2026 | Prova de simetria da numeração (medição no escaneamento real, motor em `90f4efb`): a linha média superior fica em x = +1,08 mm e os centrais 11 (−3,65) e 21 (+5,81) são espelhos exatos (0,00 mm de diferença); 12/22 espelham em 0,05 mm e 13/23 em 0,20 mm. Na inferior, linha média em +0,74 mm, 31/41 e 33/43 espelhos exatos e 35/45 em 0,18 mm. Conclusão: o 21 do motor É o incisivo central esquerdo e o 35 está no lugar certo pelo espelho — o problema do 35 é a coroa ~2 mm mais baixa, não a numeração. A conferência humana pedida pelo Manager para o 21 não é necessária: a simetria prova. Único defeito aberto da fundação: espaço sem dono entre 16/17 e 26/27. Nenhum código alterado; nada publicado. |
| 26/12/2026 | Tela 3D aberta com o escaneamento real (espaço privado de vistoria): 32 dentes identificados, painel do 23 mostra o achado visual e o botão registra em Acompanhar. A marca do canino no 3D ganhou um anel em volta da ponta medida (`WearMark.tsx`; laranja = ponta mais plana do par, verde = lado de comparação). Fluxo dos modelos corrigido em `src/lib/arch-pipeline.ts`: STL2 (dentes separados) depende só do STL1; foto de boca só libera o GLB2 e foto de rosto só o GLB5 — antes a falta de foto travava margem, lente e implante. Desenho atualizado em `docs/respostas/ESTEIRA-STL-GLB-2026-12-26.md`. |
| 26/12/2026 | Ponte de captura do Oral Scan: contrato `pax-oralscan/1` em `src/lib/oral-scan-capture.ts` (sensor, dente, posição, direção, valor, incerteza, origem), regra que rebaixa a "medida" sem calibração, posição ou incerteza para "estimada", tela `/clinica/oral-scan` com o mapa por dente e sensor, e marcas das leituras no 3D com Acidentes ligado (`CaptureMark.tsx`). Tabela celular × computador em `src/lib/device-access.ts`. Cartilha para o agente do aparelho em `docs/oral-scan/CARTILHA-PONTE-DE-CAPTURA-2026-12-26.md`. Nada do aparelho existe ainda: a única leitura disponível é simulada e marcada como tal; o alinhamento aparelho → arcada não foi construído. |
| 26/12/2026 | Vistoria de separação, lente e coroa no escaneamento real (`src/test/vistoria-lente-coroa-real.test.ts`, código em `8041a96`), gravada com data em `src/data/engine-runs/` e mostrada em `/clinica/vistorias`. Medido: 32 dentes e 32 sólidos fechados; 60 de 60 lentes fechadas; 32 de 32 coroas fechadas e com corte de implante (peça genérica). Nenhuma lente e nenhuma coroa fica dentro de 0,25 mm do esmalte escaneado em 95% dos pontos (lente 0,66 a 2,62 mm; coroa 0,53 a 2,15 mm), e nenhuma lente acompanha a margem inteira. Causa: a coroa preenchida é um molde de 48 setores que arredonda o relevo. Não medido: caminho da tela com escolha de apoio e desenho do dentista, peça do fabricante, coroa de catálogo. Detalhe em `docs/VISTORIA-SEPARACAO-LENTE-COROA-2026-12-26.md`. |
| 27/12/2026 | Versões R7.1, R8 e R9 do Claude 3D Build rodadas na arcada real com a separação do motor Lovable, sem alterar o código dele; gravadas com data em `src/data/engine-comparisons/` e mostradas em `/clinica/vistorias`. Medido por régua independente: lente R8 a 0,05 mm do esmalte real em 12 de 20 dentes (13 construídas), R9 com gancho em 11 de 12, contra 0 de 20 da lente Lovable atual. Separação do R7.1 sem pintura discorda em metade da superfície. Coroa copiada do outro lado: 0,13 a 0,56 mm na parte copiada. R10 e R11 não recebidos. Peças, tela da linha e 5 fotos no espaço privado do exame. Próximo passo: reescrever o assentamento do R8 no gerador de lentes. Detalhe em `docs/COMPARATIVO-VERSOES-R7-R8-R9-2026-12-27.md`. Nada publicado. |

| 27/12/2026 | Lente R8 reescrita no motor (`840902c`), sem substituir a separação: 20 peças fechadas; 19 com folga central 0,05 mm e 19 ENCAIXA nos medidores de bancada; 35 AJUSTA por deslize de 1 mm. Duas execuções com medidas e STL idênticos. Nenhuma cobre toda a margem cervical estimada; fotografias mostram a divisão de alguns incisivos dentro da face. Ferramenta ligada à vistoria, não ainda ao Estúdio de Lentes. Resultados datados em `/clinica/vistorias`, medidas, 20 STL e fotos no espaço privado do exame. Limitações em `docs/VISTORIA-LENTE-R8-REESCRITA-2026-12-27.md`. Nada publicado. |
| 27/12/2026 | R11 do Claude 3D Build lido (ponte, coroa sobre preparo e pilar, mordida, tela de apresentação) e tela **Prova na boca** criada em `/clinica/prova`: escaneamento real do exame separado pelo nosso motor, caso `pax-prova/1` em `prova-*.glb` (peças, arcada derivada, linhas, medidas com origem, limites), controles Encaixar, Fechar a boca, Linha cervical, Ver por dentro, Boca antes e quatro vistas. Dois casos gravados no exame: ponte 45-46-47 do R11 e as 20 lentes do motor `840902c`. Medido: geometria do R11 coincide com o escaneamento (mediana 0,0005 mm); ponte a 0,03 mm ou mais dos dentes de cima, sem entrar. Banco público Teeth3DS+ (900 pacientes): licença CC BY-NC-ND, uso comercial e avaliação de produto pedem licença à parte — não baixar antes. Aberto: a separação dente × gengiva ainda pinta trechos de dente como gengiva; testes do R11 não rodados aqui; envio de `.glb` pela Central. Detalhe em `docs/ANALISE-R11-E-PROVA-NA-BOCA-2026-12-27.md`. 400 testes passam, 9 pulados; nada publicado. |
| 27/12/2026 | Padrões de folga e contato em Configuração: rascunhos independentes por referência de clínica, folga inicial 0,05 mm e separação proximal inicial 0 mm explicitamente como exemplos; dentista pode identificá-los como parâmetros informados, nunca como medidas do exame. Limites técnicos de entrada, sem mudar critérios de encaixe, peças ou registros existentes. Referência digitada não autentica tenant; rascunhos apenas em memória enquanto a tela está aberta. Gravação permanente por clínica e consumo pelos geradores aguardam identidade/contrato PaxMed. Prova na boca distingue resultado geométrico de validação clínica e aponta para os padrões. |
| 27/12/2026 | Validação dos padrões: 405 testes aprovados e 9 pulados, incluindo 5 regras novas; lint sem erros (aviso existente em arquivo gerado); build OK. Navegador PASS: aplicar 0,060/0,020 mm como parâmetro informado, referências A/B separadas no rascunho (não teste de autorização), recusar valor inválido, restaurar exemplos, 390px sem transbordamento. Não reexecutada vistoria real, não alteradas peças, sem publicação. |
| 27/12/2026 | Padrões ligados aos geradores: estado React de sessão compartilhado entre Configuração, Estúdio e Prova. Folga do perfil entra na seleção da superfície e na geração direta/worker das lentes; contatos usam recorte conservador por envolventes convexas de vizinhos reconstruídos. Se a topologia muda, a cobertura cervical antiga é descartada. Coroa sobre implante exige escolha explícita entre preservar encaixe de fabricante/já espaçado e aplicar folga ao apoio bruto para cimentação; canal, escala e revisão preservados. Planos entram em caches, revisão e manifesto, separados de medidas. 413 testes aprovados e 9 pulados; navegador conferiu aplicação A/B, navegação e 540px. Vistoria real não repetida; nenhum arquivo histórico alterado nem peça liberada. Persistência por clínica ainda aguarda PaxMed. Detalhe em docs/PADROES-GERADORES-2026-12-27.md. Sem publicação. |
| 27/12/2026 | Acesso temporário ligado ao PaxMed em `/acesso`: paciente usa `POST /area-paciente/login` e resumo autenticado; clínica usa `POST /collaborator/login`, com perfil e destino informados pelo Manager. Sessões separadas em cookie criptografado, sem perfil permanente, senha ou CPF completo neste projeto. Painel mostra resumo do paciente e atalhos para as telas clínicas. Verificado: lint, 3 testes de contrato/mascaramento, build OK, navegador desktop/mobile e tentativa inválida com mensagem genérica. Login real com as credenciais do owner não foi executado; autorização por papel e gravação permanente continuam no PaxMed. Detalhe em `docs/ACESSO-PAXMED-2026-12-27.md`. Nada publicado. |
| 27/12/2026 | Conferência do LEIA-ME, do parecer e da tela `arcadas.html` do Claude 3D Build. A Boca 1 é o escaneamento real (mediana 0,0005 mm). Na mesma boca, a separação dele cobre o dente inteiro e a do motor Lovable corta os incisivos de cima no meio da coroa e divide 17/18 e 27/28 fora do sulco: mesmo dente com 75% em comum em só 2 de 16 de cima e 3 de 16 de baixo. O código do separador (`separa.py`) e o pacote ensaiado não chegaram; as levas de ensaio não foram conferidas. Tela nova `/clinica/separacao` (Números, Dentes por cor, Linha da gengiva, Separar, vistas, avisos) com troca entre motor e referência `pax-separacao/1` guardada no exame privado. Decisão do Dr. Caio: o Lovable é a fonte única que recebe o código do Replit e do Claude 3D Build e depois entrega o motor ao Replit. Motor não alterado; lente segue sobre a separação antiga. 424 testes aprovados e 9 pulados. Detalhe em docs/CONFERENCIA-CLAUDE-3D-BUILD-2026-12-27.md. Sem publicação. |

| 27/12/2026 | R12 recebido em `bea6703`: documento real removido do teste; Python repetido nas duas arcadas com rótulos idênticos, 16 dentes por arcada e nenhum aviso. Vistoria de 20 lentes: atual 19 ENCAIXA/1 AJUSTA; candidato 20 ENCAIXA, mas nenhuma margem completa e duas não avaliáveis. Régua de concavidade e navegador privados conferidos; medidas e quatro capturas no exame privado. Objetivo cervical não atingido: separador oficial preservado e missões dependentes suspensas pela prova, não por burocracia. Índice de transferência em docs/PACOTE-REPLIT.md; detalhe em docs/R12-MISSAO-1-2026-12-27.md. Sem publicação nem IA paga. |

| 27/12/2026 | Verificação final R12: 427 testes PASS, 9 pulados na suíte padrão; as duas vistorias reais executadas separadamente. Qualidade sem erros, build OK; sete novos registros privados confirmados, relatório e quatro fotos relidos. CPF removido do estado atual; histórico anterior preservado. Nenhum exame ou geometria novo no repositório. |

| 28/12/2026 | Mapa do caso construído: regras puras, comparação de planos, trava por peça, preço de remoção e ponte, confirmação/versionamento e JSON no espaço privado. Studio e prova recebem escopo; pacote v2 leva mapa/trava preservando v1. Sem IA paga/publicação. Régua do ajuste cobre peça inteira, não regiões. Ver `docs/MAPA-DO-CASO-2026-12-28.md`. |

| 28/12/2026 | Mapa do caso passou para a arcada real: com exame aberto, `/clinica/mapa-do-caso` carrega as duas arcadas escaneadas, cada dente separado é tocável e recebe a cor da decisão; arcada de modelo só sem exame, com aviso (regra em `AGENTS.md`). Partida pelo exame sugere ausências como ESTIMADO. Vistoria na arcada do dono: 16 + 16 dentes clicáveis; manter e completar 17 dentro/15 fora; ponte 45-46-47 como um item; trava parcial 0,15 mm gravada e reaberta idêntica; Estúdio oferece 16 dentes e nenhum mantido; conferência de limite 0,000 mm (dentro) e 0,300 mm (fora) na lente real do 13. Falhou: pacote v2 liberado em 0 de 16 dentes, bloqueado pela margem cervical. Detalhe em `docs/MAPA-DO-CASO-2026-12-28.md`. |
| 28/12/2026 | Coloração por IA na arcada real: Mapa do caso e Prova na boca leem a pintura já salva no exame (7 vistas com câmera), sem cobrança, e levam cada pixel ao triângulo (`src/lib/painted-tissue.ts`); faixa INCERTO onde pintura e geometria discordam; decisão por cima; exame sem pintura mostra aviso e botão pago, sem cor por código. Vistoria h): em cima 192.178 de 235.075 triângulos com voto, embaixo 135.635 de 170.106; discordância cervical em 32 de 32 dentes (cerca de 1.000 mm² por arcada); extrato de créditos inalterado. Detalhe em `docs/MAPA-DO-CASO-2026-12-28.md`. |
| 28/12/2026 | Rodada da cervical: com pintura salva, a separação gengiva × dente parte das marcas da pintura (`paint-separation.ts`); cervical de referência por voto entre pintura, motor e R12 (`cervical-vote.ts`); botão "Conferi a cervical deste dente" guardado no mapa e exigido pela entrega; cache por arquivo do exame. Medido no espaço pintado: 0 de 32 dentes com cervical completa por voto (fontes a 0,2–4 mm), 0 de 16 pacotes v2, abertura do mapa de cerca de 40 s para 12 s e 2,6–4,5 s do cache; preenchimento atual 32 de 32 fechados, mediana 0,42/0,24 mm, 0,2–0,3% de pontos idênticos. Detalhe em `docs/MAPA-DO-CASO-2026-12-28.md`. |
| 28/12/2026 | Acesso provisório por e-mail e senha na aba "Minha arcada" em `/acesso`, sem tabela de perfil e sem alterar o login PaxMed. Vínculo privado via `exam_workspace_members` (RLS só leitura do próprio vínculo; vinculação única mediante posse do link privado `#acesso=`), liberação automática da arcada nas telas clínicas, troca de senha, `/reset-password` e revogação na saída. Verificado: 2 testes novos, lint sem erros, build OK e checagem no navegador (celular, isolamento de conta sem vínculo e recusa de link inválido). |
| 28/12/2026 | Tela `/acesso` restaurada para apenas as duas abas originais (Paciente e Clínica), removendo a aba extra "Minha arcada". Adicionada a linha discreta "Entrar direto, sem senha" no rodapé do painel (`DirectArchEntry.tsx`), que abre direto `/clinica/mapa-do-caso` em um clique quando o navegador já tem sessão autenticada vinculada, preservando o bloqueio para visitantes sem sessão. Conta confirmada do dono vinculada ao espaço privado com a pintura salva. |
| 28/12/2026 | Uma arcada só: o Mapa do caso deixou de desenhar arcada própria e passou a mostrar a mesma do Odontograma (`odontogram/SharedArch.tsx` sobre `ScannedArch`), com separação e preenchimento do motor; a pintura por IA voltou a ser só o tom e uma fonte do voto da cervical, sem recortar a arcada (`paint-separation.ts`, cache v7). Removido `RealArchScene.tsx`. Cada reconstrução grava sozinha um registro datado `pax-reconstrucao/1` no espaço privado do exame (`reconstruction-log.ts`, `use-reconstruction-log.ts`), listado em `/clinica/vistorias` com "melhorou / piorou" contra o anterior. Conferido na arcada real: 32 dentes separados, 32 preenchidos, toque seleciona 11 e 22, primeiro registro gravado (em cima nota 78, embaixo 100). Pendente: Prova na boca ainda desenha a arcada dela; decisões não aparecem coloridas sobre o 3D; a linha da gengiva do motor ainda corta reto no meio da coroa. |
