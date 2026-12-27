# Conferência do que o Claude 3D Build afirmou · 27/12/2026

Revisão conferida: DRESTEVES `a5ddefe` · Manager `homologacao/paxmed-modelo-2b` `4de5251`.
Escaneamento: as duas arcadas do exame privado (assinaturas `f9489bf2…` de cima e `f5fa46da…` de baixo). Nenhum arquivo de paciente entrou no repositório.

## 1. O que chegou

| Arquivo | O que é | Situação |
|---|---|---|
| `arcadas.html` (enviado duas vezes, idêntico) | Tela nova "Gengiva e dentes separados", 6 bocas | Novo |
| `LEIA-ME.md` | Descrição do separador em Python | Novo |
| `Parecer do Lovable para o Replit.md` | Parecer e ordem de trabalho | Novo |
| `pacote-r11.zip`, `boca-v2.html`, `ponte-45-46-47.html` | Idênticos aos já analisados | Repetidos |
| `separa.py`, `tela.py`, `gera.py`, testes `t*.py` | Código do separador | **Não chegou** |
| Pacote ensaiado (27 arquivos, 187 → 231 testes) | Passagem para o Manager | **Não chegou** |

## 2. Afirmações conferidas

| Afirmação | Veredito | Prova |
|---|---|---|
| A "Boca 1" da tela é o escaneamento real | CONFERIDO | Coincide com o STL: mediana 0,0005 mm, 99% abaixo de 0,08 mm |
| Boca 1 separa 16 dentes de cima e 16 de baixo, sem aviso | CONFERIDO | Mesmos 32 números do motor Lovable |
| 9 e 12 segundos na boca real | NÃO CONFERIDO | Código não entregue; o motor Lovable levou 4 a 5 s |
| Levas 100 a 409 (266 de 292 dentes, 12 de 20 arcadas) | NÃO CONFERIDO | Código e bocas de ensaio não entregues |
| "De baixo 3 de 10" na leva final | Declarado por ele | Limite sério: a arcada de baixo erra 7 em 10 no ensaio dele |
| Só uma boca real; as outras vêm de uma anatomia deformada | CONFERIDO na tela | Bocas 2 a 6 trazem o crédito BodyParts3D |
| DRESTEVES: 413 testes passam, 9 pulados | CONFERIDO | Suíte em `11b62e7` |
| 20 lentes, 19 encaixam, nenhuma cobre a cervical inteira | CONFERIDO | Vistoria de 27/12/2026 |
| Simulações pagas sem conferir quem chama | CONFERIDO | Carta de monetização |
| Homologação 612 alterações à frente do principal | CONFERIDO | GitHub: 612 à frente e 3 atrás |
| Motor copiado no Manager parou em 26/12 | CONFERIDO | Último envio `4de5251`, de 26/12/2026 |
| Vários geradores de lente, lente do servidor com folga zero, corte fixo do 11 e 21 | CONFERIDO em parte | Corte fixo do 11 e 21 visto em `pintura-arcada.ts`; os demais não reabertos hoje |
| "DRESTEVES tem o melhor motor de dentes · manter como único separador" | **NÃO SUSTENTADO** | A separação dele, na mesma boca, cobre o dente inteiro; ver item 3 |

## 3. As duas separações na mesma boca

Medido triângulo a triângulo no escaneamento real. Critério dele: mesmo número e pelo menos 75% de área em comum.

| Arcada | Mesmo dente nas duas | Dente nas duas | Só no motor Lovable | Só no Claude 3D Build |
|---|---|---|---|---|
| De cima | 2 de 16 | 2371 mm² | 394 mm² | 723 mm² |
| De baixo | 3 de 16 | 1722 mm² | 179 mm² | 781 mm² |

O que as imagens mostram:
- Incisivos de cima: o motor Lovable corta a coroa numa linha reta no meio do dente; a dele acompanha a gengiva.
- Molares de cima: o motor Lovable divide 17/18 e 27/28 fora do sulco; a dele dá um dente por coroa. Os centros dele ficam a 9,6 e 9,1 mm; os do motor Lovable deixam o vão de 15,6 mm já apontado.
- De baixo: o motor Lovable invade a gengiva com cortes retos; a dele segue o contorno.
- Números: iguais nas duas em 30 dos 32 dentes; discordam no 17 e 18.

Leitura: nesta boca, a separação dele é visivelmente melhor que a do motor Lovable, e é a causa mais provável das lentes que não cobrem a cervical. Não há gabarito do dentista; a medida diz onde discordam, não quem está certo.

### De cima
| Dente | Motor Lovable mm² | Claude 3D Build mm² | Em comum sobre a união |
|---|---|---|---|
| 11 | 153 | 201 | 63% |
| 12 | 102 | 150 | 63% |
| 13 | 164 | 190 | 71% |
| 14 | 172 | 194 | 77% |
| 15 | 193 | 177 | 66% |
| 16 | 331 | 264 | 61% |
| 17 | 200 | 226 | 19% |
| 18 | 145 | 151 | 29% |
| 21 | 143 | 191 | 66% |
| 22 | 107 | 135 | 64% |
| 23 | 130 | 180 | 62% |
| 24 | 169 | 196 | 75% |
| 25 | 171 | 189 | 73% |
| 26 | 273 | 270 | 66% |
| 27 | 179 | 223 | 25% |
| 28 | 132 | 155 | 39% |

### De baixo
| Dente | Motor Lovable mm² | Claude 3D Build mm² | Em comum sobre a união |
|---|---|---|---|
| 31 | 107 | 83 | 77% |
| 32 | 116 | 90 | 72% |
| 33 | 132 | 149 | 64% |
| 34 | 105 | 160 | 64% |
| 35 | 58 | 114 | 44% |
| 36 | 145 | 283 | 51% |
| 37 | 152 | 240 | 43% |
| 38 | 153 | 186 | 48% |
| 41 | 95 | 79 | 79% |
| 42 | 103 | 85 | 75% |
| 43 | 119 | 126 | 64% |
| 44 | 122 | 137 | 66% |
| 45 | 81 | 123 | 63% |
| 46 | 169 | 249 | 65% |
| 47 | 138 | 231 | 49% |
| 48 | 106 | 165 | 45% |


## 4. O que foi construído

| Entrega | Onde |
|---|---|
| Tela "Gengiva e dentes separados": Números, Dentes por cor, Linha da gengiva, Separar, Frente, Mordida, Lado, De perto, avisos | `/clinica/separacao`, botão "Arcada separada" na Central de exames |
| Troca entre "Motor do sistema" e a referência, com a comparação medida ao lado | Mesma tela |
| Formato `pax-separacao/1`: um rótulo por triângulo original, preso à assinatura do STL | `src/lib/arch-split.ts`, 8 testes |
| Separação dele guardada como referência no exame privado, com data | 2 arquivos `separacao-claude-3d-build-*.json` |

## 5. Limites

- A referência veio pronta dentro da tela; o código que a gerou não foi entregue e não pôde ser rodado.
- Os rótulos dele foram transferidos ao escaneamento pelo ponto mais próximo; na divisa o erro é de até 0,3 mm.
- Uma boca real. Nada aqui prova outras arcadas.
- O motor Lovable não foi alterado nesta rodada; a lente continua sobre a separação antiga.

## 6. Ordem de trabalho proposta

1. Claude 3D Build envia `separa.py`, `tela.py`, `gera.py`, os testes e o pacote ensaiado.
2. Lovable roda o separador dele na boca real, reescreve em TypeScript dentro do motor e repete a vistoria das 20 lentes, com meta de cobrir a cervical.
3. Lovable incorpora ponte, coroa sobre preparo e o preparo proposto com um clique.
4. Lovable escreve o documento único para o Replit, arquivo por arquivo, com os testes.
5. Replit copia, roda os testes e liga às telas do Manager, na homologação.
