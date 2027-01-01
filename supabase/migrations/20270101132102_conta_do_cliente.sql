-- Conta do cliente em cada loja: telefone e senha, sem passar pelo login do painel.
create extension if not exists pgcrypto with schema extensions;

-- No schema private: a API não lê estas tabelas, só as funções abaixo.
create table private.customer_accounts (
  store_id uuid not null references public.stores on delete cascade,
  phone text not null check (phone ~ '^[0-9]{10,11}$'),
  password_hash text not null,
  name text not null,
  -- Endereço próprio da conta: pedido feito sem login com o mesmo telefone não aparece aqui.
  address text,
  neighborhood text,
  failures int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  primary key (store_id, phone)
);
create table private.customer_sessions (
  token_hash bytea primary key,
  store_id uuid not null,
  phone text not null,
  expires_at timestamptz not null default now() + interval '90 days',
  foreign key (store_id, phone) references private.customer_accounts on delete cascade
);
create index on private.customer_sessions (store_id, phone);
alter table private.customer_accounts enable row level security;
alter table private.customer_sessions enable row level security;

-- Só entram no histórico os pedidos feitos com a conta conectada (e não todos os do mesmo telefone,
-- para que um cadastro com o número de outra pessoa não mostre os pedidos dela).
create table private.customer_orders (
  order_id uuid primary key references public.orders on delete cascade,
  store_id uuid not null,
  phone text not null,
  foreign key (store_id, phone) references private.customer_accounts on delete cascade
);
create index on private.customer_orders (store_id, phone);
alter table private.customer_orders enable row level security;

create function private.new_session(p_store uuid, p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  delete from private.customer_sessions where store_id = p_store and phone = p_phone and expires_at < now();
  insert into private.customer_sessions (token_hash, store_id, phone)
    values (extensions.digest(v_token, 'sha256'), p_store, p_phone);
  return jsonb_build_object('ok', true, 'token', v_token);
end $$;

-- Os erros voltam no retorno (e não como exceção) para a contagem de tentativas ser gravada.
create function private.customer_signup(p_slug text, p_phone text, p_name text, p_password text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_store uuid;
begin
  select id into v_store from public.stores where slug = p_slug and status = 'approved';
  if v_store is null then return jsonb_build_object('ok', false, 'error', 'Loja não encontrada.'); end if;
  if p_phone is null or p_phone !~ '^[0-9]{10,11}$' then return jsonb_build_object('ok', false, 'error', 'Informe o telefone com DDD.'); end if;
  if coalesce(length(trim(p_name)), 0) not between 2 and 80 then return jsonb_build_object('ok', false, 'error', 'Informe seu nome.'); end if;
  if coalesce(length(p_password), 0) < 8 or octet_length(p_password) > 72 then
    return jsonb_build_object('ok', false, 'error', 'A senha precisa ter de 8 a 72 caracteres.');
  end if;
  -- Freio contra cadastro em massa enquanto não há verificação anti-robô.
  if (select count(*) from private.customer_accounts where store_id = v_store and created_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('ok', false, 'error', 'Muitos cadastros agora. Tente de novo mais tarde.');
  end if;
  insert into private.customer_accounts (store_id, phone, password_hash, name)
    values (v_store, p_phone, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), trim(p_name))
    on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'Este telefone já tem cadastro nesta loja. Use Entrar.'); end if;
  insert into public.store_customers (store_id, phone, name) values (v_store, p_phone, trim(p_name))
    on conflict do nothing;
  return private.new_session(v_store, p_phone);
end $$;

create function private.customer_login(p_slug text, p_phone text, p_password text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a private.customer_accounts;
begin
  select c.* into a from private.customer_accounts c join public.stores s on s.id = c.store_id
    where s.slug = p_slug and s.status = 'approved' and c.phone = p_phone for update of c;
  if not found then return jsonb_build_object('ok', false, 'error', 'Telefone ou senha não conferem.'); end if;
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

create function private.customer_me(p_slug text, p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', a.name, 'phone', a.phone, 'address', a.address, 'neighborhood', a.neighborhood,
    'orders', coalesce((
      select jsonb_agg(x.data order by x.created_at desc) from (
        select o.created_at, jsonb_build_object('number', o.number, 'status', o.status, 'totalCents', o.total_cents,
          'createdAt', o.created_at,
          'items', (select coalesce(jsonb_agg(i.quantity || 'x ' || i.name || coalesce(' (' || i.notes || ')', '')), '[]')
                    from public.order_items i where i.order_id = o.id)) as data
        from private.customer_orders l join public.orders o on o.id = l.order_id
        where l.store_id = a.store_id and l.phone = a.phone
        order by o.created_at desc limit 10) x), '[]'))
  from private.customer_sessions t
  join private.customer_accounts a using (store_id, phone)
  join public.stores s on s.id = a.store_id
  where t.token_hash = extensions.digest(p_token, 'sha256') and t.expires_at > now() and s.slug = p_slug;
$$;

-- Depois de um pedido feito com a conta: guarda o endereço e o pedido no histórico.
-- A chave do pedido é aleatória e só quem o enviou a conhece.
create function private.customer_save(p_slug text, p_token text, p_name text, p_address text, p_neighborhood text, p_key uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a private.customer_accounts;
begin
  select c.* into a from private.customer_sessions t
    join private.customer_accounts c using (store_id, phone)
    join public.stores s on s.id = c.store_id
    where t.token_hash = extensions.digest(p_token, 'sha256') and t.expires_at > now() and s.slug = p_slug;
  if not found then return; end if;
  update private.customer_accounts set
    name = case when length(trim(p_name)) between 2 and 80 then trim(p_name) else name end,
    address = coalesce(left(nullif(trim(p_address), ''), 300), address),
    neighborhood = coalesce(left(nullif(trim(p_neighborhood), ''), 80), neighborhood)
    where store_id = a.store_id and phone = a.phone;
  insert into private.customer_orders (order_id, store_id, phone)
    select id, a.store_id, a.phone from public.orders where store_id = a.store_id and idempotency_key = p_key
    on conflict do nothing;
end $$;

create function private.customer_logout(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from private.customer_sessions where token_hash = extensions.digest(p_token, 'sha256');
$$;

-- A loja apagou o cliente da lista: a conta dele naquela loja também sai.
create function private.drop_customer_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.customer_accounts where store_id = old.store_id and phone = old.phone;
  return old;
end $$;
create trigger on_store_customer_deleted after delete on public.store_customers
  for each row execute function private.drop_customer_account();

-- Funções públicas que a API expõe.
create function public.customer_signup(p_slug text, p_phone text, p_name text, p_password text) returns jsonb
  language sql set search_path = '' as $$ select private.customer_signup(p_slug, p_phone, p_name, p_password) $$;
create function public.customer_login(p_slug text, p_phone text, p_password text) returns jsonb
  language sql set search_path = '' as $$ select private.customer_login(p_slug, p_phone, p_password) $$;
create function public.customer_me(p_slug text, p_token text) returns jsonb
  language sql set search_path = '' as $$ select private.customer_me(p_slug, p_token) $$;
create function public.customer_save(p_slug text, p_token text, p_name text, p_address text, p_neighborhood text, p_key uuid) returns void
  language sql set search_path = '' as $$ select private.customer_save(p_slug, p_token, p_name, p_address, p_neighborhood, p_key) $$;
create function public.customer_logout(p_token text) returns void
  language sql set search_path = '' as $$ select private.customer_logout(p_token) $$;

revoke execute on function private.new_session(uuid, text), private.drop_customer_account() from public;
do $$ declare f text; begin
  foreach f in array array['customer_signup(text,text,text,text)','customer_login(text,text,text)','customer_me(text,text)',
                           'customer_save(text,text,text,text,text,uuid)','customer_logout(text)']
  loop
    execute format('revoke execute on function private.%s, public.%s from public', f, f);
    execute format('grant execute on function private.%s, public.%s to anon, authenticated', f, f);
  end loop;
end $$;
