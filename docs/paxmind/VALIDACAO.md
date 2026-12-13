# Validação da rodada PaxMind

**Data:** 13/12/2026  
**Ambiente:** prévia local, Chromium por software, computador 1280 × 1800 e celular simulado 390 × 844

## 1. Testes automatizados

| Verificação | Resultado |
|---|---|
| Arquivos de teste | 35 aprovados |
| Testes | 185 aprovados |
| ESLint | Sem erros |
| Oxlint | Sem erros; um aviso conhecido no arquivo gerado vazio de esquema |
| Compilação e tipos pela plataforma | Resultado mais recente antes deste documento: `build OK` |
| `git diff --check` | Sem problemas de formatação |

### Novos testes de assentamento

Arquivo: `src/test/implant-placement.test.ts`.

- Posterior superior 16: plataforma 2 mm abaixo do contorno cervical.
- Posterior inferior 46: mesma regra na direção oposta.
- Escala do atlas: conversão correta da profundidade em unidades do modelo.
- Coroa insuficiente: não inventa assentamento.

### Novos testes de integridade da lente

Arquivo: `src/test/scan-restorations.test.ts`.

- Remoção de aleta com mais de duas faces na mesma aresta.
- Separação de dois leques ligados por um vértice não manifold, preservando a ponte entre eles.
- Todas as arestas da casca fechada continuam obrigadas a ter exatamente duas faces.

Os casos sintéticos usam pontos fora dos limites exatos dos setores para evitar ambiguidade de ponto flutuante. Uma falha inicial do novo caso revelou essa ambiguidade no fixture; o caso foi corrigido sem enfraquecer a regra de negócio.

## 2. Escopo da verificação no navegador

A verificação usa o espaço privado já autorizado, sem imprimir ou copiar seu token.

| Item | Resultado desta rodada |
|---|---|
| Abrir o STL privado em 3D | Confirmado antes da auditoria dos controles |
| Selecionar posterior real 16 | Confirmado |
| Colocar implante no 16 | Confirmado pelo estado, controle de remoção e captura revisada na direção do osso superior |
| Posterior real 46 | Aprovado no navegador; implante orientado ao osso inferior, sem a inclinação lateral anterior |
| Coroa vazada na arcada real | Capturas do 16 e 46 revisadas; coroa original translúcida e implante visível |
| Só implante no painel | Captura do 46 revisada; coroa removida e fixture/conexão preservados |
| Lente 11 e download | STL novo com 10.812 triângulos e zero arestas com uso diferente de duas faces; dente permanece selecionado |
| Canal / Polpa e canais | Os dois controles refletem e alteram o mesmo estado nas duas direções |
| Celular | 390 × 844 sem transbordamento após permitir a quebra de linha do cabeçalho |
| Implantes básicos 16 e 46 | Capturas revisadas somente após o carregamento do 3D; coroa, perfil cervical e corpo do implante visíveis |

## 3. Falhas de roteiro e distinção de falhas do produto

Durante a automação:

- O primeiro roteiro desmarcou o dente porque ele já vinha selecionado pelo endereço; o endereço inicial foi retirado.
- A primeira conferência procurava o número do dente no título, mas o número fica no controle ao lado; o localizador foi corrigido.
- O nome “Implante” existe no menu e na ficha de achados; o clique foi limitado ao painel da arcada.
- A foto pintada precisa ser substituída por “Ver 3D” antes da inspeção visual do implante.

Essas falhas de roteiro não são apresentadas como defeitos corrigidos do produto.

### Falha visual real encontrada

As primeiras capturas do 16 e 46 mostraram que aplicar ao STL aberto o estimador de margem do atlas fechado podia inclinar o implante e abrir um perfil de emergência excessivo. O teste de estado havia passado, mas a imagem reprovou o resultado.

A implementação foi alterada na fonte: no STL, o implante agora usa o referencial cervical reconstruído do dente, com centro, eixo e raio dessa reconstrução. A coroa original continua intacta. As novas capturas do 16 e 46 foram revisadas: a inclinação lateral e o grande leque desapareceram; o colar acompanha a referência cervical e o corpo segue na direção do osso da arcada correspondente. Isso comprova a correção visual nestes dois casos, não validação clínica universal.

### Falhas geométricas e de interação da lente

O primeiro STL desta rodada apresentou 33 arestas com quatro ou seis faces. Remover aletas por excesso de faces foi necessário e recebeu teste, mas não bastou no caso real. A inspeção dos triângulos mostrou leques distintos reunidos em um mesmo vértice; a separação desses leques antes do fechamento eliminou as 33 irregularidades no novo arquivo, sem alterar o STL original.

Escolher a lente do dente já selecionado também fechava seu painel. A seleção agora permanece aberta. A primeira captura básica foi descartada porque mostrava “Preparando 3D…”; o roteiro passou a exigir canvas visível e ausência do aviso antes da fotografia. No celular, apenas o link “Tomografia” ultrapassava a largura; a quebra de linha do cabeçalho resolveu o excesso.

## 4. Evidência anterior que não foi tratada como prova nova

- Uma captura antiga da lente mostrava “Passe o mouse ou clique num dente”, portanto não comprovava visualmente a lente, embora o download tivesse ocorrido.
- A validação anterior registrou 31 dentes no espaço privado, gengiva e lentes exportadas, implante no dente real e celular sem transbordamento.
- A etapa de pintura anterior falhou por tempo de clique sob renderização por software; nenhuma cobrança ou geração paga deve ser inferida desse roteiro.

## 5. Privacidade e limites

- Nenhum STL, DICOM, imagem privada ou token entra no pacote de auditoria.
- As duas capturas públicas anexadas ao pacote mostram somente os implantes 16 e 46 da arcada básica.
- Chromium por software não comprova aparência final, desempenho ou precisão em GPU e aparelho físico.
- Testes de estado e geometria não substituem revisão visual, clínica e protética.
- Nenhuma impressora, fresadora ou cimentação foi testada.
- ChatGPT, Gemini e Replit ainda não auditaram este material; o pacote solicita essa auditoria.
