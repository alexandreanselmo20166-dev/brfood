begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000f1','f1@t.test'), ('00000000-0000-0000-0000-0000000000f2','f2@t.test');
update auth.users set email_confirmed_at = now() where email like '%@%';
insert into public.lojistas select distinct lower(email) from auth.users where email is not null on conflict do nothing;
create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000f1');
insert into public.stores (slug, name) values ('t-bairro','Bairro');
select lives_ok($$ insert into public.delivery_neighborhoods select id, 'Centro', 700 from public.stores where slug='t-bairro' $$, 'dono cadastra bairro');
select throws_ok($$ insert into public.delivery_neighborhoods select id, 'Vila', -1 from public.stores where slug='t-bairro' $$, '23514', null, 'taxa negativa é recusada');

reset role;
select set_config('t.loja', (select id::text from public.stores where slug='t-bairro'), true);
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000f2');
select throws_ok($$ insert into public.delivery_neighborhoods values (current_setting('t.loja')::uuid, 'Lapa', 1) $$, '42501', null, 'outro lojista não cadastra');
select is((select count(*)::int from public.delivery_neighborhoods where store_id = current_setting('t.loja')::uuid), 0, 'rascunho não aparece para os outros');

-- pedido: a taxa vem do bairro
reset role;
update public.stores set status = 'approved' where slug = 't-bairro';
insert into public.menu_categories (id, store_id, name) values ('f1000000-0000-0000-0000-000000000000', current_setting('t.loja')::uuid, 'C');
insert into public.products (id, store_id, category_id, name, price_cents) values ('f2000000-0000-0000-0000-000000000000', current_setting('t.loja')::uuid, 'f1000000-0000-0000-0000-000000000000', 'P', 1000);
set local role anon;
create function pg_temp.pedir(bairro text, total int) returns jsonb language sql as $$
  select public.place_order('t-bairro', '[{"productId":"f2000000-0000-0000-0000-000000000000","optionIds":[],"quantity":1}]', true, 0, 'cash',
    'Cliente', '11999990000', 'Rua das Flores, 10', '', gen_random_uuid(), total, bairro) $$;
grant execute on function pg_temp.pedir(text, int) to anon;
select throws_ok($$ select pg_temp.pedir('Outro', 1000) $$, 'P0001', 'Escolha um bairro atendido pela loja.', 'bairro não atendido');
select throws_ok($$ select pg_temp.pedir(null, 1000) $$, 'P0001', 'Escolha um bairro atendido pela loja.', 'sem bairro não passa');
select throws_ok($$ select pg_temp.pedir('Centro', 1000) $$, 'P0001', null, 'total sem a taxa é recusado');
select is((pg_temp.pedir('Centro', 1700))->>'total_cents', '1700', 'soma a taxa do bairro');

select * from finish();
rollback;
