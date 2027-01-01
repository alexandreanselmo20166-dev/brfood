-- Painel do lojista: vendas, balanço e despesas.
create table public.store_expenses (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores on delete cascade,
  day date not null,
  description text not null check (length(description) between 2 and 120),
  amount_cents int not null check (amount_cents between 1 and 100000000),
  created_at timestamptz not null default now()
);
create index on public.store_expenses (store_id, day);
alter table public.store_expenses enable row level security;
revoke all on public.store_expenses from anon, authenticated;
grant select, delete on public.store_expenses to authenticated;
grant insert (store_id, day, description, amount_cents) on public.store_expenses to authenticated;
grant all on public.store_expenses to service_role;
-- Dinheiro é assunto do dono: atendente não vê.
create policy sel on public.store_expenses for select to authenticated
  using (private.is_store_owner(store_id) or private.is_admin());
create policy ins on public.store_expenses for insert to authenticated
  with check (private.is_store_owner(store_id));
create policy del on public.store_expenses for delete to authenticated
  using (private.is_store_owner(store_id));

-- Números de um período (dias no fuso da loja). Pedido cancelado ou recusado não conta.
create function private.store_report(p_store uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare tz text;
begin
  if not (private.is_store_owner(p_store) or private.is_admin()) then
    raise exception 'não permitido' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'Período inválido.' using errcode = 'P0001';
  end if;
  select timezone into tz from public.stores where id = p_store;
  return (
    with v as (
      select o.*, (o.created_at at time zone tz)::date as day from public.orders o
      where o.store_id = p_store and o.status not in ('cancelado','recusado','aguardando_pagamento')
        and (o.created_at at time zone tz)::date between p_from and p_to)
    select jsonb_build_object(
      'orders', (select count(*) from v),
      'total', (select coalesce(sum(total_cents), 0) from v),
      'fees', (select coalesce(sum(delivery_fee_cents), 0) from v),
      'deliveries', (select count(*) from v where delivery_address is not null),
      'expenses', (select coalesce(sum(amount_cents), 0) from public.store_expenses
                    where store_id = p_store and day between p_from and p_to),
      'new_customers', (select count(*) from public.store_customers
                    where store_id = p_store and (first_order_at at time zone tz)::date between p_from and p_to),
      'days', (select jsonb_agg(jsonb_build_object('day', d::date,
                  'total', (select coalesce(sum(total_cents), 0) from v where day = d::date)) order by d)
                from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d),
      'payments', (select coalesce(jsonb_agg(x order by x.total desc), '[]') from
                    (select payment_method as method, count(*) as orders, sum(total_cents) as total from v group by 1) x),
      'products', (select coalesce(jsonb_agg(x order by x.quantity desc, x.name), '[]') from
                    (select i.name, sum(i.quantity) as quantity from public.order_items i join v on v.id = i.order_id
                     group by 1 order by 2 desc, 1 limit 5) x)));
end $$;
create function public.store_report(p_store uuid, p_from date, p_to date) returns jsonb
  language sql stable set search_path = '' as $$ select private.store_report(p_store, p_from, p_to) $$;
revoke execute on function private.store_report(uuid, date, date), public.store_report(uuid, date, date) from public, anon;
grant execute on function private.store_report(uuid, date, date), public.store_report(uuid, date, date) to authenticated;
