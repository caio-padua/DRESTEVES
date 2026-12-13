# Integração PaxMind · eixo do implante, vistas e coroa exportada

Data: 13/12/2026. Base recebida e conferida: commit `7f8edd7`.

## Escopo aplicado

- Foram incorporados os 21 arquivos TypeScript/TSX do documento `PAXMIND-IMPLANTE-EIXO-VISTAS-ORIGEM.md`, com `manifold-3d` fixado em `4.0.0` pelo gerenciador do projeto.
- O eixo protético é estimado por faixas da coroa preenchida. O centro e as duas inclinações usam o mesmo referencial normalizado do dente; faltando seções suficientes ou havendo inclinação instável, o sistema usa o referencial cervical anterior.
- Arcada e dente isolado compartilham posição, altura, inclinações, diâmetro do canal, guia e ponto de saída. Os deslocamentos são editáveis em 0,1 mm e as inclinações em 1°.
- Seis escolhas anatômicas — vestibular, palatina/lingual, mesial, distal, incisal/oclusal e apical — orientam o dente e permanecem sincronizadas entre o visualizador e a ficha, inclusive por quadrante.
- A exportação subtrai da coroa o volume do encaixe e um canal reto. O cálculo acontece localmente no navegador e o STL sai em milímetros, no referencial original da arcada.
- A coroa de entrada deve ser um sólido fechado na posição original da arcada. A ferramenta do encaixe deve ser fechada, com origem na plataforma e eixo local `+Z`; sua rotação axial é informada pelo operador.
- O motor recusa entradas abertas ou inválidas, peças que não se atravessam e resultados divididos. A mensagem de malha aberta foi traduzida para orientar a correção do arquivo.
- Os dois novos contêineres usam `.pax-stack` para impedir que o estilo de botão de `.pax-well` achate seus formulários em uma linha lateral.

## Verificação desta rodada

- Análise ESLint/Oxlint: zero erros; permanece apenas o aviso conhecido do arquivo gerado vazio `drizzle/schema.ts`.
- Compilação automática do projeto: `build OK` após a última alteração.
- Testes: 216 aprovados na suíte principal e o teste do atlas executado separadamente com o GLB real do dente 11, totalizando 217 testes aprovados.
- Navegador, arcada básica: seis botões nos dois grupos, orientações e estados sincronizados.
- Navegador, exame privado existente, dente 11: ajustes de 0,1 mm e 1° produziram a mesma posição e orientação nos dois painéis; guia e ponto de saída apareceram com a coroa vazada.
- Exportação real no navegador: coroa fechada sintética de 12 triângulos e ferramenta cilíndrica fechada produziram download de `coroa-implante-11.stl` com 656 triângulos. O teste comprova o fluxo e o cálculo local, não valida uma coroa clínica do paciente.
- Capturas revisadas em 1280, 768 e 390 pixels; os controles permaneceram presentes e sem transbordamento horizontal. Nenhuma exceção de execução na verificação final.

## Limites e próxima fronteira

- Incrementos de 0,1 mm não significam erro clínico de 0,1 mm. A estimativa depende da superfície disponível e precisa de comparação com referências independentes.
- Não houve registro de scanbody, biblioteca CAD do fabricante, tomografia, impressão física ou validação protética nesta rodada.
- O canal gerado é reto. Canal angulado exige geometria e eixo específicos do componente.
- Nenhuma rota, tabela ou armazenamento novo foi criado. Geração e exportação continuam transitórias na sessão do navegador.
- O anexo `PAXMIND-IMPLANTE-EIXO-VISTAS-ORIGEM.md` contém a proposta de API para o Replit: casos, envios retomáveis, versões imutáveis de lentes, séries DICOM e alinhamento explícito. Essa proposta não está conectada nem representa rotas já existentes; referências ao repositório externo não foram revalidadas nesta rodada.
