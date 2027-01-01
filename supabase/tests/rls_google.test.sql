begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000c0c0','cliente-g@t.test', now(), '{"full_name":"Gabi Souza"}'),
 ('00000000-0000-0000-0000-00000000d0d0','sem-google@t.test', now(), '{}');
insert into auth.identities (provider_id, user_id, identity_data, provider)
  values ('g-1','00000000-0000-0000-0000-00000000c0c0','{"sub":"g-1"}','google');
insert into public.stores (slug, name, status) values ('t-google','Gelados','approved');
create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role anon;
select throws_ok($$ select public.customer_google('t-google') $$, '42501', null, 'visitante não chama');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000d0d0');
select is(public.customer_google('t-google','11933332222')->>'ok', 'false', 'conta sem Google não entra');
select pg_temp.como('00000000-0000-0000-0000-00000000c0c0');
select is(public.customer_google('t-google')->>'needsPhone', 'true', 'pede o telefone na primeira vez');
select set_config('t.tk', public.customer_google('t-google','11933332222')->>'token', true);
select is(public.customer_me('t-google', current_setting('t.tk'))->>'name', 'Gabi Souza', 'usa o nome do Google');
select is(public.customer_google('t-google')->>'ok', 'true', 'depois entra direto');
select is(public.can_create_store(), false, 'cliente não é lojista');
select throws_ok($$ insert into public.stores (slug, name) values ('t-intrusa','Intrusa') $$, '42501', null, 'cliente não cria loja');
select throws_ok($$ select * from public.lojistas $$, '42501', null, 'a lista de lojistas não é pública');
set local role anon;
select is(public.customer_login('t-google','11933332222','')->>'ok', 'false', 'conta do Google não abre com senha vazia');
select is(public.customer_login('t-google','11933332222', null)->>'ok', 'false', 'nem sem senha');

reset role;
insert into public.lojistas values ('sem-google@t.test');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-00000000d0d0');
select lives_ok($$ insert into public.stores (slug, name) values ('t-autorizada','Autorizada') $$, 'lojista autorizado cria');

select * from finish();
rollback;
