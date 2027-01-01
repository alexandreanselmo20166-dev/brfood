begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000e1','e1@t.test'), ('00000000-0000-0000-0000-0000000000e2','e2@t.test');
update auth.users set email_confirmed_at = now() where email like '%@%';
insert into public.lojistas select distinct lower(email) from auth.users where email is not null on conflict do nothing;
insert into public.stores (id, slug, name, status, created_by, min_order_cents) values
 ('e0000000-0000-0000-0000-000000000000','t-pedidos','Pedidos','approved','00000000-0000-0000-0000-0000000000e1',1000);
insert into public.delivery_fee_tiers values ('e0000000-0000-0000-0000-000000000000',2000,500);
insert into public.menu_categories (id, store_id, name) values ('e1000000-0000-0000-0000-0000000000ca','e0000000-0000-0000-0000-000000000000','C');
insert into public.products (id, store_id, category_id, name, price_cents) values
 ('e2000000-0000-0000-0000-0000000000a1','e0000000-0000-0000-0000-000000000000','e1000000-0000-0000-0000-0000000000ca','Pizza',0);
insert into public.option_groups (id, store_id, product_id, name, min_select, max_select, price_rule) values
 ('e3000000-0000-0000-0000-000000000000','e0000000-0000-0000-0000-000000000000','e2000000-0000-0000-0000-0000000000a1','Sabores',1,2,'max');
insert into public.options (id, store_id, group_id, name, price_cents) values
 ('e4000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000000','e3000000-0000-0000-0000-000000000000','A',4000),
 ('e4000000-0000-0000-0000-000000000002','e0000000-0000-0000-0000-000000000000','e3000000-0000-0000-0000-000000000000','B',5000);

create function pg_temp.pedir(opts text, esperado int, tel text default '11999990000', chave uuid default gen_random_uuid())
returns jsonb language sql as $$
  select public.place_order('t-pedidos',
    format('[{"productId":"e2000000-0000-0000-0000-0000000000a1","quantity":2,"optionIds":%s}]', opts)::jsonb,
    true, 2000, 'cash', 'Cliente Teste', tel, 'Rua das Flores, 10, Centro', '', chave, esperado);
$$;
grant execute on function pg_temp.pedir(text,int,text,uuid) to anon, authenticated;
create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role anon;
select is((pg_temp.pedir('["e4000000-0000-0000-0000-000000000001","e4000000-0000-0000-0000-000000000002"]', 10500,
  '11999990000', 'e5000000-0000-0000-0000-000000000000'))->>'total_cents', '10500', 'meio a meio cobra o mais caro, mais a taxa');
select is((pg_temp.pedir('["e4000000-0000-0000-0000-000000000001"]', 1,
  '11999990000', 'e5000000-0000-0000-0000-000000000000'))->>'total_cents', '10500', 'reenvio não duplica');
select throws_ok($$ select pg_temp.pedir('["e4000000-0000-0000-0000-000000000002"]', 100) $$, 'P0001', null, 'preço enviado pelo navegador não vale');
select throws_ok($$ select pg_temp.pedir('[]', 500) $$, 'P0001', null, 'escolha obrigatória é exigida');
select throws_ok($$ select pg_temp.pedir('["e4000000-0000-0000-0000-000000000099","e4000000-0000-0000-0000-000000000001"]', 8500) $$, 'P0001', null, 'opção de fora é recusada');
select throws_ok($$ select pg_temp.pedir('["e4000000-0000-0000-0000-000000000001"]', 8500, '123') $$, 'P0001', null, 'telefone inválido');
select throws_ok($$ select * from public.orders $$, '42501', null, 'anon não lê pedidos');
select pg_temp.pedir('["e4000000-0000-0000-0000-000000000001"]', 8500) from generate_series(1,4);
select throws_ok($$ select pg_temp.pedir('["e4000000-0000-0000-0000-000000000001"]', 8500) $$, 'P0001', null, 'limite por telefone');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000e2');
select is_empty($$ select 1 from public.orders where store_id='e0000000-0000-0000-0000-000000000000' $$, 'estranho não vê pedidos');
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select is((select count(*)::int from public.orders where store_id='e0000000-0000-0000-0000-000000000000'), 5, 'loja vê os pedidos recebidos');
select is((select count(*)::int from public.order_item_options where name='B'), 1, 'loja vê as escolhas');
select lives_ok($$ select public.transition_order(id,'aceito') from public.orders where store_id='e0000000-0000-0000-0000-000000000000' and total_cents=10500 $$, 'loja aceita');

select * from finish();
rollback;
