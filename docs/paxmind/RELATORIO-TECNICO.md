# PaxMind · relatório técnico e plano de evolução

**Projeto:** Dr. Bruno Esteves / PaxMed Odonto  
**Repositório:** https://github.com/caio-padua/DRESTEVES  
**Data desta auditoria:** 13/12/2026  
**Destinatários:** Caio Padua, ChatGPT, Gemini e Replit  
**Escopo:** anatomia básica e premium, implantes, STL real, lentes, tomografia e fabricação no mesmo dia

## 1. Resumo executivo

| Tema | Estado verificado |
|---|---|
| Arcada básica | Em uso, com BodyParts3D/Dental Scope e nervos de referência Z-Anatomy |
| Dentes independentes | 32 dentes no atlas básico, com arquivos individuais |
| Implantes na arcada básica | Assentamento pela margem cervical da própria coroa |
| Implantes na arcada real | Profundidade e perfil cervical aplicados ao referencial reconstruído do dente; coroa original preservada |
| Coroa do implante | Original preservada; opção fechada ou vazada |
| “Só implante” | Coroa removida também no painel isolado |
| Lentes no STL | Planejamento por FDI, três espessuras e exportação individual |
| Origem da lente exportada | Dente preenchido, quando o modelo anatômico está disponível |
| Arcada premium comprada | Não adquirida nem integrada |
| Cobrança da arcada premium | Não ativada |
| DICOM real do aparelho | Aguarda série anonimizada |
| Impressão direta | Não conectada; depende do equipamento e do programa de preparação |
| Prontuário e financeiro | Permanecem no PaxMed; endpoints ainda pendentes |

**Conclusão:** a base atual já permite apresentação e planejamento digital com várias operações geométricas. Ela ainda não constitui validação clínica de implante, lente ou fabricação. O próximo salto depende de anatomia premium licenciada, revisão clínica, fluxo protético versionado e integração com PaxMed e equipamentos.

## 2. Origem da arcada básica

### Fontes

| Estrutura | Origem | Trabalho aplicado |
|---|---|---|
| Maxila, mandíbula, gengiva e dentes | BodyParts3D / DBCLS | Processamento odontológico do Dental Scope |
| Dentes individuais | Dental Scope | Camadas internas, ajustes, escala e arquivos por FDI |
| Nervos orais de referência | Z-Anatomy | Ajuste ao conjunto BodyParts3D pelo Dental Scope |
| Implantes | Código do projeto | Geometria, conexão, catálogo, assentamento e estado |
| Ferramentas clínicas | Código do projeto | Seleção, retirada, lentes, marcações e exportações |

Créditos e licenças: `docs/anatomy-credits.md`.

### O que o modelo atual tem de bom

- Anatomia de origem, não dentes desenhados como blocos.
- Superfícies suaves.
- 32 dentes separados por FDI.
- Raízes e coroas aproveitáveis na apresentação.
- Esmalte, dentina, cemento, polpa e canais nos modelos individuais.
- Gengiva, maxila e mandíbula no conjunto principal.
- Estruturas nervosas de referência separadas.
- Mesma identidade FDI na arcada, no painel isolado e nas regras de implante.
- Manipulação sem alterar o arquivo anatômico de origem.

### Comparação técnica já realizada

No molar superior direito 16 consultado na origem usada pelo Dental Scope:

| Item | BodyParts3D consultado | Modelo atual processado |
|---|---:|---:|
| Triângulos do molar 16 | 10.786 | 19.998 |
| Dentes de origem no conjunto consultado | 28 | 32 |
| Camadas internas | Não fornecidas como no processamento atual | Esmalte, dentina, polpa e canais processados |

Mais triângulos não comprovam mais precisão. A comparação mostrou apenas que o modelo atual não é uma simples cópia mais pobre da origem.

## 3. O que uma arcada premium precisa superar

### Anatomia obrigatória

- 32 dentes independentes ou todos os dentes anunciados claramente identificados.
- Raízes completas e coroas íntegras.
- Junção cemento–esmalte curva.
- Esmalte, dentina, cemento, polpa e canais.
- Gengiva com volume e margem cervical.
- Maxila e mandíbula separadas.
- Canal alveolar inferior e nervo mentoniano.
- Ramos alveolares superiores e canal incisivo.
- Artérias e veias com nomes e objetos separados.
- Seio maxilar.
- Estruturas ósseas internas, quando o pacote as oferecer.

### Qualidade de arquivo

- Escala física documentada.
- Mesma origem de coordenadas para todas as peças.
- Nomes estáveis por estrutura e FDI.
- Malhas sem defeitos indevidos.
- Normais coerentes.
- Texturas locais e materiais PBR.
- Níveis de detalhe ou possibilidade de otimização.
- Formato GLB preferível para a integração web; FBX/OBJ/Blend exigem conversão e validação.

### Qualidade visual

- Dente úmido e translúcido sem aparência plástica excessiva.
- Gengiva com variação de espessura e transparência controlável.
- Osso sem aparência porosa de isopor na apresentação principal.
- Vasos e nervos distinguíveis sem cores artificiais excessivas.
- Ausência de interpenetração entre coroa, gengiva e osso.

### Licença

Confirmar por escrito:

- Uso comercial no PaxMed.
- Modificação e otimização.
- Renderização interativa para usuários do aplicativo.
- Cópia para o Replit sem nova compra.
- Permissão ou restrição de processamento por IA.
- Distribuição do arquivo somente como recurso incorporado, se exigido.
- Atribuição e compartilhamento de adaptações.

**Estado:** nenhum pacote pesquisado até aqui confirmou todos esses requisitos. Preço alto não substitui a lista de objetos e a licença.

## 4. Engenharia do implante

### Problema anterior

A posição do colo era estimada por comprimento de raiz. Em posteriores, raízes e proporções diferentes faziam essa estimativa errar altura e inclinação.

Na arcada real, a primeira tentativa desta rodada aplicou diretamente à superfície aberta do STL o estimador feito para o esmalte completo do atlas. A inspeção visual mostrou inclinação excessiva e um perfil de emergência largo demais: a superfície parcial não contém uma margem de esmalte completa para esse estimador. A correção final usa o centro e o eixo do referencial cervical reconstruído do dente e o raio cervical dessa reconstrução, sem alterar a coroa original.

### Regra atual no atlas completo

Arquivo principal: `src/lib/implant-placement.ts`.

1. Receber os pontos da coroa.
2. Definir uma direção inicial da gengiva para a coroa.
3. Calcular o centroide.
4. Criar 24 setores angulares ao redor do eixo.
5. Escolher o vértice mais apical de cada setor.
6. Formar uma estimativa da margem cervical.
7. Recalcular centro e eixo em quatro passagens.
8. Misturar o eixo observado com o eixo anatômico de referência para reduzir inclinação por assimetria.
9. Obter o raio cervical pela mediana das distâncias ao eixo.
10. Posicionar a plataforma 2 mm abaixo da margem.
11. Orientar o implante pelo eixo resultante.
12. Criar o perfil de emergência até 94% do raio cervical mediano.

Em fórmula, com \(C\) como centro cervical, \(a\) como eixo unitário e \(s\) como unidades por milímetro:

\[
P = C - a \times 2\,mm \times s
\]

### Regra atual no STL aberto

O STL de superfície não contém necessariamente uma margem de esmalte completa. Por isso, `implantSeatFromCervical` recebe:

- Centro cervical do referencial reconstruído do dente.
- Eixo desse referencial, da gengiva para a coroa.
- Raio cervical calculado na reconstrução.
- Escala original do STL em milímetros.

A fórmula de profundidade é a mesma. A coroa exibida continua sendo a superfície original do paciente. Essa separação evita usar uma casca parcial como se fosse um dente de atlas fechado.

### Perfil de emergência

Arquivo: `src/components/odontogram/Implant3D.tsx`.

- Geometria de revolução.
- 16 passos longitudinais.
- 96 segmentos radiais no colar.
- Transição côncava e suave da plataforma ao colo.
- Coroa separada e inalterada.
- Conexão e parafuso dentro da coroa.
- Corpo do implante abaixo da plataforma.

### O que foi unificado nesta rodada

| Caminho | Antes | Agora |
|---|---|---|
| Arcada básica | Novo cálculo cervical | Mantido e compartilhado |
| Dente isolado básico | Base pela altura mínima do esmalte | Mesmo assentamento cervical |
| Arcada real | Estimativa direta da margem numa superfície aberta, rejeitada na inspeção | Centro e eixo do referencial cervical reconstruído |
| Dente isolado real | Posição aproximada no colo local | Mesmo referencial cervical reconstruído e raio da reconstrução |
| Coroa vazada real | Painel lateral apenas | Arcada e painel |
| Só implante | Coroa ainda podia permanecer no painel | Coroa removida |
| Canal / Polpa e canais | Dois estados independentes | Um estado compartilhado |

### Limite clínico da regra

O cálculo usa a coroa visível. Ele não mede osso, nervo, seio maxilar ou volume disponível. Portanto:

- Serve à apresentação e ao estudo visual.
- Não define sozinho posição cirúrgica.
- Não substitui CBCT, exame, planejamento e decisão do implantodontista.
- Casos quebrados ou mal segmentados precisam de revisão ou recusa de estimativa.

### Referência visual do contorno cervical

A imagem anotada enviada pelo Caio nesta rodada destaca, em vermelho na arcada superior e em verde na inferior, que a transição coroa–gengiva é curva e específica de cada dente. A coroa atual preserva a CEJ original, e o assentamento usa setores do contorno para encontrar centro, eixo e raio. O colar de emergência, porém, é uma superfície de revolução com raio cervical representativo: ele não reproduz ainda cada altura e cada recorte festonado da gengiva.

A evolução recomendada é transportar altura e largura por setor para o colar, formando uma transição não planar que acompanhe a margem revisada, sem cortar a base da coroa. A imagem não foi incluída no pacote público porque sua origem clínica não foi confirmada; o requisito geométrico fica descrito sem expor a imagem.

## 5. Arcada real baseada no STL

### Fidelidade do original

- O arquivo STL não é reescrito.
- Os triângulos originais mantêm sua identidade.
- Marcações usam índices dos triângulos de origem.
- A coroa sobre o implante usa os triângulos originais do dente.
- As lentes são geometrias derivadas, não alterações do arquivo recebido.

### Identificação dos dentes

Arquivo: `src/lib/arch-teeth.ts`.

Etapas:

1. Proposta por entalhes oclusais e programação dinâmica com larguras típicas.
2. Validação por escala de largura, contatos incisais anteriores profundos e excesso de largura específico do paciente.
3. Auditoria com nota, problemas e superfície sem dono.

Casos cobertos pelos testes:

- Arcada completa.
- Dente ausente.
- Dente quebrado.
- Terceiros molares.
- Sulcos posteriores sem virar contatos anteriores.

### Dente preenchido

Arquivos:

- `src/components/odontogram/AtlasCrownFill.tsx`
- `src/components/odontogram/filled-tooth.ts`
- `src/lib/tooth-fill.ts`
- `src/lib/tooth-contact.ts`

Processo:

- Usar o mesmo FDI do atlas.
- Mapear vestibular do atlas ao vestibular do STL.
- Projetar pontos na superfície do mesmo lado.
- Suavizar deslocamentos.
- Limitar a influência de vizinhos pela janela mesiodistal.
- Fechar o colo na raiz.
- Mostrar cervical exposta em tom acastanhado.
- Manter esmalte e lente perolizados.
- Guardar o dente construído em cache por superfície finalizada.

Raiz e canais são referências anatômicas, não estruturas capturadas pelo STL.

## 6. Lentes: estado atual

### Perfis

| Perfil | Espessura corporal |
|---|---:|
| Ultrafina | 0,2 mm |
| Porcelana | 0,4 mm |
| Resina | 0,6 mm |

São escolhas de planejamento, não regra universal de preparo.

### Construção

Arquivo: `src/lib/scan-restorations.ts`.

- Seleção da maior superfície facial contínua por arestas.
- Exclusão de fragmentos ligados apenas por ponto.
- Remoção de triângulos duplicados na nova geometria.
- Remoção de aletas com mais de duas faces por aresta.
- Separação de leques que se encontram em um único vértice não manifold antes de formar as paredes.
- Suavização das normais.
- Face interna apoiada no dente.
- Face externa deslocada pela normal.
- Paredes laterais para fechar a casca.
- Margem com redução progressiva até 0,05 mm.
- Zona de transição de 0,8 mm.
- Exportação STL binária em milímetros.

### Correções anteriores confirmadas no código

- Removido corte fixo de 52% da coroa.
- Lente cobre da borda incisal à cervical.
- Vizinhos influenciam a janela de corte.
- Lado terminal sem vizinho é tratado separadamente.
- O download usa o dente preenchido por `loadFilledCrown`.
- Se o atlas não puder ser carregado, a exportação volta à superfície original disponível.

### O que ainda precisa de validação

- Aleta lingual do dente 11, registrada como pendente visual anterior.
- Contatos oclusais e proximais no paciente.
- Adaptação marginal real.
- Caminho de inserção.
- Preparo dental necessário.
- Escolha do material.
- Orientação e suportes de fabricação.
- Pós-processamento.
- Prova, ajuste e cimentação.

Uma casca matematicamente fechada não é, por si só, uma lente pronta para colar.

## 7. Verificação executada

### Testes automatizados

- 35 arquivos de teste.
- 185 testes aprovados.
- ESLint e Oxlint sem erros; permanece um aviso conhecido no arquivo gerado vazio de esquema.
- Testes novos para posteriores superior e inferior, profundidade de 2 mm, escala do atlas e recusa de coroa insuficiente.

### Navegador

- Implantes reais 16 e 46: capturas revisadas na direção do osso correspondente, sem a inclinação e o grande leque da primeira tentativa; coroa vazada e Só implante conferidos.
- Implantes básicos 16 e 46: capturas feitas apenas após o carregamento real do 3D.
- Lente real 11: novo download com 10.812 triângulos e zero arestas com uso diferente de duas faces, após separar leques em vértices não manifold.
- Canal e Polpa e canais: estados sincronizados nas duas direções.
- Celular 390 × 844: sem transbordamento após correção do cabeçalho.
- Nenhum erro de execução nos roteiros finais.

Os resultados detalhados e as falhas intermediárias desta rodada estão em `docs/paxmind/VALIDACAO.md`.

### Evidências anteriores preservadas

- Escaneamento privado com 31 dentes delimitados.
- Auditoria superior anterior: nota 84 e 10% de superfície sem dono para revisão.
- Lente 11 anterior: 9.696 triângulos e zero arestas irregulares após a delimitação usada naquela execução.
- Exportação posterior do dente preenchido: 10.812 triângulos no arquivo daquela execução.
- Nenhuma imagem paga foi gerada naquela validação.

Esses números pertencem às execuções citadas; não são propriedades fixas de todo STL.

### O que os testes não comprovam

- Precisão anatômica ou cirúrgica.
- Encaixe na boca.
- Desempenho em GPU e aparelho físico.
- Qualidade de impressão ou fresagem.
- Resistência do material.
- Resultado estético final.
- Compatibilidade com todo scanner DICOM ou STL.

## 8. Fluxo proposto: do STL remoto à lente no mesmo dia

### Etapa A · aquisição remota

Receber:

- STL superior.
- STL inferior.
- Registro de mordida.
- Fotografias padronizadas.
- Cor e material pretendidos.
- Informações clínicas e consentimento pelo PaxMed.

Validar:

- Integridade dos arquivos.
- Unidade em milímetros.
- Alinhamento das arcadas.
- Cobertura das margens.
- Falhas, fragmentos e ruído.
- Qualidade suficiente para o caso.

### Etapa B · revisão digital

- Preservar o original com hash e versão.
- Identificar FDI e margens.
- Revisar superfície sem dono.
- Corrigir marcações quando necessário.
- Preencher dentes para apresentação.
- Planejar cervical, contatos e forma.
- Obter aprovação do dentista antes da fabricação.

### Etapa C · pacote protético

Por dente e versão:

- FDI.
- STL da lente.
- Geometria de referência.
- Espessura nominal e mínima.
- Material e cor.
- Margem aprovada.
- Data e responsável pela revisão.
- Observações de contato e oclusão.
- Hash do original.
- Estado: rascunho, revisado, aprovado, fabricado, provado, corrigido ou aceito.

### Etapa D · fabricação

- Importar no CAD ou programa de preparação.
- Conferir escala e orientação.
- Escolher processo compatível.
- Imprimir modelos ou provisórios quando indicado.
- Fresar ou imprimir a peça definitiva somente em fluxo validado.
- Seguir limpeza, cura, sinterização, polimento e demais instruções do fabricante.

### Etapa E · prova e correção

- Provar isoladamente e em conjunto.
- Registrar o dente e o motivo do erro.
- Corrigir somente a versão afetada.
- Manter as demais peças aprovadas.
- Refabricar quando necessário.
- Repetir a prova.
- Colar somente após aprovação clínica.

### Viabilidade do mesmo dia

É um objetivo operacional possível para casos selecionados e uma equipe integrada. Não é garantia universal.

Depende de:

- Qualidade do escaneamento.
- Complexidade do caso.
- Preparo e indicação.
- Material escolhido.
- Equipamento disponível.
- Fila e tempo de pós-processamento.
- Dentista e protético presentes.
- Número de correções.

## 9. Arquitetura necessária no PaxMed

Sem alterar o esquema nesta rodada, a evolução recomendada é:

| Domínio | Informação a guardar |
|---|---|
| Caso | Paciente, clínica, dentista e objetivo |
| Escaneamento | Original, hash, unidade, arcada, mordida e versão |
| Segmentação | FDI, margens, auditoria e revisão |
| Desenho | Dente preenchido, parâmetros e aprovação |
| Lente | Perfil, margem, espessura, material, cor e versão |
| Fabricação | Equipamento, processo, material, lote e estado |
| Prova | Encaixe, contato, oclusão, estética e correção |
| Aceite | Aprovação do dentista e registro da cimentação |

Regras:

- Nunca sobrescrever o original.
- Toda alteração gera versão.
- Toda exportação identifica a versão.
- O protético recebe somente o caso autorizado.
- A aprovação clínica é registrada no PaxMed.
- O login e o prontuário permanecem no PaxMed.

## 10. Tomografia e relação com a anatomia premium

A tela `/clinica/tomografia` já possui:

- Leitura local de DICOM Part 10 CT nativo, monocromático, 16 bits e corte único.
- ZIP com limites de arquivos e tamanho.
- Validação de série e grade física.
- Cortes axial, coronal e sagital.
- Janela e limiar.
- Superfície por MarchingCubes.
- Comparação visual com GLB licenciado.
- Limpeza da sessão.

Limites:

- Não usa o atlas para fingir detalhe do paciente.
- Não separa automaticamente dentes, nervos e vasos.
- Não faz registro anatômico automático com o modelo premium.
- DICOM comprimido, multiframe e geometrias mais complexas exigem suporte adicional.
- Falta validar uma série anonimizada do aparelho usado por Caio.

A arcada premium é referência e comparação. O DICOM representa a aquisição do paciente. As camadas não devem ser apresentadas como se fossem a mesma coisa.

## 11. Pendências objetivas

### Aguardando arquivos ou escolha

- Comprar e licenciar a arcada premium adequada.
- Receber a lista de objetos e a licença do fornecedor.
- Receber série DICOM anonimizada.
- Informar impressora, fresadora e programas usados pela clínica e pelo protético.

### Aguardando PaxMed

- Salvar marcações e planos.
- Entregar plano ao paciente.
- Financeiro e cobrança.
- Histórico de versões e aprovações.
- Integração permanente do fluxo protético.

### Em evolução neste repositório

- Pontes direto na arcada real.
- Comparativo sincronizado e transição.
- Aprimoramento completo do STL por IA com modelo colorido girável.
- Revisão visual da aleta lingual do 11.
- Controle direto de fabricação, somente depois de conhecer o equipamento.

## 12. Perguntas para a PaxMind

### Geometria

1. Qual o melhor estimador cervical para coroas incompletas?
2. Quando o algoritmo deve recusar o assentamento?
3. O perfil de emergência deve ser elíptico e seguir todo o contorno, em vez de circular?
4. Como medir espessura e distância ao vizinho de forma robusta?
5. Quais invariantes devem bloquear uma exportação protética?

### Anatomia premium

1. Qual fornecedor entrega dentes realmente separados?
2. Quais artérias, veias e nervos estão incluídos e nomeados?
3. A licença permite aplicativo comercial, modificação e Replit?
4. O arquivo supera visualmente o BodyParts3D/Dental Scope atual?
5. Qual o custo total de integração e otimização?

### Fluxo clínico e protético

1. Quais dados mínimos devem chegar com o STL remoto?
2. Quem aprova margem, contato, oclusão e material?
3. Quais peças podem ser impressas e quais devem ser fresadas no fluxo escolhido?
4. Como versionar e refazer apenas uma lente?
5. Quais registros precisam permanecer no prontuário?

## 13. Mapa do código para auditoria

| Assunto | Arquivos |
|---|---|
| Assentamento cervical | `src/lib/implant-placement.ts` |
| Catálogo de implantes | `src/lib/implants.ts` |
| Peça do implante | `src/components/odontogram/Implant3D.tsx` |
| Assentamento no atlas | `src/components/odontogram/SeatedImplant.tsx` |
| Arcada básica | `src/components/odontogram/ArchScene.tsx` |
| Dente básico isolado | `src/components/odontogram/AnatomicTooth.tsx` |
| Coroa anatômica | `src/components/odontogram/ImplantCrown.tsx` |
| Arcada real | `src/components/odontogram/ScannedArch.tsx` |
| Dente real isolado | `src/components/odontogram/RealToothViewer.tsx` |
| Dente preenchido | `AtlasCrownFill.tsx`, `filled-tooth.ts`, `src/lib/tooth-fill.ts` |
| Contatos | `src/lib/tooth-contact.ts` |
| Identificação | `src/lib/arch-teeth.ts` |
| Coroa original | `src/lib/scan-crown.ts` |
| Lentes e STL | `src/lib/scan-restorations.ts` |
| Testes de implantes | `src/test/implant-placement.test.ts`, `src/test/implants.test.ts` |
| Testes de lentes | `src/test/scan-restorations.test.ts`, `src/test/tooth-fill.test.ts` |
| Créditos | `docs/anatomy-credits.md` |
| Detalhes das lentes | `docs/scan-restorations.md` |
| Entrada do Replit | `docs/DOCUMENTO-MESTRE.md` |

## 14. Como reproduzir

No repositório completo:

```sh
bun install
bun run lint
bun run test
```

Testes focados:

```sh
bunx vitest run src/test/implant-placement.test.ts src/test/scan-crown.test.ts src/test/scan-restorations.test.ts src/test/tooth-fill.test.ts
```

O ZIP desta auditoria reúne documentos e fontes selecionadas. Ele não substitui o clone do repositório e não contém dependências, dados privados ou credenciais.

## 15. Declaração de honestidade técnica

O que foi feito é relevante: uma base anatômica existente foi transformada em uma ferramenta interativa com dentes separados, apresentação por camadas, implantes calculados pela coroa, leitura de STL, preenchimento de dentes e exportação de lentes.

O que ainda não deve ser declarado:

- “Encaixe perfeito em todos os pacientes.”
- “Implante cirurgicamente planejado.”
- “Lente pronta para colar sem revisão.”
- “Arcada premium instalada.”
- “Impressora conectada.”
- “IA reconstruindo todo o STL em 3D.”
- “ChatGPT, Gemini ou Replit já aprovaram o código.”

A evolução correta agora é auditoria, validação com casos reais autorizados, revisão pelo dentista e protético, anatomia premium comprovada e integração de todo o ciclo pelo PaxMed.

## 16. Recomendações de programação da Lovable

### Próxima evolução do implante

1. Substituir o raio mediano único por um contorno cervical completo, possivelmente elíptico e não circular.
2. Calcular um escore de confiança com cobertura dos setores, inclinação da margem, dispersão e quantidade de superfície.
3. Recusar estimativa automática quando a coroa estiver incompleta ou a segmentação for insuficiente.
4. Testar o algoritmo com desgaste, fratura, diastema, dente terminal, sisos e coroas parciais.
5. Medir distância do implante às estruturas somente quando houver exame que realmente as represente.
6. Manter o planejamento cirúrgico em um módulo separado da apresentação visual.

### Robustez geométrica

- Criar testes com propriedades, não apenas exemplos fixos: escala, rotação e translação não devem mudar o assentamento em milímetros.
- Verificar normais, volume, auto-interseções, arestas não manifold e distância entre faces interna e externa.
- Validar toda exportação por FDI e versão.
- Guardar o mapa entre triângulos de origem e qualquer geometria derivada.
- Usar unidades físicas explícitas; nunca inferir milímetros apenas porque o arquivo “parece” correto.

### Desempenho

- Levar reconstrução e análise pesadas para Web Workers quando o tempo de bloqueio for medido.
- Manter o STL original fora de cópias desnecessárias.
- Cachear por identidade real do par de arquivos, não apenas por cores ou nome do espaço.
- Usar níveis de detalhe na anatomia premium sem perder o contorno cervical.
- Medir em aparelho físico antes de reduzir qualidade indiscriminadamente.

### Arquitetura clínica

- Separar anatomia de referência, superfície do paciente, volume DICOM, plano do dentista e fabricação.
- Dar identidade estável a cada dente, desenho, exportação e revisão.
- Registrar quem alterou e quem aprovou cada versão.
- Impedir que uma imagem pintada por IA seja usada como fonte de medidas.
- Integrar primeiro por arquivos e ordens de trabalho; automatizar equipamento somente depois de conhecer sua interface e seu processo.

### Estratégia de validação

1. Casos sintéticos para regras determinísticas.
2. Casos reais anonimizados e autorizados para variedade anatômica.
3. Revisão visual pelo dentista.
4. Revisão protética dos arquivos.
5. Fabricação de peças de estudo antes de qualquer uso clínico.
6. Registro de falhas e retorno dos casos ao conjunto de testes.
