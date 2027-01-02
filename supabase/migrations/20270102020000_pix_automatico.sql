-- Pix automático: cada loja conecta a própria conta do Mercado Pago e recebe direto.
create table public.payment_accounts (
  store_id uuid primary key references public.stores on delete cascade,
  mp_user_id text not null,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  connected_at timestamptz not null default now()
);
-- Pedido de conexão em andamento: amarra a volta do Mercado Pago à loja certa.
create table public.payment_states (
  state uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.payment_accounts enable row level security;
alter table public.payment_states enable row level security;
revoke all on public.payment_accounts, public.payment_states from anon, authenticated;
grant all on public.payment_accounts, public.payment_states to service_role;

-- Só o servidor muda (ninguém mais recebe permissão de gravar nesta coluna).
alter table public.stores add column pix_auto boolean not null default false;
alter table public.orders
  add column mp_payment_id text, add column pix_code text,
  add column paid_at timestamptz, add column refunded_at timestamptz;

-- Com Pix automático, o pedido só chega à loja depois de pago.
create function private.await_pix() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.payment_method = 'pix' and new.status = 'recebido'
     and exists (select 1 from public.stores where id = new.store_id and pix_auto) then
    new.status := 'aguardando_pagamento';
  end if;
  return new;
end $$;
create trigger await_pix before insert on public.orders for each row execute function private.await_pix();

create function private.confirm_payment(p_order uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set status = 'recebido', paid_at = now() where id = p_order and status = 'aguardando_pagamento';
  if not found then return false; end if;
  insert into public.order_events (order_id, from_status, to_status) values (p_order, 'aguardando_pagamento', 'recebido');
  return true;
end $$;
create function public.confirm_payment(p_order uuid) returns boolean
  language sql set search_path = '' as $$ select private.confirm_payment(p_order) $$;
revoke execute on function private.confirm_payment(uuid), public.confirm_payment(uuid) from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.confirm_payment(uuid), public.confirm_payment(uuid) to service_role;
