-- Entrar com Google (cliente) e trava: só administrador ou lojista autorizado cria loja.

-- Para autorizar um lojista, adicione o e-mail dele nesta tabela (Table Editor do Supabase).
create table public.lojistas (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);
alter table public.lojistas enable row level security;
revoke all on public.lojistas from anon, authenticated;
grant all on public.lojistas to service_role;
-- Quem já tem conta continua podendo criar loja.
insert into public.lojistas (email) select distinct lower(email) from auth.users where email is not null;

create function private.can_create_store() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from auth.users u join public.lojistas l on l.email = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null);
$$;
create function public.can_create_store() returns boolean
  language sql stable set search_path = '' as $$ select private.can_create_store() $$;
revoke execute on function private.can_create_store(), public.can_create_store() from public;
grant execute on function private.can_create_store(), public.can_create_store() to authenticated;

drop policy ins on public.stores;
create policy ins on public.stores for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'draft' and private.can_create_store());

-- Conta criada pelo Google não tem senha.
alter table private.customer_accounts alter column password_hash drop not null;
alter table private.customer_accounts add column google_user_id uuid references auth.users on delete cascade;
alter table private.customer_accounts add unique (store_id, google_user_id);

create or replace function private.customer_login(p_slug text, p_phone text, p_password text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a private.customer_accounts;
begin
  select c.* into a from private.customer_accounts c join public.stores s on s.id = c.store_id
    where s.slug = p_slug and s.status = 'approved' and c.phone = p_phone for update of c;
  -- Sem senha (conta do Google), nenhuma senha serve.
  if not found or a.password_hash is null then
    return jsonb_build_object('ok', false, 'error', 'Telefone ou senha não conferem.');
  end if;
  if a.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'Muitas tentativas. Aguarde 15 minutos.');
  end if;
  if a.password_hash is distinct from extensions.crypt(coalesce(p_password, ''), a.password_hash) then
    update private.customer_accounts set
      failures = case when failures >= 4 then 0 else failures + 1 end,
      locked_until = case when failures >= 4 then now() + interval '15 minutes' end
      where store_id = a.store_id and phone = a.phone;
    return jsonb_build_object('ok', false, 'error', 'Telefone ou senha não conferem.');
  end if;
  update private.customer_accounts set failures = 0, locked_until = null where store_id = a.store_id and phone = a.phone;
  return private.new_session(a.store_id, a.phone);
end $$;

-- Chamada com o login do Google já feito: o Supabase garante quem é a pessoa.
create function private.customer_google(p_slug text, p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_store uuid;
  v_phone text;
  v_name text;
begin
  if v_user is null or not exists (select 1 from auth.identities where user_id = v_user and provider = 'google') then
    return jsonb_build_object('ok', false, 'error', 'Entre com o Google novamente.');
  end if;
  select id into v_store from public.stores where slug = p_slug and status = 'approved';
  if v_store is null then return jsonb_build_object('ok', false, 'error', 'Loja não encontrada.'); end if;

  select phone into v_phone from private.customer_accounts where store_id = v_store and google_user_id = v_user;
  if found then return private.new_session(v_store, v_phone); end if;

  if p_phone is null then return jsonb_build_object('ok', false, 'needsPhone', true); end if;
  if p_phone !~ '^[0-9]{10,11}$' then return jsonb_build_object('ok', false, 'error', 'Informe o telefone com DDD.'); end if;
  if (select count(*) from private.customer_accounts where store_id = v_store and created_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'Muitos cadastros agora. Tente de novo mais tarde.');
  end if;
  select left(trim(coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', '')), 80)
    into v_name from auth.users where id = v_user;
  if coalesce(length(v_name), 0) < 2 then v_name := 'Cliente'; end if;

  insert into private.customer_accounts (store_id, phone, name, google_user_id)
    values (v_store, p_phone, v_name, v_user) on conflict do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Este telefone já tem cadastro nesta loja. Entre com telefone e senha.');
  end if;
  insert into public.store_customers (store_id, phone, name) values (v_store, p_phone, v_name) on conflict do nothing;
  return private.new_session(v_store, p_phone);
end $$;

create function public.customer_google(p_slug text, p_phone text default null) returns jsonb
  language sql set search_path = '' as $$ select private.customer_google(p_slug, p_phone) $$;
revoke execute on function private.customer_google(text, text), public.customer_google(text, text) from public, anon;
grant execute on function private.customer_google(text, text), public.customer_google(text, text) to authenticated;
