# Comparação das versões do Claude 3D Build na arcada real · 27/12/2026

Arcada real do espaço privado de exames (superior 235.075 triângulos, inferior 170.106). Código Lovable na revisão `daf0cab`.
Registro: `src/data/engine-comparisons/2026-12-27-r7-r8-r9.json` · tela `/clinica/vistorias`.

## Como foi rodado

1. O motor Lovable (`compileScan`) separou os dentes e numerou cada triângulo do STL.
2. Essa separação entrou como rótulo por face no código do Claude 3D Build (pacotes R7.1, R8 e R9), sem alteração no código dele.
3. Cada lente foi medida duas vezes: pela prova de encaixe do próprio pacote e por uma régua independente (distância da face interna aos triângulos originais do escaneamento).
4. Perfil e receita: exemplo de bancada do pacote (folga 0,05 mm; 0,3 / 0,5 / 0,6 mm), sem aval clínico.

Recebidos: R7.1, R8 e R9. **R10 e R11 não chegaram como código nem como tela**; só o documento que descreve as telas.

## Lentes · 20 dentes (15 a 25 e 35 a 45)

| Versão | O que é | Construídas | Seguem o esmalte até 0,25 mm | Espaço de cimento medido | Prova de encaixe |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Lovable (26/12) | lente gerada da coroa preenchida | 20 de 20 | 0 de 20 | 0 de 20 | não tem |
| R7.1 | lente colada no dente, sem dobra | 16 de 20 | 16 de 20 | 0 de 20 (0,00 mm) | não tem |
| R8 | lente com espaço para o cimento | 13 de 20 | 13 de 20 | 12 de 20 (0,05 mm) | 12 encaixam, 1 não encaixa |
| R9 | R8 + gancho de 0,8 mm (12 incisivos e caninos) | 11 de 12 | 11 de 12 | 11 de 12 (0,05 mm) | 10 encaixam, 1 não encaixa |

- R8, régua independente: valor central 0,05 mm em todas as construídas; 95% dos pontos até 0,055 mm; pior ponto 0,085 mm.
- R8 não construiu 7: 12, 15, 21 e 32 ("furo no dente na vista de entrada"), 24 e 44 ("parede do dente na frente da lente"), 34 (lente 1,8 mm mais grossa sobre um sulco). O 35 foi construído e não encaixa (desliza 1 mm).
- R9: gancho feito de 0,03 a 0,79 mm para 0,8 mm pedidos. O 11 não encaixa (5% do miolo sem espaço de cimento); o 43 não foi construído. Com gancho, 12, 21 e 32 foram construídos.
- Em 30 de 32 lentes das versões R8 e R9 a linha planejada encosta na gengiva ou no vizinho em 1 a 12 pontos. A linha precisa de revisão do protético.
- Modelo de prova (R8): gerado para 11, 13, 31, 41 e 43; a lente entra 0,000 mm no modelo.
- Nenhum par de lentes vizinhas se toca.

## Separação do R7.1 sozinha (um ponto por dente, sem fotos pintadas)

| Arcada | Dentes | Área de dente R7.1 | Área de dente Lovable | Concorda em dente ou gengiva |
| :-- | :-- | :-- | :-- | :-- |
| Superior | 16 | 5.788 mm² | 2.765 mm² | 47,8% |
| Inferior | 16 | 3.851 mm² | 1.901 mm² | 49,4% |

Sem as fotos pintadas, o R7.1 pinta como dente o dobro da área: a gengiva entra no dente. Nenhuma das 32 linhas cervicais do pacote fechou sobre a separação Lovable. A pintura por fotos não foi rodada (chamada paga).

## Retalhos do R8

883 retalhos na superior e 612 na inferior, área central de 5 mm². 8,2% e 10,7% da área cai em retalho que mistura dono; 80 e 69 retalhos pegam dois dentes.

## Coroa do R9 copiada do outro lado

O dente foi apagado só no rótulo e a coroa proposta foi comparada com o dente real.

| Dente | Copiado de | Parte copiada | Largura mudou | Metade | 95% | Situação |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 21 | 11 | 65% | −5,8% | 0,19 mm | 0,36 mm | para ajuste |
| 14 | 24 | 57% | −17,9% | 0,19 mm | 0,55 mm | rever |
| 26 | 16 | 44% | +9,6% | 0,56 mm | 1,27 mm | para ajuste |
| 41 | 31 | 66% | −13,0% | 0,13 mm | 0,43 mm | para ajuste |
| 34 | 44 | 53% | +2,8% | 0,47 mm | 1,31 mm | para ajuste |
| 36 | 46 | 53% | −9,8% | 0,36 mm | 0,71 mm | para ajuste |

A coroa tem só a forma de fora; a parte de dentro não existe. O dente real continua no escaneamento, então os contatos medidos são com os vizinhos reais.

## O que aproveitar

| Peça | Decisão | Motivo medido |
| :-- | :-- | :-- |
| Lente com espaço de cimento (R8, `encaixe/assentamento.ts`) | Incorporar ao motor Lovable | 0,05 mm do esmalte real, contra 0,12 a 0,50 mm da lente atual |
| Prova de encaixe em quatro medidas (R8) | Incorporar | concorda com a régua independente |
| Tela da linha com toque de 0,05 mm (R9) | Incorporar ao Estúdio de Lentes | abriu com os dentes reais; a linha pede revisão em quase todos |
| Gancho (R9) | Incorporar como opção do dentista | funcionou em 10 de 12; medida feita varia |
| Coroa copiada com "copiado × completado" (R9) | Incorporar como ponto de partida | 0,13 a 0,56 mm na parte copiada |
| Separação do R7.1 sem pintura | Não usar | metade da superfície discorda |
| Retalhos (R8) | Não usar como separador | 8 a 11% da área com dono misturado |

## Limites

- Nenhuma peça foi impressa nem provada em boca. "Encaixa" é conta de arquivo.
- Limites do perfil são exemplo do pacote; o Dr. Esteves e o protético definem os reais.
- A arcada inferior está fora do que o pacote declara ("só arcada superior"); rodou com os eixos invertidos.
- O código do pacote não entrou no repositório: rodou em pasta temporária. A incorporação exige reescrita no padrão do projeto.
- Peças, tela da linha e fotos ficam só no espaço privado do exame (`vistorias/2026-12-27/`), nunca no repositório.

## Próximo passo

Reescrever o assentamento do R8 dentro do gerador de lentes do motor (`scan-restorations.ts`), mantendo a separação Lovable, e repetir esta vistoria como régua: a meta é 20 de 20 com 0,05 mm.
