# Integração · coroa fechada, contatos e lentes

Data: 13/12/2026. Origem do pacote: revisão `997d49f`; mesclagem sobre a reorganização posterior dos painéis.

## Escopo incorporado

- 49 arquivos integrais do anexo: 48 arquivos TypeScript/TSX, nove deles de teste, e o documento mestre.
- Compilação da arcada por tecido e FDI em workers, preservando os índices do STL para pintura e cortes.
- Fechamento e verificação topológica da coroa, contatos curvos, superfície vestibular conectada e lentes fechadas.
- Acabamento independente de esmalte, cervical e gengiva; comparador do STL original com a composição atual.
- Instalação com retorno visual, gestos de tablet, inspeção geométrica e Ouvinte Clínico em pt-BR.
- Progresso por etapas concluídas; pseudocódigo decorativo com pausa visível e respeito a movimento reduzido.

## Mesclagem preservada

- Painel 1 mantém arcada e planejamento de lentes, implante e gengiva.
- Painel 2 mantém as seis vistas, o ajuste do implante e a exportação.
- Painel 3 permanece aberto com avaliação, achados por prioridade e marcações.
- O último dente apontado permanece no painel 2 ao sair o mouse da arcada; escolher uma vista o seleciona.
- Não há segunda grade de faces, botão Centralizar ou controle Canal sobre o dente. O achado clínico Canal permanece no painel 3.

## Verificação nesta integração

- SHA-256 conjunto dos 49 blocos conferido com o valor do anexo.
- ESLint e Oxlint: zero erros; apenas o aviso herdado do arquivo vazio `drizzle/schema.ts`.
- Vitest com o GLB real do dente 11: 52 arquivos e 257 testes aprovados, nenhum pulado.
- Compilação automática: `build OK`.
- Chromium na arcada básica e no exame privado existente: vistas sem duplicação, comando textual com dente/face/cárie/anotação/vista, 31 dentes identificados, comparador com imagens distintas, rosa da gengiva e planejamento da lente 11.
- Download real da lente 11: STL binário íntegro com 4.888 triângulos.
- 390 e 768 pixels: sem transbordamento horizontal; nenhuma exceção ou erro de console.

## Limites medidos no exame privado

- A margem estimada da lente 11 apresentou 26 de 32 amostras a até 0,25 mm e maior distância de 2,73 mm.
- Essa inspeção amostral não comprova cobertura contínua, selamento nem precisão clínica de 0,1 mm.
- A indicação “Reconstrução de referência” permanece quando o fechamento detalhado não é aproveitado.
- Não houve impressão física, validade protética, captação de áudio ambiente, conexão Gemini/Replit ou teste em tablet físico.
- O arquivo original do exame não foi alterado; planos e comandos continuam transitórios até a integração autenticada do PaxMed.
