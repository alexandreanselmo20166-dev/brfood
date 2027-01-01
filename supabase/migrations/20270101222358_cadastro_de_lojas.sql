-- Loja interessada pede cadastro; só entra no painel depois que o administrador aprova.
create table public.store_requests (
  id uuid primary key default gen_random_uuid(),
  store_name text not null check (length(store_name) between 2 and 80),
  contact_name text not null check (length(contact_name) between 2 and 80),
  email text not null check (length(email) <= 200),
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,13}$'),
  city text not null check (length(city) between 2 and 80),
  status text not null default 'pendente' check (status in ('pendente','aprovado','recusado')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index on public.store_requests (email) where status = 'pendente';
create index on public.store_requests (created_at);
alter table public.store_requests enable row level security;
revoke all on public.store_requests from anon, authenticated;
grant all on public.store_requests to service_role;

create function private.request_store(p_store text, p_name text, p_email text, p_whatsapp text, p_city text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(p_email));
begin
  if coalesce(length(trim(p_store)), 0) not between 2 and 80 or coalesce(length(trim(p_name)), 0) not between 2 and 80
     or coalesce(length(trim(p_city)), 0) not between 2 and 80 or coalesce(p_whatsapp, '') !~ '^[0-9]{10,13}$'
     or coalesce(length(v_email), 0) > 200 or coalesce(v_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Confira os campos do cadastro.' using errcode = 'P0001';
  end if;
  -- Freio contra enchente de cadastros falsos.
  if (select count(*) from public.store_requests where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Muitos cadastros agora. Tente mais tarde.' using errcode = 'P0001';
  end if;
  -- Repetido não dá erro: a resposta não revela quem já se cadastrou.
  insert into public.store_requests (store_name, contact_name, email, whatsapp, city)
    values (trim(p_store), trim(p_name), v_email, p_whatsapp, trim(p_city)) on conflict do nothing;
end $$;

create function private.admin_requests() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(to_jsonb(r) order by (r.status = 'pendente') desc, r.created_at desc)
    from (select * from public.store_requests order by (status = 'pendente') desc, created_at desc limit 200) r), '[]');
end $$;

create function private.admin_decide_request(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  perform private.require_admin();
  update public.store_requests set status = case when p_approve then 'aprovado' else 'recusado' end, decided_at = now()
    where id = p_id and status = 'pendente' returning email into v_email;
  if v_email is null then raise exception 'Esse cadastro já foi respondido.' using errcode = 'P0001'; end if;
  if p_approve then insert into public.lojistas (email) values (v_email) on conflict do nothing; end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, data)
    values ((select auth.uid()), 'decide_request', 'store_requests', p_id, jsonb_build_object('approved', p_approve));
end $$;

-- Quem pode abrir o painel: administrador, quem já tem loja ou e-mail aprovado.
create function private.panel_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_create_store() or exists (select 1 from public.store_members where user_id = (select auth.uid()));
$$;

create function public.request_store(p_store text, p_name text, p_email text, p_whatsapp text, p_city text) returns void
  language sql set search_path = '' as $$ select private.request_store(p_store, p_name, p_email, p_whatsapp, p_city) $$;
create function public.admin_requests() returns jsonb language sql stable set search_path = '' as $$ select private.admin_requests() $$;
create function public.admin_decide_request(p_id uuid, p_approve boolean) returns void
  language sql set search_path = '' as $$ select private.admin_decide_request(p_id, p_approve) $$;
create function public.panel_access() returns boolean language sql stable set search_path = '' as $$ select private.panel_access() $$;

revoke execute on function private.request_store(text,text,text,text,text), public.request_store(text,text,text,text,text) from public;
grant execute on function private.request_store(text,text,text,text,text), public.request_store(text,text,text,text,text) to anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['admin_requests()','admin_decide_request(uuid,boolean)','panel_access()']
  loop
    execute format('revoke execute on function private.%s, public.%s from public, anon', f, f);
    execute format('grant execute on function private.%s, public.%s to authenticated', f, f);
  end loop;
end $$;
