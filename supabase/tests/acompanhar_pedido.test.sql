begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
insert into public.stores (id, name, slug) values ('00000000-0000-0000-0000-0000000000f5','Acompanha','loja-acompanha');
insert into public.orders (store_id, status, payment_method, subtotal_cents, delivery_fee_cents, total_cents, contact_name, contact_phone, idempotency_key)
values ('00000000-0000-0000-0000-0000000000f5','recebido','cash',1000,0,1000,'Maria','11999990000','00000000-0000-4000-8000-0000000000f1');
set local role anon;
select is(public.track_order('loja-acompanha','00000000-0000-4000-8000-0000000000f1')->>'status', 'recebido', 'cliente acompanha com a sua chave');
select is(public.track_order('loja-acompanha','00000000-0000-4000-8000-0000000000f2'), null, 'chave errada não mostra nada');
select ok(public.track_order('loja-acompanha','00000000-0000-4000-8000-0000000000f1')::text !~ 'Maria|11999990000', 'não expõe nome nem telefone');
select is(public.watch_order('loja-acompanha','00000000-0000-4000-8000-0000000000f1','https://fcm.googleapis.com/x'), true, 'liga o aviso com a chave certa');
select is(public.watch_order('loja-acompanha','00000000-0000-4000-8000-0000000000f2','https://fcm.googleapis.com/y'), false, 'chave errada não liga aviso');
select throws_ok($$ select public.watch_order('loja-acompanha','00000000-0000-4000-8000-0000000000f1','https://evil.example/x') $$, '23514', null, 'endereço estranho é recusado');
select is(public.order_notice('https://fcm.googleapis.com/x')->>'status', 'recebido', 'o aparelho lê o seu aviso');
select throws_ok($$ select * from public.order_watches $$, '42501', null, 'lista de aparelhos fechada');
select * from finish();
rollback;
