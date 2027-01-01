begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into public.stores (slug, name, status) values ('t-conta-ze','Zé','approved'), ('t-conta-chico','Chico','approved');

set local role anon;
select is(public.customer_signup('t-conta-ze','11955554444','Ana','curta')->>'ok', 'false', 'senha curta');
select set_config('t.tk', public.customer_signup('t-conta-ze','11955554444','Ana','segredo-123')->>'token', true);
select is(public.customer_me('t-conta-ze', current_setting('t.tk'))->>'name', 'Ana', 'sessão vale na loja');
select is(public.customer_me('t-conta-chico', current_setting('t.tk')), null, 'sessão não vale em outra loja');
select is(public.customer_signup('t-conta-ze','11955554444','Outra','segredo-999')->>'ok', 'false', 'telefone já cadastrado');
select is(public.customer_signup('t-conta-chico','11955554444','Ana','outra-senha')->>'ok', 'true', 'mesmo telefone em outra loja');
select is(public.customer_login('t-conta-chico','11955554444','segredo-123')->>'ok', 'false', 'senha de uma loja não abre a outra');
select throws_ok($$ select * from private.customer_accounts $$, '42501', null, 'visitante não lê senhas');
select throws_ok($$ select private.new_session(gen_random_uuid(), '11955554444') $$, '42501', null, 'visitante não cria sessão sem senha');
select lives_ok($$ select public.customer_save('t-conta-ze', current_setting('t.tk'), 'Ana', 'Rua A, 1', 'Centro', gen_random_uuid()) $$, 'guarda endereço');
reset role;
insert into public.orders (id, store_id, status, payment_method, subtotal_cents, delivery_fee_cents, total_cents, contact_name, contact_phone, idempotency_key)
  select v.id::uuid, s.id, 'recebido', 'cash', 1000, 0, 1000, 'Ana', '11955554444', v.k::uuid from public.stores s,
  (values ('e1000000-0000-0000-0000-000000000001','e2000000-0000-0000-0000-000000000001'),
          ('e1000000-0000-0000-0000-000000000002','e2000000-0000-0000-0000-000000000002')) v(id, k) where s.slug = 't-conta-ze';
set local role anon;
select public.customer_save('t-conta-ze', current_setting('t.tk'), 'Ana', '', '', 'e2000000-0000-0000-0000-000000000001');
select is(jsonb_array_length(public.customer_me('t-conta-ze', current_setting('t.tk'))->'orders'), 1, 'histórico só com o pedido da conta');
select is(public.customer_me('t-conta-ze', current_setting('t.tk'))->>'neighborhood', 'Centro', 'endereço volta');

select public.customer_login('t-conta-ze','11955554444','errada-000') from generate_series(1,5);
select matches(public.customer_login('t-conta-ze','11955554444','segredo-123')->>'error', 'Muitas tentativas', 'bloqueia após 5 erros');

reset role;
delete from public.store_customers where phone = '11955554444' and store_id = (select id from public.stores where slug = 't-conta-ze');
select is((select count(*)::int from private.customer_accounts where phone = '11955554444'), 1, 'apagar o cliente apaga só a conta daquela loja');
set local role anon;
select is(public.customer_me('t-conta-ze', current_setting('t.tk')), null, 'e encerra a sessão');

select * from finish();
rollback;
