# Vistoria da base · 26/12/2026

Antes dos 5 STL + 5 GLB: o motor do DRESTEVES rodou inteiro no escaneamento real do Dr. Caio (uso autorizado por ele; os arquivos não ficam no repositório).

Como repetir: `PAXMIND_SCAN_DIR=<pasta com upper.stl e lower.stl> PAXMIND_VISTORIA_OUT=<saida.json> bunx vitest run src/test/vistoria-arcada-real.test.ts`

## O que a vistoria confere

| Analogia | Conferência | Reprova quando |
|---|---|---|
| Encanamento | gengiva + sem identificação + dentes + descartados = triângulos do arquivo; nenhum triângulo em duas partes | um triângulo some ou duplica |
| Fiação | os rótulos devolvidos têm o tamanho do arquivo original | o índice aponta para o arquivo limpo |
| Energia | todo dente reconstruído é sólido fechado (0 bordas abertas) com volume positivo | sobra casca aberta |

## Resultado

| Item | Superior | Inferior |
|---|---|---|
| Triângulos do arquivo | 235.075 | 170.106 |
| Descartados | 0 | 0 |
| Gengiva | 107.055 | 79.577 |
| Sem identificação | 10.729 | 2.427 |
| Em dentes | 117.291 | 88.102 |
| Dentes separados | 15 (18 a 11, 21 a 27) | 16 (31 a 38, 41 a 48) |
| Sólidos fechados | 15 de 15 | 16 de 16 |
| Assento de implante | 15 de 15 | 16 de 16 |
| Nota da auditoria | 91, aprovada | 100, com pendência no 35 |
| Tempo do motor | 2,1 s | 0,9 s |

As somas fecham nas duas arcadas. A tabela por dente (triângulos e volume) fica com a Lovable como gabarito e não é publicada aqui: serve para conferir quem disser que rodou.

## Pendências que a vistoria mostrou

- 35: a inspeção pede revisão da separação.
- 11 recebeu 7.673 triângulos e o 21, 4.976; 12 e 22 têm volumes diferentes. A divisa entre os incisivos superiores precisa de conferência visual.
- 28 não foi encontrado e também não aparece na lista de ausentes.
- 10.729 triângulos da superior ficaram sem identificação (4,6%).
- A numeração assume o lado do paciente pela orientação do arquivo; a vistoria não prova direita e esquerda.
- Volume é do dente completo, com raiz inferida pela anatomia, não medida.
- A vistoria roda o motor sem tela e sem fotos. A cor, as fotos e o clique na arcada não foram conferidos nesta rodada.

## Comparação com o Protocolo-Manager

Pelo relato do Replit (não reexecutado aqui): 16 dentes separados e 5 blocos unidos nas duas arcadas, sem preenchimento do interior. O motor daqui separa 31 e fecha os 31. Por isso a ordem é: o Replit roda este motor antes de escrever outro.


## Correção de 26/12/2026 (após a entrega `c0a108cf` do Manager)

A vistoria conferiu que as contas fecham; não conferiu se o número de cada dente está certo. Medindo o centro de cada parte na arcada superior: 12 em x = −9,91 mm, 11 em −2,15 mm, e o dente chamado 21 em +11,17 mm — espelho do 12, não do 11. Do 21 ao 27, cada dente está uma casa adiante; o incisivo central esquerdo verdadeiro não foi separado e o 28 dado como ausente existe. A auditoria (nota 91) aprovou mesmo assim. A arcada inferior não mostra esse deslocamento (41 em −1,68 mm, 31 em +3,16 mm); o 35 segue pendente.

Sólido fechado e soma correta não provam numeração correta. A base só é liberada depois de o identificador conferir simetria e forma.

## Atualização — numeração corrigida e mapa de acidentes

Os números acima são da primeira vistoria. Depois da correção da numeração (`arch-teeth.ts`) e do mapa de acidentes (`tooth-landmarks.ts`), a mesma vistoria no mesmo escaneamento deu:

| | Superior | Inferior |
|---|---|---|
| Dentes | 16 (18 a 11, 21 a 28) | 16 |
| Sólidos fechados | 16 de 16 | 16 de 16 |
| Sem identificação | 5.970 | 2.427 |
| Nota | 99, aprovada | 100, pendência no 35 |
| Forma confere com o número | 14 de 14 | 14 de 14 |

- A divisa 11/21 foi resolvida: os centrais medem 7,5 e 7,3 mm e o 28 passou a ser encontrado.
- A conferência pela forma é independente da posição: com a numeração antiga ela acusa "Âncora discorda da numeração · 23".
- Os terceiros molares não são julgados pela forma. Os limiares de forma foram ajustados neste único escaneamento e precisam de outros pacientes para valer como regra.
- Continuam abertos: o 35, a lateralidade e a distância entre os centros do 36/37 e do 46/47 (16 a 19 mm), ainda não explicada.

## Caninos, molares e o 35 (26/12/2026, terceira rodada)

Achado visual na ponta dos caninos — medida de forma, sem diagnóstico:

| Canino | Aresta plana | Área da ponta | Saliência | Altura da coroa | Contra o espelho |
| --- | --- | --- | --- | --- | --- |
| 13 | 2,2 mm | 4,6 mm² | 0,8 mm | 8,7 mm | referência do par |
| 23 | 2,8 mm | 5,6 mm² | 0,6 mm | 7,5 mm | ponta mais plana, coroa 1,2 mm mais curta |
| 33 | 3,6 mm | 6,3 mm² | 0,3 mm | 8,0 mm | ponta mais plana, aresta 1,1 mm mais longa |
| 43 | 2,5 mm | 6,3 mm² | 0,5 mm | 8,5 mm | referência do par |

23 e 33 são antagonistas e os dois mostram a ponta mais plana que o lado direito. Limites de diferença calibrados só neste escaneamento.

Molares de baixo: o segundo molar de cada lado estava classificado como gengiva. Causa: tecido de bochecha captado na altura da coroa virava a borda vestibular de referência, e o corte lingual levava a coroa. Corrigido em `crownBuccal` (`src/lib/arch-teeth.ts`).

| Par | Antes | Depois |
| --- | --- | --- |
| 36/37 | 18,1 mm | 13,1 mm |
| 46/47 | 19,0 mm | 12,4 mm |
| 37 | lasca de 5.130 triângulos | molar de 7.078, 3 cúspides, 10,0 × 12,0 mm |
| 47 | lasca de 4.590 triângulos | molar de 7.252, 4 cúspides, 9,6 × 12,0 mm |

Auditoria nova (`posteriorGaps`): a superior passa de 99 aprovada para 78 NÃO aprovada — espaço sem dono entre 16/17 (16,4 mm entre centros) e 26/27 (14,5 mm). Aberto.

35: topo da coroa cerca de 2 mm abaixo do 34 e do 36, coroa de 4,7 mm de altura e um fragmento solto junto ao 36. Segue marcado para revisão; a causa (dente mais baixo, fraturado ou captação incompleta) é do dentista.

Estado: superior 16 dentes, 16 sólidos fechados, 6.277 triângulos sem identificação, nota 78 não aprovada. Inferior 16 dentes, 16 sólidos fechados, 2.174 sem identificação, nota 100 com pendência no 35. Forma confere em 28 de 28.

