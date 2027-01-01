-- Aparelhos que pediram aviso de pedido novo.
create table public.push_subscriptions (
  store_id uuid not null references public.stores on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  -- Só os serviços de notificação dos navegadores: o servidor não chama endereço qualquer.
  endpoint text not null check (length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  created_at timestamptz not null default now(),
  primary key (store_id, endpoint, user_id)
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;
create policy sel on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy ins on public.push_subscriptions for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_store_member(store_id));
create policy del on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));

-- Chaves do envio: só o servidor.
create table public.push_keys (
  id boolean primary key default true check (id),
  public_key text not null,
  private_jwk jsonb not null
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;
grant all on public.push_keys to service_role;

alter table public.orders add column notified_at timestamptz;
