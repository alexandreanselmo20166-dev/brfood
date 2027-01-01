begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- Personagens: c1/c2 clientes, la/lb donos das lojas A e B, st atendente de A, adm admin.
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000c1','c1@t.test'), ('00000000-0000-0000-0000-0000000000c2','c2@t.test'),
 ('00000000-0000-0000-0000-00000000001a','la@t.test'), ('00000000-0000-0000-0000-00000000001b','lb@t.test'),
 ('00000000-0000-0000-0000-000000000057','st@t.test'), ('00000000-0000-0000-0000-0000000000ad','ad@t.test');
update auth.users set email_confirmed_at = now() where email like '%@%';
insert into public.lojistas select distinct lower(email) from auth.users where email is not null on conflict do nothing;
insert into private.platform_admins values ('00000000-0000-0000-0000-0000000000ad');
insert into public.stores (id, slug, name, status, created_by, location, delivery_radius_m) values
 ('a0000000-0000-0000-0000-000000000000','t-loja-a','Loja A','approved','00000000-0000-0000-0000-00000000001a','POINT(10 10)',5000),
 ('b0000000-0000-0000-0000-000000000000','t-loja-b','Loja B','draft','00000000-0000-0000-0000-00000000001b','POINT(10 10)',5000);
insert into public.store_members values ('a0000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-000000000057','staff');
insert into public.delivery_fee_tiers values ('a0000000-0000-0000-0000-000000000000',5000,700);
insert into public.menu_categories (id, store_id, name) values
 ('a1000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','Cat A'),
 ('b1000000-0000-0000-0000-000000000000','b0000000-0000-0000-0000-000000000000','Cat B');
insert into public.products (id, store_id, category_id, name, price_cents) values
 ('a2000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','Prod A',1000),
 ('b2000000-0000-0000-0000-000000000000','b0000000-0000-0000-0000-000000000000','b1000000-0000-0000-0000-000000000000','Prod B',1000);
insert into public.orders (id, customer_id, store_id, status, payment_method, subtotal_cents, delivery_fee_cents, total_cents, contact_name, delivery_address, idempotency_key) values
 ('e1000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-0000000000c1','a0000000-0000-0000-0000-000000000000','aguardando_pagamento','pix',1000,700,1700,'Cliente Um','{"rua":"x"}',gen_random_uuid()),
 ('e2000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-0000000000c1','a0000000-0000-0000-0000-000000000000','entregue','pix',1000,700,1700,'Cliente Um','{"rua":"x"}',gen_random_uuid());
insert into public.order_financials values
 ('e1000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000',1000,100),
 ('e2000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000',1000,100);
insert into public.coupons (code, type, value) values ('TESTE10','percent',10);

create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

---------------- anônimo
set local role anon;
select results_eq($$ select slug from public.stores where slug like 't-%' $$, array['t-loja-a'], 'anon vê só loja aprovada');
select is((select count(*)::int from public.products where name in ('Prod A','Prod B')), 1, 'anon vê só cardápio de loja aprovada');
select throws_ok($$ select * from public.orders $$, '42501', null, 'anon não lê pedidos');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon não lê perfis');
select throws_ok($$ select * from public.store_private $$, '42501', null, 'anon não lê dados privados de loja');
select throws_ok($$ select * from public.coupons $$, '42501', null, 'anon não lista cupons');
select throws_ok($$ select customer_id from public.reviews $$, '42501', null, 'anon não vê quem avaliou');
select throws_ok($$ insert into public.products (store_id, category_id, name, price_cents) values ('a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','x',1) $$, '42501', null, 'anon não escreve');
select results_eq($$ select slug, fee_cents from public.stores_nearby(10,10) where slug like 't-%' $$, $$ values ('t-loja-a'::text, 700) $$, 'busca por raio traz loja e taxa');
select is_empty($$ select 1 from public.stores_nearby(11,11) where slug like 't-%' $$, 'fora do raio não aparece');

---------------- cliente c2 (alheio)
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
select is_empty($$ select 1 from public.orders $$, 'cliente não vê pedido alheio');
select is_empty($$ select 1 from public.order_financials $$, 'cliente não vê comissão');
select is((select count(*)::int from public.profiles), 1, 'cliente vê só o próprio perfil');
select is_empty($$ update public.profiles set full_name='hack' where id='00000000-0000-0000-0000-0000000000c1' returning 1 $$, 'não altera perfil alheio');
select throws_ok($$ select public.transition_order('e1000000-0000-0000-0000-000000000000','cancelado') $$, '42501', null, 'não cancela pedido alheio');
select throws_ok($$ insert into public.reviews (order_id, store_id, rating) values ('e2000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000',1) $$, '42501', null, 'não avalia pedido alheio');
select throws_ok($$ insert into public.addresses (user_id, street, number, neighborhood, city, state, zip, location) values ('00000000-0000-0000-0000-0000000000c1','r','1','b','c','SP','01000000','POINT(10 10)') $$, '42501', null, 'não cria endereço em nome de outro');
select is_empty($$ select 1 from public.coupons $$, 'cliente não lista cupons');
select throws_ok($$ select private.is_admin(); insert into private.platform_admins values ('00000000-0000-0000-0000-0000000000c2') $$, '42501', null, 'não se promove a admin');

---------------- cliente c1 (dono dos pedidos)
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.orders), 2, 'vê os próprios pedidos');
select throws_ok($$ update public.orders set total_cents = 0 $$, '42501', null, 'não edita pedido');
select throws_ok($$ insert into public.orders (customer_id, store_id, payment_method, subtotal_cents, delivery_fee_cents, total_cents, idempotency_key) values (auth.uid(),'a0000000-0000-0000-0000-000000000000','pix',0,0,0,gen_random_uuid()) $$, '42501', null, 'não cria pedido direto (só pelo servidor)');
select throws_ok($$ select public.transition_order('e1000000-0000-0000-0000-000000000000','pago') $$, '42501', null, 'não marca como pago');
select lives_ok($$ insert into public.reviews (order_id, store_id, rating, comment) values ('e2000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000',5,'boa') $$, 'avalia pedido entregue');
select throws_ok($$ insert into public.reviews (order_id, store_id, rating) values ('e1000000-0000-0000-0000-000000000000','a0000000-0000-0000-0000-000000000000',5) $$, '42501', null, 'não avalia pedido não entregue');

---------------- lojista B (outra loja)
select pg_temp.como('00000000-0000-0000-0000-00000000001b');
select is_empty($$ select 1 from public.orders $$, 'lojista B não vê pedidos de A');
select is_empty($$ update public.products set price_cents=1 where store_id='a0000000-0000-0000-0000-000000000000' returning 1 $$, 'B não altera produto de A');
select is_empty($$ delete from public.menu_categories where store_id='a0000000-0000-0000-0000-000000000000' returning 1 $$, 'B não apaga categoria de A');
select throws_ok($$ insert into public.products (store_id, category_id, name, price_cents) values ('a0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','x',1) $$, '42501', null, 'B não cria produto em A');
select throws_ok($$ insert into public.products (store_id, category_id, name, price_cents) values ('b0000000-0000-0000-0000-000000000000','a1000000-0000-0000-0000-000000000000','x',1) $$, '23503', null, 'B não usa categoria de A');
select throws_ok($$ update public.products set store_id='a0000000-0000-0000-0000-000000000000' where id='b2000000-0000-0000-0000-000000000000' $$, '42501', null, 'B não move produto para A');
select throws_ok($$ insert into public.store_members (store_id, user_id) values ('a0000000-0000-0000-0000-000000000000', auth.uid()) $$, '42501', null, 'B não entra na equipe de A');
select is((select count(*)::int from public.store_private), 1, 'B vê só os próprios dados privados');
select throws_ok($$ update public.stores set status='approved' $$, '42501', null, 'loja não se autoaprova');
select throws_ok($$ update public.store_private set commission_bps=0 $$, '42501', null, 'loja não muda comissão');
select throws_ok($$ select public.review_store('b0000000-0000-0000-0000-000000000000','approved',null,0) $$, '42501', null, 'loja não usa função de admin');
select lives_ok($$ select public.submit_store('b0000000-0000-0000-0000-000000000000') $$, 'dono envia loja para análise');
select lives_ok($$ insert into public.stores (slug, name) values ('t-loja-c','Loja C') returning id $$, 'usuário cria loja em rascunho');
select is((select role::text from public.store_members m join public.stores s on s.id=m.store_id where s.slug='t-loja-c'), 'owner', 'criador vira dono');

---------------- loja A: atendente
select pg_temp.como('00000000-0000-0000-0000-000000000057');
select results_eq($$ select status::text from public.orders $$, array['entregue'], 'loja não vê pedido ainda não pago');
select is_empty($$ select 1 from public.store_private $$, 'atendente não vê CNPJ nem comissão');
select isnt_empty($$ update public.products set available=false where id='a2000000-0000-0000-0000-000000000000' returning 1 $$, 'atendente pausa produto');
select is_empty($$ delete from public.store_members where store_id='a0000000-0000-0000-0000-000000000000' returning 1 $$, 'atendente não remove equipe');

---------------- sistema confirma pagamento
reset role;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select is(public.transition_order('e1000000-0000-0000-0000-000000000000','pago')::text, 'pago', 'servidor marca pago');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000001b');
select throws_ok($$ select public.transition_order('e1000000-0000-0000-0000-000000000000','aceito') $$, '42501', null, 'B não aceita pedido de A');
select pg_temp.como('00000000-0000-0000-0000-000000000057');
select throws_ok($$ select public.transition_order('e1000000-0000-0000-0000-000000000000','entregue') $$, '42501', null, 'não pula etapas');
select lives_ok($$ select public.transition_order('e1000000-0000-0000-0000-000000000000','aceito') $$, 'loja aceita pedido pago');
select is((select count(*)::int from public.order_events where order_id='e1000000-0000-0000-0000-000000000000'), 2, 'transições registradas');

---------------- admin
select pg_temp.como('00000000-0000-0000-0000-0000000000ad');
select throws_ok($$ select public.review_store('b0000000-0000-0000-0000-000000000000','approved') $$, 'P0001', 'defina a comissão antes de aprovar', 'exige comissão');
select lives_ok($$ select public.review_store('b0000000-0000-0000-0000-000000000000','approved',null,1200) $$, 'admin aprova');
select isnt_empty($$ select 1 from public.audit_log where action='review_store' $$, 'aprovação auditada');
select is((select count(*)::int from public.orders), 2, 'admin vê pedidos');

---------------- LGPD
reset role;
delete from auth.users where id='00000000-0000-0000-0000-0000000000c1';
select is((select count(*)::int from public.orders where store_id='a0000000-0000-0000-0000-000000000000'), 2, 'pedidos permanecem');
select is_empty($$ select 1 from public.orders where store_id='a0000000-0000-0000-0000-000000000000' and (customer_id is not null or contact_name is not null or delivery_address is not null) $$, 'sem dados pessoais após exclusão');
select is_empty($$ select 1 from public.reviews where comment is not null and store_id='a0000000-0000-0000-0000-000000000000' $$, 'comentário removido');

select * from finish();
rollback;
