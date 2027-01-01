begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-0000000000e1','e1@t.test'), ('00000000-0000-0000-0000-0000000000e2','e2@t.test');
update auth.users set email_confirmed_at = now() where email like '%@%';
insert into public.lojistas select distinct lower(email) from auth.users where email is not null on conflict do nothing;

create function pg_temp.como(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); $$;
grant execute on function pg_temp.como(text) to authenticated, anon;

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
insert into public.stores (slug, name) values ('t-img-um','Um');
select pg_temp.como('00000000-0000-0000-0000-0000000000e2');
insert into public.stores (slug, name) values ('t-img-dois','Dois');

reset role;
select set_config('t.um', (select id::text from public.stores where slug='t-img-um'), true);
select set_config('t.dois', (select id::text from public.stores where slug='t-img-dois'), true);
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('imagens', current_setting('t.um') || '/aaaaaaaa-0000-0000-0000-000000000000.webp') $$, 'equipe envia na própria pasta');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('imagens', current_setting('t.dois') || '/aaaaaaaa-0000-0000-0000-000000000000.webp') $$, '42501', null, 'não envia na pasta de outra loja');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('imagens', 'solto.webp') $$, '42501', null, 'não envia fora de uma loja');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('imagens', current_setting('t.um') || '/aaaaaaaa-0000-0000-0000-000000000000.svg') $$, '42501', null, 'svg é recusado');
select lives_ok($$ update public.stores set logo_path = id::text || '/a.webp' where slug='t-img-um' $$, 'loja usa a própria imagem');
select throws_ok($$ update public.stores set cover_path = current_setting('t.dois') || '/a.webp' where slug='t-img-um' $$, '23514', null, 'loja não usa imagem de outra');
set local role anon;
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('imagens', current_setting('t.um') || '/bbbbbbbb-0000-0000-0000-000000000000.webp') $$, '42501', null, 'anônimo não envia');

select * from finish();
rollback;
