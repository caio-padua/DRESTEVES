# Simulação de sorriso — cobrança via Replit

## Estado atual

A interface apresenta o valor calculado e informa que o PIX está em integração. Nenhuma cobrança é criada e nenhum pagamento é considerado aprovado pelo navegador. O envio atual continua sendo a prévia sem cobrança até que o endpoint do Replit seja fornecido; não existe desbloqueio por `localStorage`, botão de teste ou confirmação simulada.

## Preço calculado em 09/12/2026

Três edições de imagem concluídas no AI Gateway custaram `0,09308`, `0,071064` e `0,07452` crédito. Média: `0,0795546667` crédito.

- Multiplicador comercial solicitado: **10×**.
- Paridade usada para a tabela da IA: **1 crédito = US$ 1**.
- Câmbio público consultado em Frankfurter: **US$ 1 = R$ 5,6887**.
- Cálculo: `0,0795546667 × 10 × 5,6887 × 100`, arredondado para centavos.
- Preço apresentado: **R$ 4,53 por simulação**.

Esse preço é uma estimativa comercial baseada nas três chamadas medidas; taxas do provedor de PIX, impostos e variação cambial não foram incluídos. A tabela central fica em `src/lib/smile-pricing.ts`.

## Contrato necessário do Replit

O Replit deve criar o pagamento, identificar o recebedor confirmado pelo proprietário e confirmar o PIX no servidor. O Lovable não deve guardar dados do pagamento nem marcar uma simulação como paga por conta própria.

1. `POST <endpoint>/smile-simulations/payments` recebe `{ shade, amountCents: 453, currency: "BRL", idempotencyKey }`.
2. A resposta contém `{ paymentId, checkoutUrl, expiresAt }`; o site abre somente a URL HTTPS fornecida pelo backend.
3. O backend processa o callback do provedor de PIX e mantém o estado `pending | paid | expired | failed`.
4. `GET <endpoint>/smile-simulations/payments/{paymentId}` permite ao site acompanhar o estado sem aceitar confirmação do navegador.
5. Após `paid`, o backend emite uma autorização de uso único e curta para a simulação. A função de geração deverá validar essa autorização com o Replit antes de chamar a IA; somente então o upload é liberado.
6. Uma autorização não pode gerar duas imagens. Pagamento aprovado não deve ser substituído por uma nova cobrança ao repetir a consulta.

O endereço do Replit e a marca recebedora ainda aguardam confirmação do usuário. Não publicar como fluxo pago antes de testar criação do PIX, confirmação, expiração, repetição de callback e prevenção de reuso.
