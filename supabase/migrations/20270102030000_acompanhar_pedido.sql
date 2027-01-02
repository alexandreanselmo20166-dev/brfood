-- O cliente acompanha o próprio pedido com a chave que só o aparelho dele conhece.
-- Não devolve nome, telefone nem endereço.
create function private.track_order(p_slug text, p_key uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'number', o.number, 'status', o.status, 'delivery', o.delivery_address is not null,
    'total_cents', o.total_cents, 'payment_method', o.payment_method, 'created_at', o.created_at,
    'paid', o.paid_at is not null, 'refunded', o.refunded_at is not null,
    'pix_code', case when o.status = 'aguardando_pagamento' then o.pix_code end,
    'pix_key', case when o.payment_method = 'pix' and o.paid_at is null
                  and o.status not in ('aguardando_pagamento','entregue','recusado','cancelado','expirado') then s.pix_key end,
    'store', jsonb_build_object('name', s.name, 'color', s.theme_color, 'font', s.font, 'phone', s.phone),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('status', e.to_status, 'at', e.created_at) order by e.created_at), '[]')
                 from public.order_events e where e.order_id = o.id),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('quantity', i.quantity, 'name', i.name, 'notes', i.notes,
                'options', (select coalesce(jsonb_agg(x.name), '[]') from public.order_item_options x where x.order_item_id = i.id))), '[]')
                 from public.order_items i where i.order_id = o.id))
  from public.orders o join public.stores s on s.id = o.store_id
  where s.slug = p_slug and o.idempotency_key = p_key
$$;
create function public.track_order(p_slug text, p_key uuid) returns jsonb
  language sql stable set search_path = '' as $$ select private.track_order(p_slug, p_key) $$;
grant execute on function private.track_order(text, uuid), public.track_order(text, uuid) to anon, authenticated;
