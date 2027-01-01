begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000d001','dona@push.test'),
 ('00000000-0000-0000-0000-00000000d002','outro@push.test');
insert into public.stores (id, name, slug) values ('00000000-0000-0000-0000-0000000000d5','Push','loja-push');
insert into public.store_members (store_id, user_id, role) values ('00000000-0000-0000-0000-0000000000d5','00000000-0000-0000-0000-00000000d001','owner') on conflict do nothing;
create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated;
create function pg_temp.grava(u text, e text) returns void language sql as
$$ insert into public.push_subscriptions (store_id, user_id, endpoint) values ('00000000-0000-0000-0000-0000000000d5', u::uuid, e) $$;
grant execute on function pg_temp.grava(text,text) to authenticated;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000d001');
select lives_ok($$ select pg_temp.grava('00000000-0000-0000-0000-00000000d001','https://fcm.googleapis.com/fcm/send/abc') $$, 'membro liga os avisos');
select throws_ok($$ select pg_temp.grava('00000000-0000-0000-0000-00000000d001','https://exemplo.test/x') $$, '23514', null, 'endereço de fora é recusado');
select throws_ok($$ select * from public.push_keys $$, '42501', null, 'chave privada fechada');
select pg_temp.como('00000000-0000-0000-0000-00000000d002');
select throws_ok($$ select pg_temp.grava('00000000-0000-0000-0000-00000000d002','https://fcm.googleapis.com/fcm/send/xyz') $$, '42501', null, 'quem não é da loja não recebe');
select is((select count(*)::int from public.push_subscriptions), 0, 'um não vê o aparelho do outro');
select * from finish();
rollback;
