---
name: delivery-domain
description: Regras de negócio do delivery (estados do pedido, carrinho com complementos, preço, área e taxa de entrega, horários, disponibilidade). Use ao modelar tabelas ou implementar carrinho, checkout, pedido, cardápio, painel do lojista ou notificações.
---
# Domínio

## Estados do pedido
`aguardando_pagamento → pago → aceito → em_preparo → pronto → saiu_para_entrega → entregue`
Saídas: `expirado` (Pix não pago), `recusado` (loja), `cancelado`. `recusado` e `cancelado` após pagamento disparam estorno.
Uma única função no banco faz transições, valida quem pode fazer cada uma e grava `order_events`. Nada de `update status` direto. Prazo para a loja aceitar, com alerta sonoro e expiração.

## Carrinho e preço
Uma loja por pedido (decisão inicial). Grupos de complementos com mín/máx. Pedido guarda snapshot de nomes e preços. Checkout revalida preço, disponibilidade, horário, área e cupom; mudou algo, avisar antes de cobrar. Criação de pedido é idempotente (duplo toque não duplica).

## Entrega
Endereço com coordenadas confirmadas no mapa. Começar com raio ou polígono por loja (PostGIS) e faixas de taxa. Horários por dia com múltiplos turnos, virada de meia-noite, exceções e botão "pausar loja". Fuso da loja explícito; datas em `timestamptz`.

## Casos de borda
Produto esgota no checkout; loja fecha com carrinho aberto; cupom estoura limite em corrida; lojista offline; conexão cai no acompanhamento (recarregar estado, não confiar só no Realtime).
