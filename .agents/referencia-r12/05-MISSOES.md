# MISSOES PARA O LOVABLE

Este arquivo substitui a CARTA-AO-LOVABLE de 27/12/2026. Primeiro responda com o plano; mude codigo so depois da aprovacao do dono.
Uma missao por vez. Cada uma fecha com commit, numero antes e depois na SUA vistoria e o que piorou.

## Missao 0 - Entender e repetir
Rode os dois comandos do `00-LEIA-PRIMEIRO.md`. Diga quantos testes passaram e o que voce discorda, com arquivo e linha.

## Missao 1 - Linha cervical inteira
Hoje 0 de 20 lentes cobrem a margem toda. A sua conferencia aponta o corte reto da separacao atual como causa provavel.
1. Rode `separador-python/separa.py` nas duas arcadas do exame privado e abra o resultado em `/clinica/separacao`.
2. Repita a vistoria das 20 lentes com esses rotulos, sem trocar o motor ainda. Compare com 0 de 20.
3. So se melhorar, reescreva em TypeScript no motor. Mesma entrada, mesmos rotulos: compare triangulo a triangulo com o Python.
4. Mantenha `compileScan` atual como segunda opiniao: onde as duas discordam, apontar o dente para conferir.
Cuidado: a arcada de baixo acertou so 3 de 10 no meu ensaio.
Prova: distancia em milimetro ate uma margem revisada por dentista, por dente. Sem essa margem, escreva "concordancia", nao "acerto".

## Missao 2 - Preencher antes de dividir (ideia do dono, "cimento")
Hoje `arch-compiler.ts` corta em `toothSegmentation` e so depois preenche em `reconstructArch`.
1. Corte provisorio com o que ja existe.
2. Fechar cada dente em solido.
3. Onde dois solidos vizinhos se invadem, refazer o corte entre eles.
4. Repetir no maximo 3 voltas. Se nao assentar, manter o corte anterior e avisar.
Um preenchedor so: medir `reconstructTooth`, `tooth-fill` e `completarDente` na mesma regua e ficar com o melhor.
Prova: solidos fechados, invasao e fresta entre vizinhos, distancia ao escaneamento, tempo.
Isto e PROPOSTA. NAO TESTADO por nenhum de nos.

## Missao 3 - Lente nova na tela
Ligar `seatProven` ao Estudio de Lentes e a exportacao. O caminho antigo fica so para comparar.

## Missao 4 - Coroa e ponte
Reescrever no seu padrao, nesta ordem: `proposta.ts`, `por-dentro.ts`, `mordida.ts`, `ponte.ts`.
Prova: os testes deste pacote com os mesmos resultados e um exame com dente realmente preparado.

## Missao 5 - As dez etapas
Levar `dez-arquivos.ts` para o seu motor, com a separacao vencedora da missao 1, nas duas arcadas.
Prova: manifesto completo e o dente com implante girando fora da arcada na tela.

## Missao 6 - Orquestracao de IA
Fazer transporte, caixa e memoria no servidor. Primeiro tudo SIMULADO. IA paga so com o sim do dono e limite de gasto escrito.
Prova: os testes de `orquestracao-r12.test.ts` contra o banco, mais duas abas ao mesmo tempo.

## Missao 7 - Preparo proposto
O programa sugere, o dentista valida com um clique ou dispensa na chave. E proposta: o preparo real pede novo escaneamento.

## Missao 8 - Ordem unica para o Replit
Ponto de partida: `passagem-manager/`, ensaiado de 513c887 para 11b62e7 (187 testes antes, 231 depois). Se o motor mudar nas missoes acima, refaca a lista.
Escrever `docs/PACOTE-REPLIT.md`: origem, destino, acao (NOVO, SUBSTITUI, JUNTAR, NAO MEXER), hash e teste de cada arquivo.
Regras para ele: copiar literal; trocar so `@/` por `@/motor-dresteves/`; preservar o ajuste local `fonteDeModelo`; uma so separadora; uma so geradora de lente; nunca usar corte fixo de uma boca em outra; layout, login, clinica e cobranca sao do Manager; ramo proprio, nada em producao.

## Sempre
- Nada de exame, foto, nome, CPF, senha ou link privado em codigo, teste ou documento. Em teste, CPF inventado.
- Nao publicar. Nao chamar IA paga. Nao apagar o que funciona.
