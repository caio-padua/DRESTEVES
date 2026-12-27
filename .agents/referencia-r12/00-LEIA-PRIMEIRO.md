# REFERENCIA R12 - PACOTE COMPLETO DE CLAUDE PARA O LOVABLE (27/12/2026)

Base conferida: DRESTEVES, commit 7079daf (ja le a sua conferencia de 27/12/2026). Este pacote so acrescenta a pasta `.agents/referencia-r12`.
Nada do site muda: a pasta fica fora da compilacao e fora do lint do projeto.

## O que e

Codigo que roda, manual e gabarito de um caso inteiro: do escaneamento aos 5 STL e 5 GLB, com a orquestracao de IA.
E para voce ler, rodar, entender e reescrever no padrao do DRESTEVES. Nao e para ligar direto na tela.

## Ordem de leitura

| Ordem | Arquivo | O que ensina |
| :-- | :-- | :-- |
| 1 | `01-QUEM-FAZ-MELHOR.md` | O que fica do seu motor, o que entra do meu e o que nao usar |
| 2 | `02-ENGENHARIA.md` | Cada calculo, passo a passo, com arquivo, entrada, saida e falha conhecida |
| 3 | `03-ORQUESTRACAO-DE-IA.md` | Quem chama quem, o que cada IA recebe e devolve, dinheiro, erro e recibo |
| 4 | `04-OS-5-STL-E-5-GLB.md` | Contrato de cada arquivo e o teste que aprova |
| 5 | `separador-python/LEIA-ME.md` | O separador que voce pediu na conferencia, com codigo e medicoes |
| 6 | `passagem-manager/LEIA-ME.md` | Os 27 arquivos ensaiados para o Manager, que tambem faltavam |
| 7 | `05-MISSOES.md` | Ordem de construcao, com a prova de cada missao |

## Rodar

Na raiz do projeto:

```
npx vitest run --config .agents/referencia-r12/vitest.config.ts
npx tsx --tsconfig .agents/referencia-r12/tsconfig.json .agents/referencia-r12/scripts/caso-completo.ts --saida /tmp/caso
```

Esperado: 119 testes aprovados em cerca de 2 minutos. O segundo comando grava o caso inteiro (cerca de 60 MB) e leva perto de 1 minuto.
Compare com `gabarito/manifesto.json`. Usa so bibliotecas que o DRESTEVES ja tem.

## As quatro palavras deste pacote

| Palavra | Quer dizer |
| :-- | :-- |
| MEDIDO | Rodou e o numero saiu do arquivo reaberto |
| SIMULADO | A resposta da IA foi inventada pelo teste, a partir da resposta certa, com erro de proposito |
| ESTIMADO | Forma tipica ou completada, sem medida da pessoa |
| NAO TESTADO | Ninguem rodou |

Regra: nunca trocar uma palavra pela outra em tela, documento ou commit.

## Limites que valem para tudo

- A boca do gabarito e INVENTADA. Nao ha exame, foto, nome nem CPF aqui, e nada disso pode entrar.
- Nenhuma IA real foi chamada neste pacote. As 12 chamadas do caso sao SIMULADAS e custaram zero.
- So a arcada superior foi preparada. A inferior entra como original e como mordida.
- Folga, espessura e contato sao valores de exemplo. Os verdadeiros vem do Dr. Esteves e do protetico, por material e maquina.
- Nenhuma peca foi impressa, fresada ou provada em boca. `liberado` sai sempre `false`.
