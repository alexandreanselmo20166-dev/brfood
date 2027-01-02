begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
insert into public.stores (id, name, slug) values ('00000000-0000-0000-0000-0000000000e5','Pix','loja-pix');
update public.stores set pix_auto = true where slug = 'loja-pix';
insert into public.orders (id, store_id, status, payment_method, subtotal_cents, delivery_fee_cents, total_cents, idempotency_key)
values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e5','recebido','pix',1000,0,1000, gen_random_uuid()),
       ('00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-0000000000e5','recebido','cash',1000,0,1000, gen_random_uuid());
select is((select status::text from public.orders where id = '00000000-0000-0000-0000-0000000000e1'), 'aguardando_pagamento', 'Pix espera o pagamento');
select is((select status::text from public.orders where id = '00000000-0000-0000-0000-0000000000e2'), 'recebido', 'dinheiro chega direto');
set local role anon;
select throws_ok($$ select public.confirm_payment('00000000-0000-0000-0000-0000000000e1') $$, '42501', null, 'visitante não confirma pagamento');
select throws_ok($$ select * from public.payment_accounts $$, '42501', null, 'chaves das lojas fechadas');
set local role authenticated;
select throws_ok($$ select public.confirm_payment('00000000-0000-0000-0000-0000000000e1') $$, '42501', null, 'lojista não confirma pagamento');
select throws_ok($$ select * from public.payment_accounts $$, '42501', null, 'lojista não lê a chave');
select throws_ok($$ update public.stores set pix_auto = false where slug = 'loja-pix' $$, '42501', null, 'só o servidor liga o Pix automático');
set local role service_role;
select is(public.confirm_payment('00000000-0000-0000-0000-0000000000e1'), true, 'servidor confirma');
select is(public.confirm_payment('00000000-0000-0000-0000-0000000000e1'), false, 'confirma uma vez só');
select * from finish();
rollback;
