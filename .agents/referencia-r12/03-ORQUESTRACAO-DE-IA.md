# ORQUESTRACAO DE IA

Regra-mae: a IA LE, DA NOME, PROPOE e AUDITA. O calculo CORTA, FAZ A PECA e MEDE. A pessoa DECIDE.
IA nunca escreve malha, nunca move a borda e nunca libera fabricacao.

## 1. O roteiro

```
1 CALCULO   corta em retalhos e desenha 7 vistas numeradas
2 IA x3     tres provedores diferentes dao nome aos numeros, sem ver a resposta do outro
3 IA imagem pinta as 7 vistas; a cor volta ao triangulo pela mesma camera
4 CALCULO   junta votos, confere lado e ordem, separa
5 PESSOA    confere so o que ficou sem acordo e a margem; a marca fica travada
6 IA        propoe a espessura por dente, em faixa fechada
7 CALCULO   faz as pecas e mede o STL reaberto
8 IA        audita so as medidas, sem ler a justificativa de quem propos
9 PESSOA    aprova, muda ou recusa
```

Caso inteiro funcionando: `tests/apoio/caso-inventado.ts`. Leia de cima para baixo: os numeros dos comentarios sao estas etapas.
No DRESTEVES, os passos 1 e 4 podem ser o seu `compileScan`; o passo 3 voce ja tem. Entao o passo 2 vira conferente do numero de cada dente.

## 2. O que e real e o que e simulado

| Parte | Neste pacote | No seu projeto e no Manager |
| :-- | :-- | :-- |
| Tres IAs dando nome | SIMULADO, 12% de erro em cada | NAO TESTADO com IA real |
| Pintura das vistas | SIMULADO | O DRESTEVES ja chama IA de imagem paga em `scan-simulation.functions.ts` |
| Proposta e auditoria | SIMULADO | O Manager tem fluxo proprio de tres papeis: visao, projeto e auditoria |
| Reserva, contrato, recibo | MEDIDO por teste, com caixa em memoria | Falta a versao em banco |

O acerto da separacao no gabarito prova que o PROGRAMA junta votos direito. Nao prova que uma IA de verdade acerta.

## 3. Tres IAs, um voto cada: `segmentacao-tecidos/batismo.ts`

- Entrada: as 7 imagens numeradas e o texto de `pedidoDeBatismo`. Saida: `{"votos":[{"retalho":12,"nome":11}]}`.
- `nome`: 1 = gengiva, numero do dente, "misto" ou null. "Nao sei" e resposta boa.
- Mesmo provedor duas vezes e recusado. Minimo de dois; ideal, tres empresas diferentes.
- Aceita: duas iguais e nenhuma contra, ou duas contra uma quando as tres votaram. Tres nomes diferentes: vai para a pessoa.
- Depois do acordo, a geometria confere: lado do paciente e ordem na arcada. Se as tres concordarem com o lado trocado, NENHUM numero e aceito.

## 4. Uma chamada: `lib/orquestracao/executar-ia.ts`

```
pedido -> ja existe igual? -> usa o guardado, custo zero
       -> tem preco? -> reserva o pior custo -> envia
              resposta no contrato      -> CONCLUIDA, devolve o troco
              fora do contrato          -> UMA correcao, com o motivo -> CONCLUIDA ou RECUSADA
              nao processou, sem cobrar -> FALHOU, devolve tudo
              caiu depois de enviar     -> INCERTA, reserva presa, ninguem reenvia
```

| Estado | O que a tela diz | Quem resolve |
| :-- | :-- | :-- |
| bloqueada | Falta saldo, preco ou provedor | Dono |
| recusada | A resposta nao serviu duas vezes | Pessoa segue a mao |
| falhou | Servico fora do ar, sem cobranca | Tentar de novo |
| incerta | Pode ter sido cobrado | Conferir no provedor antes de tudo |

- Nunca trocar resposta que falhou por resposta inventada.
- Dado simulado fica `simulado` para sempre, inclusive reaproveitado. `encaixe/liberacao.ts` barra peca com recibo simulado.
- Identidade do pedido = hash de papel, provedor, modelo, instrucao, entrada e imagens. Mudou uma virgula, e outro pedido.

## 5. O que voce escreve no servidor

| Peca | Regra |
| :-- | :-- |
| Transporte | Uma funcao por modelo do gateway da Lovable. Chave so no servidor. Lancar `FalhaSemCobranca` SO quando houver certeza de que nao cobrou |
| Caixa | `reservar` numa operacao unica no banco (`update ... where saldo >= valor`). Ler e depois gravar deixa duas abas gastarem o mesmo saldo |
| Memoria | Tabela com a chave unica. `ocupar` = inserir com chave unica; se ja existe, devolve false |
| Recibo | Gravar tambem quando falha |
| Preco | Conferir na pagina oficial e guardar a data. Sem preco, `null`, e a chamada fica bloqueada |

Os modelos sao escolha sua no gateway. Use os vigentes e grave o nome exato no recibo.

## 6. Proposta e auditoria: `lib/orquestracao/contratos.ts`

- Contrato fechado: campo a mais, dente nao pedido ou numero fora da faixa derruba a resposta inteira.
- A auditora nunca ve a justificativa. Se visse, tenderia a concordar.
- Sem base para concluir, ela responde "Abstencao:", e isso nao conta como aprovacao.
- As instrucoes prontas estao no arquivo: `INSTRUCAO_PROJETO` e `INSTRUCAO_AUDITORIA`.

## 7. Privacidade

Para a IA vao so imagens da malha e medidas. Nunca nome, CPF, telefone, data de nascimento, numero de prontuario nem nome de arquivo do cliente.
Foto de rosto so com consentimento gravado e para o papel que precisa dela.
