# R11 do Claude 3D Build, banco público de escaneamentos e tela Prova na boca

Data: 27/12/2026 · Base: `bc264cd` · Autor: Lovable (DRESTEVES)

## 1. Banco público de 900 pacientes (osf.io)

| Ponto | Situação | Fonte |
| :-- | :-- | :-- |
| O que é | Teeth3DS+, 1.800 escaneamentos de mais de 900 pacientes, dentes rotulados por especialistas | página do projeto no OSF |
| Licença | CC BY-NC-ND 4.0: só pesquisa e ensino, sem uso comercial e sem obra derivada | README oficial do conjunto |
| Uso comercial | "requires a separate license"; o texto cita treinar **ou avaliar** modelos comerciais e integrar em produto | README oficial do conjunto |
| Contato de licença | contact@udini.ai | README oficial do conjunto |

Decisão: o caminho é certo (provar em muitas bocas), a porta não. "Só para medir" já é avaliação de um produto comercial e precisa da licença. Não baixar para o motor antes disso.

Ordem recomendada:
1. Escaneamentos próprios autorizados (Dr. Esteves e clínicas parceiras), com termo.
2. Pedido de licença comercial do Teeth3DS+ à Udini.
3. Variações controladas do exame já existente continuam valendo só como teste de estabilidade, não como prova em outras bocas.

## 2. O que o R11 trouxe

| Novidade | Estado no pacote | Conferido aqui |
| :-- | :-- | :-- |
| Ponte de três dentes em um sólido (`montarPonte`, `repartirVao`) | código + teste em malha inventada | peça recebida aberta sobre a arcada real |
| Coroa sobre preparo e sobre pilar (`coroaSobreApoio`) | código + teste em malha inventada | não rodado |
| Forma de antes do preparo (`proporCoroa(..., { antes })`) | código | não rodado |
| Fechar dente escaneado aberto (`completarDente`) | código | não rodado |
| União em curva que respeita a gengiva, com área medida | código; exemplo dá 17,2 mm² contra 16 pedidos | não rodado |
| Conferência da mordida parada | código | medido: ponte a 0,03 mm ou mais dos dentes de cima reais, nenhum ponto por dentro |
| Critério de parada da separação com muitas travas humanas | corrigido | não rodado |
| Tela de apresentação (encaixar, fechar a boca, linha cervical, ver por dentro, boca antes, vistas) | HTML avulso com a arcada embutida | refeita em `/clinica/prova` |

Geometria recebida × escaneamento real: mediana 0,0005 mm e 99% abaixo de 0,08 mm nas duas arcadas. A peça está no sistema de coordenadas do exame.

Ressalvas lidas no próprio pacote:
- `testes-r11.log`: a rodada completa teve 107 de 109; depois do ajuste só os dois arquivos de coroa e ponte foram repetidos (17 de 17). Os 109 juntos não foram rodados de novo.
- Tudo em malha inventada; mordida só parada; sem raio de broca; script pronto só para a arcada de cima.
- Na arcada real, o 46 foi retirado e o 45 e o 47 foram preparados no computador. Folga 0,05 mm e contato 0,02 mm são valores de exemplo.

## 3. Aproveitar × não aproveitar

| Item | Decisão | Por quê |
| :-- | :-- | :-- |
| Tela de apresentação da peça na boca | Aproveitar (feito) | resumida, vende na consulta, serve para qualquer peça |
| Formato de caso com origem de cada medida | Aproveitar (feito, `pax-prova/1`) | separa medido, estimado e valor de exemplo |
| Ponte e coroa sobre preparo | Aproveitar depois de rodar aqui | falta um escaneamento com dente realmente preparado |
| Linha da gengiva pelo relevo | Aproveitar, medindo com a nossa régua | a tela nova mostra que a nossa separação ainda pinta parte de dentes como gengiva |
| Conferência da mordida | Aproveitar | confirmada por medição independente |
| HTML com a arcada do paciente embutida | Não aproveitar | 10 MB com geometria do paciente em arquivo solto |
| Baixar o Teeth3DS+ sem licença | Não aproveitar | licença não comercial |
| Preparo feito no computador como se fosse do dentista | Não aproveitar em caso real | o preparo vem do escaneamento, não do programa |
| Valores de exemplo como parâmetro clínico | Não aproveitar | folga, espessura e contato vêm do protético e do dentista |

## 4. Tela Prova na boca (`/clinica/prova`)

| Peça | Onde |
| :-- | :-- |
| Regras do caso, corte e vistas | `src/lib/fit-case.ts` (testado em `src/test/fit-case.test.ts`) |
| Boca 3D | `src/components/fit-proof/FitScene.tsx` |
| Tela e controles | `src/components/FitProof.tsx` |
| Entrada | botão "Prova na boca" na Central de exames |

Como funciona:
- A boca é o escaneamento real do exame privado, separado pelo nosso motor (`compileScan`); gesso cinza enquanto separa, dente e gengiva depois.
- O caso é um arquivo `prova-*.glb` guardado no exame: peças, arcada derivada (quando houver preparo), linhas cervicais, medidas com origem e limites.
- Controles: Encaixar a peça (0 a 13 mm pela direção de entrada), Fechar a boca, Linha cervical, Ver por dentro, Boca antes, vistas Bochecha, Língua, Mordida e Arcada.
- Vários casos no mesmo exame; em caso com várias peças, escolhe-se a peça em foco.

Casos gravados no exame em 27/12/2026 (`vistorias/2026-12-27/prova-na-boca/`):

| Caso | Origem | Peças |
| :-- | :-- | :-- |
| Ponte 45-46-47 | Claude 3D Build · R11 | 1 ponte, 2 preparos, arcada inferior derivada, 2 linhas cervicais |
| 20 lentes | Lovable · motor `840902c` | 20 lentes; direção de entrada lida da peça (estimada) |

Conferência no navegador (PASS): arcadas separadas, ponte encaixa pelo botão e pelo controle de altura, boca fecha, corte mostra preparo e peça, boca antes, 20 lentes com corte por dente. Seis fotografias no exame.

Limites desta entrega:
- A separação dente × gengiva do nosso motor não foi alterada; em "Boca antes" e na arcada de cima aparecem trechos de dente em rosa.
- O arquivo do caso é montado fora da tela; a Central de exames ainda não recebe `.glb` pelo botão de envio.
- Nenhuma peça liberada para fabricação. Testes do R11 não rodados aqui.
- Sem cobrança ligada a esta tela.
