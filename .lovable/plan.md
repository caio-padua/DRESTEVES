# Parecer e plano sobre a Referência R12

Base: versão principal `bea6703`. Nada foi alterado, publicado nem enviado a IA paga. Caminhos abaixo partem de `.agents/referencia-r12/`.

## 1. O que li e o que rodei

| Item | Situação |
| :-- | :-- |
| Os 6 manuais, os dois LEIA-ME, `motor.py`, `separa.py`, `leitor.py`, `executar-ia.ts` | Lidos por inteiro |
| Resto de `lib/` (encaixe, coroa, ponte, batismo, esteira), `gera.py`, `t5.py`, `t7.py` | Não li linha a linha; só rodei os testes |
| Assinaturas do pacote (`SHA256.txt`) | MEDIDO: 110 de 110 conferem |
| Testes do pacote | MEDIDO: 119 de 119 aprovados, 141 s |
| Caso inventado completo | MEDIDO: gerou 43 STL e 5 GLB em pasta temporária; os 571 campos do manifesto saíram iguais ao gabarito |
| Os 27 arquivos de `passagem-manager/` | MEDIDO: 26 são cópia literal da nossa versão `11b62e7` (só o prefixo muda); `filled-tooth.ts` traz apenas o ajuste `fonteDeModelo` |
| "187 testes antes, 231 depois" no Manager | NÃO TESTADO por mim: depende da cópia que está no Manager |
| Separador Python nas duas arcadas reais | NÃO TESTADO: é a missão 1; o modo de plano permite ler e rodar em pasta temporária, mas isso usa o exame privado e ficou para depois da aprovação. As bibliotecas (numpy, scipy) já estão disponíveis |
| Tudo com IA | SIMULADO no pacote; nenhuma chamada real |

## 2. Onde discordo

| Arquivo e linha | Discordância |
| :-- | :-- |
| `05-MISSOES.md:12` | A vistoria mede a margem da lente contra a linha que sai da própria separação. Trocar os rótulos move a régua junto: o "0 de 20" pode virar "20 de 20" sem provar nada. Precisa de uma régua que não dependa de nenhuma das duas separações |
| `05-MISSOES.md:20-23` | Isto é cortar, preencher e cortar de novo. A ideia do dono é outra: preencher a arcada inteira primeiro e só então dividir. Ver item 4 |
| `separador-python/LEIA-ME.md:34` e `motor.py:262,265` | A "medição final" usa bocas da mesma anatomia deformada que calibrou os limites. É SIMULADO, não acerto em boca real. O próprio LEIA-ME admite na linha 40; a tabela deveria dizer |
| `motor.py:7,103,112,152` | Larguras típicas fixas, só 16 dentes permanentes, escala de 0,80 a 1,20. Dente de leite, dente a mais e dente muito pequeno ficam fora. "Sem ajuste por boca" é verdade; "serve para toda boca" não está provado |
| `motor.py:29` | O lado da mordida sai da soma das normais de uma casca aberta. Em modelo exportado com base fechada essa soma tende a zero. NÃO TESTADO |
| `separa.py:33` e `02-ENGENHARIA.md:4` | Duas convenções: no manual 1 é gengiva e 0 é sem dono; no arquivo gravado os dois viram 0. O formato precisa de uma só |
| `separa.py:36` | A data do dia entra no arquivo. A mesma entrada gera assinatura diferente amanhã, o que quebra a regra de prender a revisão à assinatura da separação (`02-ENGENHARIA.md:36`) |
| `lib/orquestracao/executar-ia.ts:81` | Resposta guardada que não passa mais no contrato lança erro em vez de devolver um estado |
| `lib/orquestracao/executar-ia.ts:84,98` | Pedido "incerto" ou servidor que cai no meio deixa a chave e a reserva presas para sempre. Falta prazo e um caminho para alguém resolver |
| `passagem-manager/LEIA-ME.md:3` | O destino `11b62e7` já ficou para trás: faltam a tela de separação e o acesso. A lista será refeita ao fim |
| `motor.py:20,127,164-166` | Linhas de até 400 caracteres e ramos mortos. Não muda o resultado, mas encarece a reescrita fiel |

Concordo com `01-QUEM-FAZ-MELHOR.md` inteiro, inclusive a correção sobre a separação, e com a ordem das dez etapas (igual à nossa).

## 3. Plano

### Passo 0 — Privacidade (primeiro)
- Trocar o CPF real de `src/test/paxmed-access.test.ts` (linhas 6, 12, 13, 17 e 18) pelo CPF inventado que `src/test/cpf.test.ts` já usa, e ajustar a máscara esperada.
- Conferido agora: nenhum outro arquivo do projeto nem da memória contém o número.
- Limite: o número continua no histórico da versão `a5ddefe`, já enviado ao GitHub. Apagar histórico não está ao meu alcance; cabe ao dono decidir se reescreve o repositório ou o mantém privado.

### Missão 1 — Separador nas duas arcadas e vistoria das 20 lentes
1. Baixar as duas arcadas do espaço privado para pasta temporária e conferir tamanho e assinatura.
2. Rodar `separa.py` duas vezes em cada arcada. Guardar tempo, avisos e nota.
3. Gravar os dois resultados no exame privado e abrir em Arcada separada.
4. Entrar com esses rótulos no nosso motor sem trocar o separador e repetir a vistoria das 20 lentes.
5. Medir com três réguas e gravar em Vistorias, com data:

| Régua | O que prova | Palavra |
| :-- | :-- | :-- |
| Lentes fechadas, quatro medidores, folga central e p95 | A peça continua encaixando (hoje 20 fechadas, 19 aprovadas, 0,05 mm) | MEDIDO |
| Margem cervical coberta, pela linha de cada separação | Só comparação entre as duas; régua circular | CONCORDÂNCIA |
| Régua independente: distância da linha de cada separação ao vale da malha, por dente (mediana e p95); parte da face de fora coberta pela lente; desnível da linha ao longo do dente | Qual linha segue o relevo, sem depender de nenhuma separação | MEDIDO |
| Distância até margem marcada pelo dentista | Acerto de verdade | NÃO TESTADO até o dentista marcar |

O que me faria desistir (e manter o separador atual):
- assinatura ou número de triângulos não bate com o exame;
- duas execuções dão rótulos diferentes;
- some algum dente que hoje existe, ou a arcada sai com aviso de rever;
- as lentes aprovadas caem abaixo de 19 de 20;
- a régua independente não melhora nos incisivos de cima;
- a arcada de baixo piora: nesse caso relato por arcada e não troco nada.

Só se passar: reescrever no nosso motor, comparar triângulo a triângulo com o Python (meta: mais de 99,9% dos triângulos iguais) e manter o separador atual como segunda opinião que aponta o dente a conferir. Se a reescrita não igualar o Python, paro e o resultado fica só como referência.

## 4. Parecer sobre a missão 2 (ideia do dono)

A ideia é boa e resolve uma causa, não um sintoma: hoje cada dente é fechado sozinho, então as paredes entre dentes são inventadas duas vezes e podem se invadir.

| Passo | O que muda |
| :-- | :-- |
| Onde entra | Em `arch-compiler.ts`, antes de `toothSegmentation` (linha 206), não depois de `reconstructArch` (linha 208) |
| Preencher | Fechar a casca da arcada inteira num sólido único, sem tocar nos triângulos escaneados |
| Dividir | Andar pela curva da arcada medindo a área da fatia do sólido. O estreitamento entre dois dentes é a divisa |
| Parede | A mesma parede serve aos dois vizinhos: invasão e fresta zero por construção |
| Gengiva | A linha cervical continua vindo do separador da missão 1 |

Como medir: sólido único fechado; distância zero entre sólido e escaneamento nas faces escaneadas; posição de cada estreitamento contra as divisas das duas separações (mm); invasão e fresta entre vizinhos; quanto de cada dente é escaneado e quanto é completado; tempo.

Limites honestos: a parede entre dentes continua ESTIMADA (o escaneamento não vê o contato); dentes muito apertados quase não estreitam, e aí a divisa precisa do sulco da superfície. NÃO TESTADO por ninguém. Desisto se o estreitamento não localizar as divisas dos molares 16/17 e 26/27 melhor que hoje.

## 5. Ordem das outras missões e de quem dependem

| Ordem | Missão | Depende de |
| :-- | :-- | :-- |
| 1 | Privacidade (passo 0) | Dono: decidir sobre o histórico |
| 2 | Missão 1 — separação | Dentista: marcar a margem em alguns dentes. Dono: mais bocas reais autorizadas |
| 3 | Missão 3 — lente nova no Estúdio | Só de mim |
| 4 | Missão 2 — preencher antes de dividir | Só de mim; dono vê o resultado |
| 5 | Missão 5 — as dez etapas | Dono: fotos para a arcada colorida e o antes e depois |
| 6 | Missão 4 — coroa e ponte | Dentista: exame com dente preparado de verdade. Protético e fabricante: espessura, área mínima de união, vão máximo |
| 7 | Missão 7 — preparo proposto | Dentista: validar com um clique; regra de quem pode desligar a chave |
| 8 | Missão 6 — orquestração de IA | Dono: sim para IA paga e limite de gasto escrito. Manager: onde o crédito mora |
| 9 | Missão 8 — pacote para o Replit | Fecha por último; o índice nasce agora e cresce a cada missão |

Em todas: o protético define folga, espessura e contato por material e máquina; nenhuma peça é liberada sem peça de prova.

## 6. Índice do `docs/PACOTE-REPLIT.md`

1. Para quem é e como usar (liberdade, ideia própria, sem parada burocrática)
2. Versão de origem e de destino, com assinaturas
3. Regras fixas: cópia literal, troca de prefixo, `fonteDeModelo`, uma separadora, uma geradora de lente, ramo próprio
4. O que é do Manager e não se mexe: layout, login, clínica, cobrança
5. Tabela de arquivos: origem, destino, ação (NOVO, SUBSTITUI, JUNTAR, NÃO MEXER), assinatura e teste
6. Bibliotecas a instalar
7. Ordem de instalação, com a prova de cada passo
8. Formatos: `pax-separacao/1`, `pax-prova/1`, manifesto das dez etapas
9. Vistorias: o que foi MEDIDO, SIMULADO, ESTIMADO e NÃO TESTADO, e em quantas bocas
10. Limites clínicos e de fabricação
11. Privacidade: o que nunca entra em código, teste ou documento
12. O que ele devolve: commit, testes, o que piorou e a ideia própria dele

## Detalhes técnicos

- Rótulos externos entram pelo parâmetro de revisão de `compileScan` ou por uma função nova que monta `faceTooth` direto; `reconstructArch`, `seatLens` e `proveFit` ficam intactos.
- A régua independente usa a concavidade por aresta da malha original e a BVH de `mesh-query.ts`.
- Vistorias reais continuam fora da suíte padrão e gravam em `src/data/engine-runs/` e no espaço privado, sem nome nem documento.
- A reescrita do separador precisa de corte mínimo (fluxo máximo), gradiente conjugado e Dijkstra em TypeScript, rodando fora da tela principal.
- Convenção única proposta para `pax-separacao/1`: 0 gengiva, 11 a 48 dente, 255 sem dono; data fora do conteúdo assinado.
- A cada missão: `docs/DOCUMENTO-MESTRE.md` atualizado, testes da regra nova, commit, sem publicação.
