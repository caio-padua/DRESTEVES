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
