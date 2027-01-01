begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, email_confirmed_at) values
 ('00000000-0000-0000-0000-0000000000a1','adm@central.test', now()),
 ('00000000-0000-0000-0000-0000000000b2','dono@central.test', now());
insert into private.platform_admins values ('00000000-0000-0000-0000-0000000000a1');
insert into public.stores (id, slug, name, status) values ('00000000-0000-0000-0000-00000000cc01','t-central','Central Teste','approved');
create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role anon;
select throws_ok($$ select public.admin_overview() $$, '42501', null, 'visitante não vê o resumo');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
select throws_ok($$ select public.admin_overview() $$, '42501', null, 'lojista não vê o resumo');
select throws_ok($$ select public.admin_stores() $$, '42501', null, 'nem as lojas');
select throws_ok($$ select public.admin_people() $$, '42501', null, 'nem as pessoas');
select throws_ok($$ select public.admin_set_access('dono@central.test', true) $$, '42501', null, 'não se autoriza');
select throws_ok($$ select public.admin_add_owner('00000000-0000-0000-0000-00000000cc01','dono@central.test') $$, '42501', null, 'não toma loja');
select throws_ok($$ select public.admin_set_paid_until('00000000-0000-0000-0000-00000000cc01', '2030-01-01') $$, '42501', null, 'não mexe na mensalidade');

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select is(jsonb_array_length(public.admin_overview()->'days'), 7, 'sete dias no gráfico');
select ok(public.admin_stores() @> '[{"slug":"t-central"}]', 'lista a loja');
select lives_ok($$ select public.admin_set_paid_until('00000000-0000-0000-0000-00000000cc01', '2030-01-01') $$, 'marca mensalidade');
select lives_ok($$ select public.admin_add_owner('00000000-0000-0000-0000-00000000cc01','Dono@central.test') $$, 'vincula dono');
select ok(public.admin_people() @> '[{"email":"dono@central.test","stores":[{"name":"Central Teste","role":"owner"}]}]', 'pessoa com a loja');
select lives_ok($$ select public.admin_set_access('dono@central.test', false) $$, 'revoga');
select ok(not public.admin_people() @> '[{"email":"dono@central.test"}]', 'saiu das lojas e da lista');
select throws_ok($$ select public.admin_set_access('adm@central.test', false) $$, 'P0001', null, 'administrador é intocável');
select throws_ok($$ select public.admin_add_owner('00000000-0000-0000-0000-00000000cc01','ninguem@central.test') $$, 'P0001', null, 'precisa ter conta');

select * from finish();
rollback;
