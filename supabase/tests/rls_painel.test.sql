begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000d1','d1@t.test'), ('00000000-0000-0000-0000-0000000000d2','ad2@t.test');
update auth.users set email_confirmed_at = now() where email like '%@%';
insert into public.lojistas select distinct lower(email) from auth.users where email is not null on conflict do nothing;
insert into private.platform_admins values ('00000000-0000-0000-0000-0000000000d2');

create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role anon;
select throws_ok($$ select public.is_platform_admin() $$, '42501', null, 'anon não consulta admin');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000d1');
select is(public.is_platform_admin(), false, 'usuário comum não é admin');
select lives_ok($$ insert into public.stores (slug, name) values ('t-painel','Painel') $$, 'usuário logado cria a própria loja');
select lives_ok($$ insert into public.menu_categories (id, store_id, name) select 'd1000000-0000-0000-0000-000000000000', id, 'C' from public.stores where slug='t-painel' $$, 'dono cria categoria');
select lives_ok($$ insert into public.products (id, store_id, category_id, name, price_cents) select 'd2000000-0000-0000-0000-000000000000', id, 'd1000000-0000-0000-0000-000000000000', 'P', 0 from public.stores where slug='t-painel' $$, 'dono cria produto');
select lives_ok($$ insert into public.option_groups (store_id, product_id, name, price_rule) select id, 'd2000000-0000-0000-0000-000000000000', 'Sabores', 'max' from public.stores where slug='t-painel' $$, 'dono define a regra de preço');
select throws_ok($$ insert into public.option_groups (store_id, product_id, name, price_rule) select id, 'd2000000-0000-0000-0000-000000000000', 'X', 'menor' from public.stores where slug='t-painel' $$, '23514', null, 'regra inválida é recusada');
select throws_ok($$ select public.review_store(id, 'approved', null, 0) from public.stores where slug='t-painel' $$, '42501', null, 'dono não publica a própria loja');

select pg_temp.como('00000000-0000-0000-0000-0000000000d2');
select is(public.is_platform_admin(), true, 'admin é reconhecido');
select lives_ok($$ select public.review_store(id, 'approved', null, 0) from public.stores where slug='t-painel' $$, 'admin publica com comissão zero');

select * from finish();
rollback;
