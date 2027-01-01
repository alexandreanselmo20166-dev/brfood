begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, email_confirmed_at) values
 ('00000000-0000-0000-0000-00000000d001','dono@gestao.test', now()),
 ('00000000-0000-0000-0000-00000000d002','outro@gestao.test', now()),
 ('00000000-0000-0000-0000-00000000d003','atendente@gestao.test', now());
insert into public.stores (id, slug, name, status) values ('00000000-0000-0000-0000-00000000dd01','t-gestao','Gestão','approved');
insert into public.store_members (store_id, user_id, role) values
 ('00000000-0000-0000-0000-00000000dd01','00000000-0000-0000-0000-00000000d001','owner'),
 ('00000000-0000-0000-0000-00000000dd01','00000000-0000-0000-0000-00000000d003','staff');
insert into public.orders (store_id, status, payment_method, subtotal_cents, delivery_fee_cents, total_cents, idempotency_key, created_at) values
 ('00000000-0000-0000-0000-00000000dd01','recebido','cash',3000,500,3500,gen_random_uuid(),'2027-03-10 15:00Z'),
 ('00000000-0000-0000-0000-00000000dd01','recusado','cash',9000,0,9000,gen_random_uuid(),'2027-03-10 16:00Z'),
 ('00000000-0000-0000-0000-00000000dd01','recebido','pix',1000,0,1000,gen_random_uuid(),'2027-03-11 01:00Z');
create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role anon;
select throws_ok($$ select public.store_report('00000000-0000-0000-0000-00000000dd01','2027-03-01','2027-03-31') $$, '42501', null, 'visitante não vê vendas');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000d002');
select throws_ok($$ select public.store_report('00000000-0000-0000-0000-00000000dd01','2027-03-01','2027-03-31') $$, '42501', null, 'outra pessoa não vê');
select throws_ok($$ insert into public.store_expenses (store_id, day, description, amount_cents) values ('00000000-0000-0000-0000-00000000dd01','2027-03-10','Invasor',100) $$, '42501', null, 'nem lança despesa');
select pg_temp.como('00000000-0000-0000-0000-00000000d003');
select throws_ok($$ select public.store_report('00000000-0000-0000-0000-00000000dd01','2027-03-01','2027-03-31') $$, '42501', null, 'atendente não vê o dinheiro');

select pg_temp.como('00000000-0000-0000-0000-00000000d001');
select lives_ok($$ insert into public.store_expenses (store_id, day, description, amount_cents) values ('00000000-0000-0000-0000-00000000dd01','2027-03-10','Ingredientes',1200) $$, 'dono lança despesa');
select set_config('t.r', public.store_report('00000000-0000-0000-0000-00000000dd01','2027-03-10','2027-03-10')::text, true);
-- 01:00 UTC do dia 11 ainda é dia 10 no Brasil
select is(current_setting('t.r')::jsonb->>'orders', '2', 'recusado não conta e o fuso é o da loja');
select is(current_setting('t.r')::jsonb->>'total', '4500', 'faturamento');
select is(current_setting('t.r')::jsonb->>'fees', '500', 'taxas');
select is(current_setting('t.r')::jsonb->>'expenses', '1200', 'despesas');
select throws_ok($$ select public.store_report('00000000-0000-0000-0000-00000000dd01','2027-03-10','2027-03-01') $$, 'P0001', null, 'período invertido');
select pg_temp.como('00000000-0000-0000-0000-00000000d002');
select is((select count(*)::int from public.store_expenses), 0, 'outra pessoa não lê despesas');

select * from finish();
rollback;
