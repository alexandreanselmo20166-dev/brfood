# Padrões de SQL

```sql
create schema if not exists private;

create or replace function private.is_store_member(p_store uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_members m
    where m.store_id = p_store and m.user_id = (select auth.uid()));
$$;
revoke execute on function private.is_store_member(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_store_member(uuid) to authenticated;

alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
create index on public.products (store_id);

create policy "membro atualiza produto" on public.products for update to authenticated
  using (private.is_store_member(store_id))
  with check (private.is_store_member(store_id));
```

## Teste pgTAP
```sql
begin;
select plan(1);
-- seed: loja A, loja B, lojista de A, produto de B
set local role authenticated;
set local request.jwt.claims = '{"sub":"<uuid-lojista-A>","role":"authenticated"}';
select is_empty(
  $$ update public.products set price_cents = 1 where id = '<produto-B>' returning 1 $$,
  'lojista A não altera produto da loja B');
select * from finish();
rollback;
```
