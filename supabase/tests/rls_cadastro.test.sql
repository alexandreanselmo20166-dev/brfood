begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
insert into auth.users (id, email, email_confirmed_at) values
 ('00000000-0000-0000-0000-00000000c001','adm@cad.test', now()),
 ('00000000-0000-0000-0000-00000000c002','nova@cad.test', now());
insert into private.platform_admins (user_id) values ('00000000-0000-0000-0000-00000000c001');
create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role anon;
select lives_ok($$ select public.request_store('Loja Nova','Maria','Nova@cad.test','41999990000','Curitiba') $$, 'visitante pede cadastro');
select lives_ok($$ select public.request_store('Loja Nova','Maria','nova@cad.test','41999990000','Curitiba') $$, 'repetido não dá erro');
select throws_ok($$ select public.request_store('x','Maria','ruim','1','C') $$, 'P0001', null, 'campos inválidos');
select throws_ok($$ select * from public.store_requests $$, '42501', null, 'visitante não lê cadastros');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000c002');
select is(public.panel_access(), false, 'antes da aprovação não entra');
select throws_ok($$ select public.admin_requests() $$, '42501', null, 'só administrador lista');
select pg_temp.como('00000000-0000-0000-0000-00000000c001');
select is(jsonb_array_length(public.admin_requests()), 1, 'um cadastro só');
select lives_ok($$ select public.admin_decide_request((public.admin_requests()->0->>'id')::uuid, true) $$, 'administrador aprova');
select throws_ok($$ select public.admin_decide_request((public.admin_requests()->0->>'id')::uuid, false) $$, 'P0001', null, 'não responde duas vezes');
select pg_temp.como('00000000-0000-0000-0000-00000000c002');
select is(public.panel_access(), true, 'depois da aprovação entra');
select * from finish();
rollback;
