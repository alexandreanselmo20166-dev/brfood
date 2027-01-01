begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000a7','a7@t.test'), ('00000000-0000-0000-0000-0000000000b7','b7@t.test');
update auth.users set email_confirmed_at = now() where email like '%@%';
insert into public.lojistas select distinct lower(email) from auth.users where email is not null on conflict do nothing;
create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
insert into public.stores (slug, name) values ('t-ze','Zé');
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
insert into public.stores (slug, name) values ('t-chico','Chico');
reset role;
update public.stores set status = 'approved' where slug in ('t-ze','t-chico');
insert into public.menu_categories (id, store_id, name)
  select case slug when 't-ze' then 'a7000000-0000-0000-0000-000000000000'::uuid else 'b7000000-0000-0000-0000-000000000000'::uuid end, id, 'C'
  from public.stores where slug in ('t-ze','t-chico');
insert into public.products (id, store_id, category_id, name, price_cents, ingredients)
  select case when id::text like 'a7%' then 'a7100000-0000-0000-0000-000000000000'::uuid else 'b7100000-0000-0000-0000-000000000000'::uuid end,
    store_id, id, 'Lanche', 1000, '{Cebola,Tomate}'
  from public.menu_categories where id in ('a7000000-0000-0000-0000-000000000000','b7000000-0000-0000-0000-000000000000');

create function pg_temp.pedir(loja text, prod text, extra jsonb) returns jsonb language sql as $$
  select public.place_order(loja, jsonb_build_array(jsonb_build_object('productId', prod, 'optionIds', '[]'::jsonb, 'quantity', 1) || extra),
    false, 0, 'cash', 'Cliente X', '11977776666', '', '', gen_random_uuid(), 1000) $$;
grant execute on function pg_temp.pedir(text, text, jsonb) to anon;
set local role anon;
select throws_ok($$ select pg_temp.pedir('t-ze','a7100000-0000-0000-0000-000000000000','{"removed":["Bacon"]}') $$, 'P0001', null, 'não tira o que o produto não declara');
select lives_ok($$ select pg_temp.pedir('t-ze','a7100000-0000-0000-0000-000000000000','{"removed":["Tomate","Cebola"],"note":" bem passado "}') $$, 'pedido sem ingredientes');
select lives_ok($$ select pg_temp.pedir('t-chico','b7100000-0000-0000-0000-000000000000','{}') $$, 'mesmo cliente em outra loja');
select throws_ok($$ select * from public.store_customers $$, '42501', null, 'visitante não lê cadastros');
select throws_ok($$ select * from public.store_customer_list $$, '42501', null, 'visitante não lê a lista');

reset role;
select is((select i.notes from public.order_items i join public.orders o on o.id = i.order_id join public.stores s on s.id = o.store_id where s.slug = 't-ze'),
  'Sem Cebola, Tomate. bem passado', 'o pedido guarda o que tirar');
select is((select count(*)::int from public.store_customers where phone = '11977776666'), 2, 'um cadastro por loja');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select results_eq($$ select name, orders_count, total_cents from public.store_customer_list $$, $$ values ('Cliente X'::text, 1, 1000) $$, 'Zé vê só o cadastro dele');
select lives_ok($$ delete from public.store_customers $$, 'dono apaga');
reset role;
select is((select count(*)::int from public.store_customers where phone = '11977776666'), 1, 'o cadastro da outra loja continua');

select * from finish();
rollback;
