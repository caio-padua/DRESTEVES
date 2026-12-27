# SEPARADOR DE GENGIVA E DENTES (o que gerou a "Boca 1" que voce conferiu)

Voce pediu este codigo na conferencia de 27/12/2026. Entra um STL em milimetros; sem clique, foto ou ajuste por boca. Nao usa IA.

```
pip install numpy scipy
python3 separa.py upper|lower arquivo.stl pasta
```

Sai: gengiva.stl, um STL por dente, relatorio.json e `separacao-claude.json` no seu formato `pax-separacao/1`, com um rotulo por triangulo original e o SHA-256 do STL.
Como o rotulo sai do proprio STL, some o erro de ate 0,3 mm que voce teve ao transferir pela tela.
O campo `linha` sai vazio; a linha da gengiva pode ser tirada da troca de rotulo entre triangulos vizinhos.

## Como funciona (`motor.py`)

| Passo | Funcao | O que faz |
| :-- | :-- | :-- |
| 1 | `Malha`, `limpa` | Solda, acha vizinhos, fica com o pedaco maior |
| 2 | `pose`, `arcada`, `ajusta` | Acha o lado da mordida, a frente e a curva da arcada |
| 3 | `gengiva` | Corte minimo entre dente e gengiva, atraido pelo sulco |
| 4 | `cortes`, `sulcos`, `numera` | Cortes candidatos entre dentes e a sequencia de numeros que melhor cabe nas larguras tipicas |
| 5 | `separa`, `pontas`, `falsos` | Corta, conserta pontas e devolve a gengiva o que nao e dente |
| 6 | `avalia`, `suspeitos` | Nota do resultado e lista de dentes a conferir, com motivo |

O passo 4 tenta dez jeitos de cortar e fica com a melhor nota. `roda` tenta outra frente se a nota nao for boa.

## Medicoes (dente certo = numero certo e 75% de area em comum)

| Leva | Uso | Dentes certos | Arcadas inteiras certas |
| :-- | :-- | :-- | :-- |
| 100 a 109 | achou falhas, corrigidas depois | 268 de 292 | 13 de 20 |
| 200 a 209 | achou falhas, corrigidas depois | 262 de 278 | 14 de 20 |
| 300 a 309 | calibrou o aviso | 266 de 280 | 12 de 20 |
| 400 a 409 | medicao final, sem ajuste | 266 de 292 | 12 de 20; as 8 com erro foram avisadas |

Na leva final, de cima 9 de 10 e de baixo 3 de 10. Linha a linha em `medir/medicao-final-400-a-409.txt`.

## Limites

- Uma so boca real. As outras vem de uma unica anatomia deformada no computador.
- Falha mais em incisivos de baixo encavalados e em escaneamento de baixa definicao. Tempo de 20 s a mais de 4 minutos.
- Em dente preparado e boca inventada geometrica (o caso do gabarito) ele perdeu dentes, e avisou. Nao usar ali sem revisao.
- Raiz exposta pode ser confundida com coroa.
- Com aviso, uma pessoa confere antes de seguir. Sem aviso tambem nao e aprovacao clinica.

## Pasta `medir`

`gera.py` faz bocas com resposta conhecida; `t5.py` e `t7.py` calculam o placar. Servem para LER: os caminhos apontam para pastas temporarias e a anatomia de partida nao esta aqui.
Anatomia: BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 Japan, via Dental Scope, modificada. Quem distribuir essas bocas mantem o credito e a mesma licenca. O motor nao contem essa anatomia.
