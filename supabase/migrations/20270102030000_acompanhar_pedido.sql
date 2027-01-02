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
    'reason', (select e.reason from public.order_events e where e.order_id = o.id and e.reason is not null order by e.created_at desc limit 1),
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

-- Aparelho do cliente que pediu para ser avisado quando o pedido mudar.
create table public.order_watches (
  order_id uuid not null references public.orders on delete cascade,
  -- Só os serviços de notificação dos navegadores: o servidor não chama endereço qualquer.
  endpoint text not null check (length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  -- Última etapa avisada: cada mudança avisa uma vez só.
  notified_status public.order_status not null,
  notified_at timestamptz,
  primary key (order_id, endpoint)
);
alter table public.order_watches enable row level security;
revoke all on public.order_watches from anon, authenticated;
grant all on public.order_watches to service_role;

create function private.watch_order(p_slug text, p_key uuid, p_endpoint text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select o2.* into o from public.orders o2 join public.stores s on s.id = o2.store_id
   where s.slug = p_slug and o2.idempotency_key = p_key;
  if not found or (select count(*) from public.order_watches where order_id = o.id) >= 5 then return false; end if;
  insert into public.order_watches (order_id, endpoint, notified_status) values (o.id, p_endpoint, o.status)
  on conflict do nothing;
  return true;
end $$;
create function public.watch_order(p_slug text, p_key uuid, p_endpoint text) returns boolean
  language sql set search_path = '' as $$ select private.watch_order(p_slug, p_key, p_endpoint) $$;

-- O texto do aviso: o último pedido avisado neste aparelho.
create function private.order_notice(p_endpoint text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('number', o.number, 'status', o.status, 'delivery', o.delivery_address is not null,
    'slug', s.slug, 'chave', o.idempotency_key,
    'reason', (select e.reason from public.order_events e where e.order_id = o.id and e.reason is not null order by e.created_at desc limit 1))
  from public.order_watches w join public.orders o on o.id = w.order_id join public.stores s on s.id = o.store_id
  where w.endpoint = p_endpoint
  order by w.notified_at desc nulls last limit 1
$$;
create function public.order_notice(p_endpoint text) returns jsonb
  language sql stable set search_path = '' as $$ select private.order_notice(p_endpoint) $$;
grant execute on function private.watch_order(text, uuid, text), public.watch_order(text, uuid, text),
  private.order_notice(text), public.order_notice(text) to anon, authenticated;

-- A conta do cliente abre o acompanhamento dos seus pedidos em qualquer aparelho.
create or replace function private.customer_me(p_slug text, p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', a.name, 'phone', a.phone, 'address', a.address, 'neighborhood', a.neighborhood,
    'orders', coalesce((
      select jsonb_agg(x.data order by x.created_at desc) from (
        select o.created_at, jsonb_build_object('number', o.number, 'status', o.status, 'totalCents', o.total_cents,
          'createdAt', o.created_at, 'chave', o.idempotency_key, 'delivery', o.delivery_address is not null,
          'items', (select coalesce(jsonb_agg(i.quantity || 'x ' || i.name || coalesce(' (' || i.notes || ')', '')), '[]')
                    from public.order_items i where i.order_id = o.id)) as data
        from private.customer_orders l join public.orders o on o.id = l.order_id
        where l.store_id = a.store_id and l.phone = a.phone
        order by o.created_at desc limit 10) x), '[]'))
  from private.customer_sessions t
  join private.customer_accounts a using (store_id, phone)
  join public.stores s on s.id = a.store_id
  where t.token_hash = extensions.digest(p_token, 'sha256') and t.expires_at > now() and s.slug = p_slug;
$$;
