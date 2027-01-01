---
name: marketplace-payments
description: Pagamentos do marketplace (split plataforma/loja, Pix, cartão, webhooks, estornos, conciliação, repasses). Use SEMPRE que o trabalho tocar em checkout, preço cobrado, cupom, comissão, pedido pago, cancelamento, reembolso ou integração com Asaas, Mercado Pago ou Stripe.
---
# Pagamentos de marketplace

Provedor: AINDA NÃO DECIDIDO. Antes de decidir ou integrar, leia `references/provedores.md` e confirme na documentação oficial. Nunca afirme taxa, prazo ou recurso de memória.

## Invariantes
- Dinheiro em centavos (inteiro), moeda BRL. Comissão em basis points; regra de arredondamento única e testada.
- O servidor recalcula itens, adicionais, frete, cupom e comissão a partir do banco. Valor vindo do navegador é ignorado.
- O split é feito pelo provedor. A plataforma não recebe o valor cheio para repassar depois (risco regulatório e fiscal; validar com jurídico/contador).
- Dados de cartão nunca passam pelo nosso servidor: usar checkout hospedado ou tokenização no cliente do provedor.
- Pedido só vai para a loja depois de confirmação verificada no servidor.
- Cada pedido guarda uma cópia imutável de preços, comissão e taxas do momento.

## Webhooks
1. Validar autenticidade (assinatura ou token) antes de qualquer efeito.
2. Gravar em `payment_events` com `unique (provider, event_id)`; duplicado responde 200 sem efeito.
3. Responder rápido e processar de forma assíncrona (Queue).
4. Tratar o payload como aviso: consultar o pagamento na API do provedor.
5. Transições de estado monotônicas: evento atrasado não regride pedido.
Toda chamada que cria cobrança ou estorno leva chave de idempotência.

## Estornos
Definir por caso quem paga (loja recusou, cliente cancelou antes/depois do preparo, não entregue) e o que acontece com comissão, cupom e taxa do provedor. Prever saldo insuficiente da loja e chargeback. Registrar em livro-razão append-only; nunca editar lançamento.

## Conciliação
Job diário compara provedor x livro-razão por pagamento, split, taxa e estorno. Divergência gera alerta e fila no admin; não corrigir em silêncio.

## Testes mínimos
Webhook duplicado; fora de ordem; assinatura inválida; Pix expirado; pagamento depois do cancelamento; estorno total e parcial; soma das partes = total em centavos. Tudo em sandbox.
