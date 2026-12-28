# Mapa do caso · 28/12/2026

## Pedido entendido em cinco linhas

1. Registrar o que cada dente tem hoje e o que será feito.
2. Não gerar peça nem orçamento nos dentes mantidos ou sem intervenção.
3. Comparar planos, reunir ponte em um item e cobrar remoção separada da lente nova.
4. Registrar o limite que o dentista permite ao protético, com versão e data.
5. Terminar em resultado: orçamento, JSON, próximo passo e gravação privada quando o exame está aberto.

## Tela e arquivos

Rota nova: `/clinica/mapa-do-caso`. Entrada: botão **Mapa do caso** na Central de exames.

| Parte | Arquivos |
|---|---|
| Tela e arcada reaproveitada | `src/components/case-map/CaseMap.tsx`, `src/routes/clinica.mapa-do-caso.tsx`; usa o `ArchScene` existente |
| Estado, decisão, pontes, contrato e validação | `src/lib/case-map.ts` |
| Orçamento por mapa | `src/lib/case-map-quote.ts`, `treatment-quote.ts`, `treatment-catalog.ts` |
| Rascunho e versão em uso neste aparelho | `src/lib/case-map-store.ts` |
| Barra de resultado reutilizável | `src/components/ResultBar.tsx` |
| Desenho de dentes e cores | `src/components/case-map/ToothPad.tsx`, `legend.ts` |
| Resposta do paciente | `PatientToothReport.tsx`, ligação em `/avaliacao` |
| Configuração | `DesignLockSettings.tsx`, ligação em `PricingSettings.tsx`; novos preços em `CatalogPriceSettings.tsx` |
| Escopo do motor | `Odontogram.tsx`, `LensStudio.tsx`, `FitProof.tsx`, `ReviewDelivery.tsx` |
| Conferência da peça ajustada | `src/lib/limit-check.ts`, campo STL na `ReviewDelivery` |
| Entrega com mapa e trava | `review-delivery.ts`, `review-package.ts` |

Nenhuma tabela criada, nenhuma publicação ou chamada de IA paga.

## Ações e reações

- Estado atual: natural, lente, coroa, restauração, implante, ausente. Só decisões permitidas aparecem.
- Trocar todas as lentes: dentes que já têm lente recebem trocar_lente.
- Manter e completar: lentes são mantidas; dentes naturais ainda sem intervenção dentro da zona do sorriso recebem lente nova. Zona padrão 15–25 e 35–45, editável por toque.
- Decisão clínica já tomada (pilar, coroa, ortodontia) não é apagada pelo botão completar. Esse é um ajuste deliberado à carta: evita desfazer uma ponte ao comparar planos.
- Dente fora do trabalho aparece cinza e com cadeado. Trocar lente produz remoção + lente nova.
- Pônticos entre apoios viram uma ponte, com preço por elemento. Apoio pode ser pilar de ponte, implante novo ou implante com troca de coroa. Pendência indica o vizinho faltante. Implante novo em ponte não cobra outra coroa isolada.
- Comparação lado a lado de trocar todas, manter e completar, plano atual: dentes, peças e total.
- Preços novos começam em zero e aparecem como definir preço. Total parcial não apresenta esses itens como gratuitos.
- Confirmação gera versão datada e libera o próximo passo. JSON confirmado contém `pax-mapa-caso/1`.
- Com mapa confirmado, a arcada e o Estúdio não geram lentes em dentes mantidos. A Prova mostra só peças cujos dentes estão todos no plano; uma ponte não é cortada em pedaços para caber no plano. A entrega da lente fora do plano é bloqueada.
- Trava fechado/parcial/delegado por dente e aplicar a todas. Padrão por lente/coroa/ponte em Configuração.
- Pacote sem mapa continua `paxmed.veneer.review.v1`. Com mapa, `v2` acrescenta trava, limites e `mapa-do-caso.json`. Mudança da trava invalida a conferência anterior.
- STL ajustado: comparação bidirecional de vértices e centros de faces, mesma posição da arcada. Máximo e p95 em mm. Fora da tolerância bloqueia aceite e permite baixar pedido JSON de liberação ao dentista.

## Gravação e integração final

O rascunho e a versão em uso ficam neste aparelho, sem nome, CPF, senha, foto ou escaneamento no código. Quando há acesso válido ao exame, **Gravar versão no espaço privado** envia o JSON ao armazenamento privado e registra um documento na tabela de exames já existente. Abrir versão gravada relê o JSON e valida o contrato. Não há tabela nova nem ampliação das permissões.

A confirmação local não é assinatura autenticada. O sistema final deve receber:

- JSON `pax-mapa-caso/1`, versão, data, origem e confirmação;
- identidade autenticada do dentista, empresa e atendimento, derivados no servidor;
- regra de autorização, versão anterior e identificador da revisão (para rejeitar gravação concorrente);
- materiais, cores, orçamento e preços da clínica em registro comercial separado;
- mapa e trava no pacote v2, originais e ajustes com suas assinaturas;
- pedido e decisão de liberação quando o ajuste exceder o limite.

O mapa ativo no navegador não constitui isolamento entre clínicas. Em outro atendimento, abrir a versão correta do espaço privado ou iniciar Novo mapa. O Manager deve selecionar o mapa pelo atendimento autenticado, não pelo último mapa do aparelho.

## Ainda não construído / limites

| Parte | O que falta e por quê |
|---|---|
| Ajuste por região | A régua mede a peça inteira. Não prova que margem/face/contato trancados ficaram idênticos; exige identificação estável de regiões no STL |
| Desvio máximo contínuo | Máximo das amostras, não limite matemático de toda a superfície; até 40 mil vértices e 40 mil centros de faces por direção |
| Trava fechado | Identidade geométrica admite ruído técnico de 0,02 mm; não é tolerância clínica autorizada |
| Aceite do ajuste | Mensagem nesta visita e pedido JSON baixável; falta assinatura autenticada e registro no Manager |
| Protético em outra conta | Não criada uma área autenticada de laboratório nem autorização de mudança; metadados e verificação estão prontos |
| Forma/cor da lente mantida | Lista `referenceTeeth` pronta; o gerador ainda não transfere automaticamente o desenho/cor desses dentes |
| Pré-preenchimento entre aparelhos | Campo `existingDentalWork` no formulário e passagem nesta aba. A avaliação ainda não envia ao Manager; falta transporte autenticado ao atendimento correto |
| Faturamento e laboratório | Orçamento e arquivos, sem pagamento, aceite financeiro ou envio real de ordem ao laboratório |
| IA | Nenhuma chamada nova; sugestão automática de lente não implementada. Não há resultado pago inventado |
| Arcada no mapa | Reutiliza anatomia de referência existente para as decisões. A arcada do exame continua no odontograma e na prova, não é copiada para código |
| Implante/ortodontia | Só decisões no mapa, sem iniciar indicação clínica, implante sem tomografia ou tratamento ortodôntico |

MEDIDO: régua geométrica sobre os dois arquivos. SIMULADO: casos inventados dos testes. ESTIMADO: anatomia de referência e parâmetros iniciais; não são medidas clínicas. NÃO TESTADO: execução em conta real de protético e transporte entre aparelhos via Manager.

## Verificação desta rodada

- Navegador: paciente marcou 3 lentes; mapa recebeu e bloqueou até conferir; trocar todas gerou 3 remoções e 3 lentes; ponte 45–46–47 exigiu os dois apoios; decisões inválidas não apareceram; trava fechado aplicada a todas; versão 1 confirmada; download JSON recebido e relido. Caso inventado, sem dados de paciente.
- Navegador: Configuração mostrou preços de ponte/remoção e padrões de trava; tela verificada em 1280 e 390 px.
- Navegador: espaço privado de vistoria criado, JSON gravado, Novo mapa e reabertura da versão 1 confirmados. Registros de vistoria removidos depois. Não foi usado exame de paciente.
- Testes: 456 passaram, 9 pulados; 85 arquivos passaram e 4 ficaram pulados. Testes novos cobrem decisões, ponte, orçamento, referência, trava, contrato, origem paciente, desvio e pacote v1/v2.
- Lint: zero erros; um aviso existente no arquivo gerado `drizzle/schema.ts`.
- Compilação: build OK.

Nenhuma peça foi liberada para fabricação por esta rodada. Restrições cervicais anteriores continuam em vigor.

## Correção de 28/12/2026 — Mapa do caso na arcada real

Regra do dono: nada é testado em dente de modelo. Com exame privado aberto, toda tela com dentes mostra a arcada do exame; a arcada de modelo só aparece sem exame, sob o aviso "Sem exame aberto: arcada de modelo. Abra o exame para planejar na arcada real.". A regra está no `AGENTS.md` e na memória do projeto.

### O que mudou

| Item | Como ficou |
| --- | --- |
| Arcada da tela | `/clinica/mapa-do-caso` carrega as duas arcadas escaneadas do exame aberto (mesmo caminho da Prova na boca) |
| Dentes clicáveis | cada dente separado pelo motor é uma peça tocável; o toque abre o mesmo painel de estado, decisão e trava |
| Cor | a decisão pinta o dente real; fora do plano fica apagado, com cadeado na etiqueta do número |
| Enquadramento | `src/lib/case-arch.ts` calcula a distância para a arcada ocupar de 90% a 94% do quadro; vistas Frente, Arcada de cima, Arcada de baixo; giro e aproximação |
| Partida pelo exame | dente não encontrado pela separação entra como "ausente" ESTIMADO e bloqueia a confirmação até o dentista conferir; sugerido uma vez por exame |
| Bloco numerado | continua embaixo, sincronizado com a arcada real |
| Sem exame | arcada de modelo com aviso grande; o odontograma ganhou o mesmo aviso |

Arquivos: `src/lib/case-arch.ts`, `src/components/case-map/RealArchScene.tsx`, `src/components/case-map/ExamArch.tsx`, `src/lib/case-map.ts` (`startFromExam`, `confirmEstimated`), `src/components/case-map/CaseMap.tsx`, `src/components/odontogram/Odontogram.tsx`, `src/test/case-arch.test.ts`.

### Vistoria na arcada do dono (espaço privado, navegador, sem IA paga, sem publicar)

Imagens e arquivos da vistoria não entram no repositório. Todos os números abaixo são MEDIDOS na tela com o exame aberto.

| Item | Resultado |
| --- | --- |
| a) dentes clicáveis | 16 em cima e 16 embaixo; nenhuma ausência estimada; por toque direto na arcada: 16 de 16 na vista de cima, 16 de 16 na de baixo, 22 de 32 na de frente (os molares ficam atrás nessa vista) |
| b) manter e completar | lentes existentes marcadas em 11, 21 e 12 (marcação de teste); entram 17 dentes, ficam fora 15 |
| c) ponte | trecho 45-46-47: com o pôntico sozinho a tela avisou os dois apoios que faltavam; com os pilares virou um item só, "Ponte 45-46-47"; plano foi a 19 dentes. O 46 existe no escaneamento: foi marcado ausente só para o exercício |
| d) trava, gravar, reabrir | dente 13 parcial, tolerância 0,15 mm, margem e cor trancadas; versão 1 confirmada, gravada no espaço privado e reaberta em navegador limpo: arquivo idêntico, 19 dentes no plano, nenhuma ausência sugerida de novo |
| e) Estúdio de lentes | 16 dentes oferecidos para lente; 11, 21 e 12 (mantidos) não são oferecidos; lente colocada no 13 real |
| f) pacote v2 com trava | FALHOU na arcada real: 0 de 16 dentes liberados. 7 sem traçado cervical de referência (14, 13, 24, 42, 41, 31, 32), 7 com trechos cervicais pendentes ou acima de 0,25 mm (15, 22, 23, 44, 43, 33, 34), o 35 pede revisão da separação e o 25 não abriu o painel de entrega em 60 s. A trava aparece na entrega de 15 dentes, mas nenhum pacote foi gerado |
| g) conferência de limite | lente real do 13 (6.142 triângulos): o mesmo STL deu 0,000 mm, "Dentro do limite", aceite livre; a cópia deslocada 0,30 mm deu máximo 0,300 mm e p95 0,284 mm contra limite 0,150 mm, "Fora do limite", aceite bloqueado e "Pedir liberação ao dentista" |

### O que falhou ou ficou de fora

- Pacote de entrega v2 de dente real: bloqueado pela margem cervical em todos os dentes testados. A regra de bloqueio está certa; o que falta é a margem cervical do motor, a mesma pendência das vistorias de 26 e 27/12.
- A separação usada é a do motor do sistema, para o mapa e o Estúdio falarem do mesmo dente. A separação guardada de referência (R12) não foi usada aqui.
- Dente ausente não tem peça para tocar na arcada real; escolhe-se pelo bloco numerado.
- Conferência de limite por região continua de fora: mede a peça inteira.
- A versão 1 gravada no espaço privado do dono é de teste (observação no dente 13 diz isso). "Novo mapa" começa do zero.

## Adendo de 28/12/2026 — coloração por IA na arcada real

Regra do dono: a coloração é feita por IA. Na arcada do exame, a cor de gengiva, dente e cervical vem só da pintura por IA já salva no exame. A regra está no `AGENTS.md` e na memória do projeto.

### O que mudou

| Item | Como ficou |
| --- | --- |
| Origem da cor | as 7 vistas pintadas e as câmeras salvas no exame são lidas (`src/lib/painted-arch.functions.ts`, só leitura) e cada pixel pintado vota no triângulo do escaneamento que a mesma câmera viu (`src/lib/painted-tissue.ts`, mesmas regras de voto do odontograma em `tissue-projection.ts`) |
| Cobrança | nenhuma: a leitura não pinta e não lança crédito |
| Papel do código | só afina: triângulo pequeno entre pixels herda a pintura dos vizinhos (até 2 anéis); região que nenhuma vista alcançou fica sem cor, à vista |
| Faixa INCERTO | onde a pintura e a separação do motor discordam sobre gengiva ou dente, a faixa aparece em âmbar; botão "Faixa INCERTO" liga e desliga; fica ligada por padrão |
| Decisão por cima | lente, coroa, ponte, implante e ortodontia entram como tom leve e contorno sobre o dente pintado; dente fora do plano fica com a aparência pintada e cadeado na etiqueta |
| Toque | no trecho que o motor chama de gengiva e a pintura chama de dente, o toque seleciona o dente indicado pela pintura |
| Exame sem pintura | aviso "Este exame ainda não foi colorido por IA.", custo e saldo à vista, botão "Pintar 7 fotos · 10 créditos" que leva ao odontograma; a arcada aparece sem cor (cor do escaneamento), nunca em cor escolhida por código; nada dispara sozinho |
| Onde vale | Mapa do caso e Prova na boca (mesma projeção); Estúdio de lentes parte das cores do conjunto salvo, para reaproveitá-lo em vez de pintar outro |

Arquivos: `src/lib/painted-tissue.ts`, `src/lib/painted-arch.ts`, `src/lib/painted-arch.functions.ts`, `src/components/paint/`, `src/components/case-map/RealArchScene.tsx`, `src/components/case-map/ExamArch.tsx`, `src/components/fit-proof/FitScene.tsx`, `src/components/FitProof.tsx`, `src/components/odontogram/Odontogram.tsx`, `src/test/painted-tissue.test.ts`.

### Vistoria na arcada do dono — item h) (espaço privado, navegador, sem IA paga, sem publicar)

Nenhuma imagem no repositório. Números MEDIDOS na tela com o exame aberto. Conjunto salvo: Rosa claro · BL2 · 7 vistas com câmera.

| Item | Em cima | Embaixo |
| --- | --- | --- |
| Triângulos da arcada | 235.075 | 170.106 |
| Receberam voto da pintura | 192.178 (81,8%) | 135.635 (79,7%) |
| Ficaram sem voto | 42.897 | 34.471 |
| Sem voto coloridos pela vizinhança | 45.790 (inclui os de voto sem maioria) | 34.644 |
| Continuam sem cor | 7.871 | 6.001 |
| Faixa INCERTO | 46.044 triângulos · 1.034 mm² | 43.824 triângulos · 1.010 mm² |
| Dentes em que pintura e geometria discordam na cervical | 16 de 16 | 16 de 16 |

| Conferência | Resultado |
| --- | --- |
| Pintura salva carregou sem cobrança nova | sim: extrato com 15 lançamentos e soma 490 antes e depois; saldo do espaço continuou 90 |
| Mesmos números em Mapa do caso e Prova na boca | sim, idênticos |
| Estúdio de lentes no exame pintado | partiu em Rosa claro · BL2, botão "Fotos prontas", "3D pintado pelas fotos · 181.580 triângulos de dente · 13.139 cervicais" |
| Decisão por cima | lente no 11 e coroa no 13 aparecem como tom e contorno sobre o dente pintado |
| Toque no terço cervical do 21 | selecionou o 21 em 4 de 5 alturas; a mais alta caiu fora do dente |
| Exame sem pintura (o outro espaço do dono) | aviso, "colorir custa 10 créditos · saldo 100", nada disparado; arcada sem cor |

### O que falhou ou ficou de fora

- Pintura e geometria discordam em TODOS os 32 dentes, cerca de 1.000 mm² por arcada. A pintura segue o contorno real da gengiva; o corte do motor passa reto no meio da coroa. É a mesma causa das margens cervicais incompletas (0 de 20) das vistorias de 26 e 27/12, agora medida em área.
- O contorno da decisão cobre só a parte da coroa que o motor separou; o terço cervical que o motor chama de gengiva fica na faixa INCERTO, sem o contorno.
- O dono tem dois espaços privados com as mesmas 5 arcadas. A pintura com câmeras está em um; o outro, aberto nas vistorias anteriores, tem 9 fotos pintadas sem câmera, que não podem ser levadas ao 3D. Nada foi copiado entre os espaços.
- Estúdio de lentes: o aviso aparece, mas no exame sem pintura a arcada dessa tela ainda mostra a aparência antiga do odontograma. A troca completa mexe no motor de visualização do odontograma e não foi feita nesta rodada.
- Na Prova na boca, quando o caso traz a sua própria arcada preparada, essa arcada não tem pintura por triângulo e segue com cor única.
- 7.871 e 6.001 triângulos continuam sem cor: regiões que nenhuma das 7 vistas alcançou.

## Rodada da cervical de 28/12/2026 — a pintura manda na separação; cervical por voto; conferência por dente

Vistorias feitas no espaço privado do dono que já tem a pintura por IA com câmeras. Nada foi copiado entre espaços e nada foi apagado. Nenhuma IA paga, nada publicado. Nenhuma peça foi declarada validada: conferência de teste não é aval clínico.

### O que mudou no código

| Item | Como ficou |
| --- | --- |
| Quem separa gengiva de dente | com pintura salva, as marcas da pintura entram no compilador pelo caminho de faces revisadas (`src/lib/paint-separation.ts`); o motor afina e divide dente de dente |
| Salpico da pintura | ilha de um tecido menor que 1,5 mm² cercada pelo outro tecido assume o tecido em volta (`cleanSpeckle`); vale no Mapa do caso e na projeção do odontograma |
| Dente inteiro | no Mapa do caso a peça de cada dente inclui o terço cervical; contorno da decisão e toque valem nela |
| Cervical por voto | `src/lib/cervical-vote.ts`: três fontes (pintura, geometria do motor, referência R12), 96 setores por dente, concordância a até 0,25 mm; trecho concordado = referência ESTIMADO, trecho sem dupla = INCERTO em âmbar |
| Conferência | botão "Conferi a cervical deste dente" por dente, com quem e quando, guardado no mapa (`cervicalConferida`); opção "Conferência de TESTE" |
| Entrega | só dente conferido libera pacote ("Falta conferir a cervical deste dente no Mapa do caso."); limite de 0,25 mm e demais bloqueios inalterados; a conferência vai escrita em `designLock.cervicalCheck` do manifesto |
| Mapa com conferência de TESTE | não é gravado no exame: a tela diz "Mapa com conferência de TESTE · não é gravado no exame" e o botão de gravar some |
| Cache | separação e votos guardados no navegador por arquivo do exame (`src/lib/separation-cache.ts`, IndexedDB, sem tabela nova) |
| Central de exames | envio de arquivo JSON falhava (recusado pelo tipo); corrigido |
| Referência R12 no espaço pintado | gerada a partir das arcadas desse próprio espaço (16 + 16 dentes, sem avisos) e enviada pela Central como `separacao-r12-superior.json` e `separacao-r12-inferior.json`; são dois arquivos novos no espaço do dono |

### Números medidos

| Item | Resultado |
| --- | --- |
| 2 · faixa INCERTO depois da mudança, pintura contra a separação em uso | em cima 0 triângulos, 0 mm², 0 dentes; embaixo 0 triângulos, 0 mm², 0 dentes. É zero por construção: a separação em uso agora parte da pintura. Contra a geometria do motor sozinha, a discordância medida antes (cerca de 1.000 mm² por arcada, 32 de 32 dentes) continua existindo e aparece no voto abaixo |
| 2 · votos da pintura | em cima 192.178 de 235.075 triângulos com voto; embaixo 135.635 de 170.106 (iguais à medida anterior) |
| 2 · toque e contorno no terço cervical | não medido por clique; conferido só na imagem da arcada, com os dentes inteiros |
| 4a · cervical de referência completa por voto | 0 de 16 dentes (0 de 32 na boca toda) |
| 4a · referência / INCERTO por dente, em mm | 15: 6,6 / 43,6 · 14: 5,2 / 26,4 · 13: 4,3 / 29,4 · 22: 3,7 / 23,3 · 23: 3,6 / 26,6 · 24: 2,4 / 50,4 · 25: 3,3 / 34,6 · 44: 3,0 / 37,1 · 43: 2,5 / 30,2 · 42: 5,8 / 29,3 · 41: 1,5 / 24,4 · 31: 9,3 / 12,9 · 32: 7,0 / 25,3 · 33: 9,8 / 30,2 · 34: 2,4 / 54,7 · 35: 5,6 / 38,9. Soma nos 16: 76 mm de referência, 517 mm INCERTO |
| 4a · distância mediana pintura × R12 por dente | de 0,20 mm (dente 31) a 4,05 mm; mediana entre 31 dentes 1,64 mm. Melhores: 31 (0,20), 21 (0,33), 32 (0,37), 11 (0,54), 12 (0,55) |
| 4b · pacotes v2 com conferência de TESTE | 0 de 16 |
| 4c · motivo por dente | 11 dentes (14, 23, 44, 43, 42, 41, 31, 32, 33, 34 e o 24 também) têm o contato recortado contra os vizinhos, o que descarta a medida da margem: "Falta o traçado cervical de referência." · 24: além disso, "Revise a separação e a numeração FDI na arcada." · 15: 81,54 mm de 218,19 mm, desvio máximo 4,98 mm · 35: 99,70 mm de 231,40 mm, desvio máximo 3,75 mm · 13, 22 e 25: o painel de entrega não abriu em 90 s |
| 4d · abrir o Mapa do caso | primeira abertura 11,6 a 13,0 s (antes cerca de 40 s); segunda abertura, do cache, 2,6 a 4,5 s em seis medidas (meta: menos de 5 s) |
| Mapa de teste | "Versão 1" confirmada com 16 conferências de TESTE; botão de gravar no exame: 0; nada gravado no exame do dono |
| 5 · preenchimento atual (`reconstructArch`), separação do motor sem a pintura | 32 de 32 coroas fechadas e 32 de 32 dentes com raiz fechados |
| 5 · distância da coroa preenchida até a superfície escaneada | em cima mediana 0,416 mm, p95 2,674 mm; embaixo mediana 0,235 mm, p95 1,754 mm |
| 5 · pontos idênticos ao escaneamento a mais de 0,5 mm da divisa | em cima 0,2% (72 de 31.123); embaixo 0,3% (60 de 22.895). O preenchimento atual redesenha a coroa em 48 gomos; não guarda os pontos do escaneamento |
| 5 · mesma medida com a separação comandada pela pintura | não medido |

### O que falhou ou ficou de fora

- O arquivo do laboratório ainda não sai: 0 de 16. A pintura passou a mandar na separação, mas a entrega continua travada por três causas medidas: o recorte de contato descarta a medida da margem (11 dentes), a margem de referência do Estúdio tem mais que o dobro do comprimento da borda da lente (218 e 231 mm contra 82 e 100 mm) e três painéis não abriram em 90 s.
- O voto não fecha em nenhum dente dentro de 0,25 mm. As três fontes ficam a 0,2 a 4 mm umas das outras; só nos incisivos a pintura e a R12 chegam perto do limite. O limite não foi afrouxado.
- A margem que o Estúdio mede ainda é a da separação (agora comandada pela pintura), não a linha votada. A linha votada é mostrada e conferida no Mapa do caso; as duas ainda não são a mesma linha.
- A carta pediu levar o trecho INCERTO ao pincel. Não liguei o pincel: a regra registrada do dono é nunca propor pincel manual. O trecho aparece em âmbar e o dentista confere ou não.
- Quem conferiu sai como "dentista": a identidade nominal depende do acesso PaxMed.
- Prova na boca continua com a separação do motor e a cor da pintura por cima; não passou para a separação comandada pela pintura nesta rodada.
- Os comprimentos por dente (referência + INCERTO) passam do perímetro real em vários dentes: a linha da pintura ainda é irregular, mesmo depois da limpeza do salpico.
