# Provedores: levantamento de 2026-12-30 (preliminar)

Obtido por busca na web. A documentação oficial do Asaas e do Mercado Pago NÃO pôde ser aberta neste ambiente; trate como hipótese.

| Provedor | O que apareceu | A confirmar |
|---|---|---|
| Asaas | split por walletId, fixo ou percentual, sobre valor líquido; subcontas por API | webhooks, estorno do split, KYC, tokenização, taxas |
| Mercado Pago | split 1:1 com OAuth do vendedor, `marketplace_fee`/`application_fee`; tarifa MP descontada antes da comissão | meios aceitos no split, estorno, exigência de aprovação comercial |
| Stripe Connect | Pix avulso para contas brasileiras (docs.stripe.com/payments/pix); Pix Automático indisponível para empresa no Brasil | Connect + Pix no nosso arranjo, repasse em BRL, taxas |

Fontes: https://blog.asaas.com/split-de-pagamento/ ,
https://www.mercadopago.com.br/developers/pt/docs/split-payments/split-1-1/integration-configuration/integrate-marketplace ,
https://docs.stripe.com/payments/pix

## Critérios de escolha
Split com Pix e cartão; onboarding da loja sem atrito (KYC); prazo de repasse; custo total por pedido no ticket médio; estorno de split; qualidade do sandbox e webhooks; tokenização no cliente; conta aprovável para o nosso CNPJ.
