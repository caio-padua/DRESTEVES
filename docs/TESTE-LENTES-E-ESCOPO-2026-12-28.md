# Lentes e escopo do mapa · 28/12/2026

## Objetivo

Conferir, na prévia, a colocação e a remoção de lentes sobre os STL privados das duas arcadas. As decisões de teste são transitórias e não constituem prescrição clínica: lentes novas em 11 e 31; lentes mantidas em 21 e 41.

Nenhum exame, imagem da arcada, nome, documento pessoal ou credencial integra este registro ou o teste de regressão.

## Regressão determinística · SIMULADO

`src/test/case-map.test.ts` confere explicitamente:

- `teethInPlan` retorna apenas 11 e 31.
- 21 e 41 permanecem como referência, sem autorização para receber nova lente.
- O orçamento contém somente 11 e 31.

Suíte completa: **457 testes passaram, 9 pulados**. Os testes reais que exigem arquivos externos não são contabilizados como executados nessa suíte. Lint: zero erros; um aviso preexistente no arquivo gerado `drizzle/schema.ts`.

## Navegador · execução interativa

Na primeira execução com acesso autorizado ao exame privado, os dois STL reais carregaram e a tela identificou 32 dentes.

- PASS: mapa confirmado somente com 11 e 31 na lista de trabalho; 21 e 41 marcados como mantidos.
- PASS: 21 e 41 não aparecem nos controles de lentes elegíveis.
- PASS: colocar e remover lente 11; o botão alterna entre selecionado e não selecionado e a linha da lente sai da tabela.
- PASS: colocar e remover lente 31, com a mesma conferência.
- PASS: criação em lote oferece apenas duas lentes, nos dentes do plano.

Quatro capturas temporárias da arcada foram examinadas; nenhuma foi copiada para o repositório. As decisões usadas são de teste e não descrevem o estado clínico real desses dentes.

A primeira execução falhou no passo adicional do orçamento porque o roteiro omitiu a ação existente **Importar plano 3D**. A tela mostrava **Plano 3D mudou · reimporte**. O roteiro foi corrigido para executar essa ação, sem mudar o funcionamento da tela.

**Repetição completa: PASS, código de saída 0, duração 47 segundos.** Todos os passos acima foram repetidos com sucesso. Após importar o plano 3D, o orçamento apresentou lentes somente em 11 e 31; os campos de material para 21 e 41 não existiam. Nenhum erro de página foi registrado.

As lentes novas são peças 3D sobrepostas ao escaneamento, não a retirada de restaurações físicas. O mapa foi confirmado apenas no navegador isolado da conferência; não foi gravado como novo mapa no exame privado. Nenhuma chamada de IA paga nem publicação foi realizada.

## Limites

Esta rodada não mede adaptação cervical, segurança clínica ou liberação para fabricação. Não autoriza cobrança, publicação nem substituição do plano clínico gravado no exame.