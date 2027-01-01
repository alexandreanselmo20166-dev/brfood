-- Central do administrador: resumo, lojas e pessoas. Tudo passa por funções que conferem
-- se quem chamou é administrador; nenhuma tabela ganha permissão nova.
alter table public.store_private add column paid_until date;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'não permitido' using errcode = '42501'; end if;
end $$;

-- Só totais: o administrador não recebe dados pessoais dos clientes das lojas.
create function private.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform private.require_admin();
  return (
    with valid as (
      select (created_at at time zone 'America/Sao_Paulo')::date as day, total_cents
      from public.orders where status not in ('cancelado','recusado','aguardando_pagamento')
        and created_at > now() - interval '8 days')
    select jsonb_build_object(
      'orders_today', (select count(*) from valid where day = v_today),
      'sales_today', (select coalesce(sum(total_cents), 0) from valid where day = v_today),
      'stores_active', (select count(*) from public.stores where status = 'approved'),
      'customers', (select count(*) from public.store_customers),
      'days', (select jsonb_agg(jsonb_build_object('day', d::date,
                 'orders', (select count(*) from valid where day = d::date)) order by d)
               from generate_series(v_today - 6, v_today, interval '1 day') d)));
end $$;

create function private.admin_stores() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'slug', s.slug, 'name', s.name, 'status', s.status, 'paid_until', p.paid_until,
      'orders_30d', (select count(*) from public.orders o where o.store_id = s.id
                      and o.status not in ('cancelado','recusado','aguardando_pagamento') and o.created_at > now() - interval '30 days'),
      'sales_30d', (select coalesce(sum(total_cents), 0) from public.orders o where o.store_id = s.id
                      and o.status not in ('cancelado','recusado','aguardando_pagamento') and o.created_at > now() - interval '30 days'),
      'customers', (select count(*) from public.store_customers c where c.store_id = s.id),
      'owners', (select coalesce(jsonb_agg(u.email order by u.email), '[]') from public.store_members m
                  join auth.users u on u.id = m.user_id where m.store_id = s.id and m.role = 'owner')
    ) order by s.name)
    from public.stores s join public.store_private p on p.store_id = s.id), '[]');
end $$;

create function private.admin_set_paid_until(p_store uuid, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.store_private set paid_until = p_date where store_id = p_store;
  if not found then raise exception 'loja não encontrada' using errcode = 'P0001'; end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, data)
    values ((select auth.uid()), 'set_paid_until', 'stores', p_store, jsonb_build_object('paid_until', p_date));
end $$;

-- Quem trabalha no painel: administradores, quem tem loja e e-mails autorizados.
-- Clientes que entraram com o Google não aparecem.
create function private.admin_people() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((
    with people as (
      select lower(u.email) as email from auth.users u
        where u.email is not null and (exists (select 1 from private.platform_admins a where a.user_id = u.id)
          or exists (select 1 from public.store_members m where m.user_id = u.id))
      union select email from public.lojistas)
    select jsonb_agg(jsonb_build_object(
      'email', p.email,
      'has_account', u.id is not null,
      'last_sign_in', u.last_sign_in_at,
      'admin', exists (select 1 from private.platform_admins a where a.user_id = u.id),
      'authorized', exists (select 1 from public.lojistas l where l.email = p.email),
      'stores', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'role', m.role) order by s.name), '[]')
                 from public.store_members m join public.stores s on s.id = m.store_id where m.user_id = u.id)
    ) order by p.email)
    from people p left join auth.users u on lower(u.email) = p.email), '[]');
end $$;

-- Autorizar cria o direito de abrir loja. Revogar também tira a pessoa das lojas.
create function private.admin_set_access(p_email text, p_allowed boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(p_email)); v_user uuid;
begin
  perform private.require_admin();
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 200 then
    raise exception 'E-mail inválido.' using errcode = 'P0001';
  end if;
  select id into v_user from auth.users where lower(email) = v_email;
  if exists (select 1 from private.platform_admins where user_id = v_user) then
    raise exception 'O acesso de administrador não muda por aqui.' using errcode = 'P0001';
  end if;
  if p_allowed then
    insert into public.lojistas (email) values (v_email) on conflict do nothing;
  else
    delete from public.lojistas where email = v_email;
    delete from public.store_members where user_id = v_user;
  end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, data)
    values ((select auth.uid()), 'set_access', 'users', v_user, jsonb_build_object('email', v_email, 'allowed', p_allowed));
end $$;

-- Liga uma conta que já existe a uma loja, como dona.
create function private.admin_add_owner(p_store uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  perform private.require_admin();
  select id into v_user from auth.users where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if v_user is null then
    raise exception 'Essa pessoa ainda não tem conta. Crie o usuário no Supabase primeiro.' using errcode = 'P0001';
  end if;
  insert into public.store_members (store_id, user_id, role) values (p_store, v_user, 'owner')
    on conflict (store_id, user_id) do update set role = 'owner';
  insert into public.audit_log (actor_id, action, entity, entity_id, data)
    values ((select auth.uid()), 'add_owner', 'stores', p_store, jsonb_build_object('user', v_user));
end $$;

create function public.admin_overview() returns jsonb language sql stable set search_path = '' as $$ select private.admin_overview() $$;
create function public.admin_stores() returns jsonb language sql stable set search_path = '' as $$ select private.admin_stores() $$;
create function public.admin_people() returns jsonb language sql stable set search_path = '' as $$ select private.admin_people() $$;
create function public.admin_set_paid_until(p_store uuid, p_date date) returns void language sql set search_path = '' as $$ select private.admin_set_paid_until(p_store, p_date) $$;
create function public.admin_set_access(p_email text, p_allowed boolean) returns void language sql set search_path = '' as $$ select private.admin_set_access(p_email, p_allowed) $$;
create function public.admin_add_owner(p_store uuid, p_email text) returns void language sql set search_path = '' as $$ select private.admin_add_owner(p_store, p_email) $$;

do $$ declare f text; begin
  foreach f in array array['admin_overview()','admin_stores()','admin_people()',
    'admin_set_paid_until(uuid,date)','admin_set_access(text,boolean)','admin_add_owner(uuid,text)']
  loop
    execute format('revoke execute on function private.%s, public.%s from public, anon', f, f);
    execute format('grant execute on function private.%s, public.%s to authenticated', f, f);
  end loop;
end $$;
revoke execute on function private.require_admin() from public, anon;
