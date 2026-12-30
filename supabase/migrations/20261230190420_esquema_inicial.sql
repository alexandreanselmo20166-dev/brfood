-- Esquema inicial do marketplace (multi-tenant por loja).
-- Regras: RLS em toda tabela; GRANT explícito; dinheiro em centavos;
-- funções privilegiadas só no schema "private" (não exposto na API).

create extension if not exists postgis with schema extensions;
create schema if not exists private;

-- Nada nasce acessível por padrão.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create type public.store_status as enum ('draft','pending','approved','rejected','suspended');
create type public.member_role as enum ('owner','staff');
create type public.order_status as enum
  ('aguardando_pagamento','pago','aceito','em_preparo','pronto','saiu_para_entrega',
   'entregue','expirado','recusado','cancelado');
create type public.payment_method as enum ('pix','card');
create type public.coupon_type as enum ('percent','fixed');

---------------------------------------------------------------- pessoas
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '' check (length(full_name) <= 120),
  phone text check (phone ~ '^\+?[0-9]{10,14}$'),
  created_at timestamptz not null default now()
);

create table private.platform_admins (
  user_id uuid primary key references auth.users on delete cascade
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null default 'Casa' check (length(label) <= 40),
  street text not null, number text not null, complement text,
  neighborhood text not null, city text not null,
  state char(2) not null, zip text not null check (zip ~ '^[0-9]{8}$'),
  location extensions.geography(point, 4326) not null,
  created_at timestamptz not null default now()
);
create index on public.addresses (user_id);

---------------------------------------------------------------- lojas
create table public.cuisines (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 60),
  name text not null check (length(name) between 2 and 80),
  description text not null default '' check (length(description) <= 500),
  cuisine_id uuid references public.cuisines,
  status public.store_status not null default 'draft',
  logo_path text, cover_path text,
  theme_color text check (theme_color ~ '^#[0-9a-fA-F]{6}$'),
  phone text,
  timezone text not null default 'America/Sao_Paulo',
  address_line text not null default '',
  city text not null default '',
  state char(2),
  location extensions.geography(point, 4326),
  delivery_radius_m int not null default 3000 check (delivery_radius_m between 100 and 50000),
  min_order_cents int not null default 0 check (min_order_cents >= 0),
  prep_time_minutes int not null default 30 check (prep_time_minutes between 1 and 240),
  is_paused boolean not null default false,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index on public.stores (cuisine_id);
create index on public.stores (created_by);
create index on public.stores using gist (location);

-- Dados sensíveis da loja ficam fora da tabela pública (RLS não protege colunas).
create table public.store_private (
  store_id uuid primary key references public.stores on delete cascade,
  legal_name text,
  cnpj text check (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'), -- aceita CNPJ alfanumérico
  commission_bps int check (commission_bps between 0 and 5000),
  payment_account_ref text,
  review_reason text
);

create table public.store_members (
  store_id uuid not null references public.stores on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role public.member_role not null default 'staff',
  primary key (store_id, user_id)
);
create index on public.store_members (user_id);

-- weekday: 0 = domingo. closes <= opens significa que vira a meia-noite.
create table public.store_hours (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens time not null, closes time not null,
  unique (store_id, weekday, opens)
);

create table public.store_hour_exceptions (
  store_id uuid not null references public.stores on delete cascade,
  day date not null,
  closed boolean not null default true,
  opens time, closes time,
  primary key (store_id, day),
  check (closed or (opens is not null and closes is not null))
);

create table public.delivery_fee_tiers (
  store_id uuid not null references public.stores on delete cascade,
  max_distance_m int not null check (max_distance_m > 0),
  fee_cents int not null check (fee_cents >= 0),
  primary key (store_id, max_distance_m)
);

---------------------------------------------------------------- cardápio
-- As FKs compostas (id, store_id) impedem ligar item de uma loja a outra.
create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores on delete cascade,
  name text not null check (length(name) between 1 and 60),
  position int not null default 0,
  active boolean not null default true,
  unique (id, store_id)
);
create index on public.menu_categories (store_id);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores on delete cascade,
  category_id uuid not null,
  name text not null check (length(name) between 1 and 100),
  description text not null default '' check (length(description) <= 500),
  price_cents int not null check (price_cents >= 0),
  image_path text,
  available boolean not null default true,
  position int not null default 0,
  unique (id, store_id),
  foreign key (category_id, store_id) references public.menu_categories (id, store_id) on delete cascade
);
create index on public.products (store_id);
create index on public.products (category_id, store_id);

create table public.option_groups (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  product_id uuid not null,
  name text not null check (length(name) between 1 and 60),
  min_select int not null default 0 check (min_select >= 0),
  max_select int not null default 1 check (max_select >= 1),
  position int not null default 0,
  check (min_select <= max_select),
  unique (id, store_id),
  foreign key (product_id, store_id) references public.products (id, store_id) on delete cascade
);
create index on public.option_groups (product_id, store_id);
create index on public.option_groups (store_id);

create table public.options (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  group_id uuid not null,
  name text not null check (length(name) between 1 and 60),
  price_cents int not null default 0 check (price_cents >= 0),
  available boolean not null default true,
  position int not null default 0,
  foreign key (group_id, store_id) references public.option_groups (id, store_id) on delete cascade
);
create index on public.options (group_id, store_id);
create index on public.options (store_id);

---------------------------------------------------------------- cupons e favoritos
create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  store_id uuid not null references public.stores on delete cascade,
  primary key (user_id, store_id)
);
create index on public.favorites (store_id);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{3,20}$'),
  store_id uuid references public.stores on delete cascade, -- nulo = cupom da plataforma
  type public.coupon_type not null,
  value int not null check (value > 0),                    -- percent: 1..100; fixed: centavos
  min_order_cents int not null default 0 check (min_order_cents >= 0),
  max_redemptions int check (max_redemptions > 0),
  per_user_limit int not null default 1 check (per_user_limit > 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  check (type <> 'percent' or value <= 100),
  check (ends_at is null or ends_at > starts_at)
);
create index on public.coupons (store_id);

---------------------------------------------------------------- pedidos
-- Uma loja por pedido. Escrita somente por funções/servidor (sem GRANT ao cliente).
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  customer_id uuid references auth.users on delete set null,
  store_id uuid not null references public.stores,
  status public.order_status not null default 'aguardando_pagamento',
  payment_method public.payment_method not null,
  subtotal_cents int not null check (subtotal_cents >= 0),
  delivery_fee_cents int not null check (delivery_fee_cents >= 0),
  discount_cents int not null default 0 check (discount_cents >= 0),
  total_cents int not null check (total_cents >= 0),
  contact_name text, contact_phone text,   -- mínimo para a entrega (LGPD)
  delivery_address jsonb,
  notes text check (length(notes) <= 300),
  idempotency_key uuid not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (total_cents = subtotal_cents + delivery_fee_cents - discount_cents),
  unique (customer_id, idempotency_key),
  unique (id, store_id)
);
create index on public.orders (customer_id, created_at desc);
create index on public.orders (store_id, status, created_at desc);

-- Comissão é da loja e do admin; o cliente não vê.
create table public.order_financials (
  order_id uuid primary key,
  store_id uuid not null,
  commission_bps int not null check (commission_bps between 0 and 5000),
  commission_cents int not null check (commission_cents >= 0),
  foreign key (order_id, store_id) references public.orders (id, store_id) on delete cascade
);
create index on public.order_financials (store_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  product_id uuid references public.products on delete set null,
  name text not null,                 -- cópia imutável no momento da compra
  unit_price_cents int not null check (unit_price_cents >= 0),
  quantity int not null check (quantity between 1 and 99),
  notes text check (length(notes) <= 200)
);
create index on public.order_items (order_id);
create index on public.order_items (product_id);

create table public.order_item_options (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items on delete cascade,
  name text not null,
  price_cents int not null check (price_cents >= 0),
  quantity int not null default 1 check (quantity >= 1)
);
create index on public.order_item_options (order_item_id);

create table public.coupon_redemptions (
  order_id uuid primary key references public.orders on delete cascade,
  coupon_id uuid not null references public.coupons,
  user_id uuid references auth.users on delete set null
);
create index on public.coupon_redemptions (coupon_id);
create index on public.coupon_redemptions (user_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid,
  reason text check (length(reason) <= 300),
  created_at timestamptz not null default now()
);
create index on public.order_events (order_id);

create table public.reviews (
  order_id uuid primary key,
  store_id uuid not null,
  customer_id uuid default auth.uid() references auth.users on delete set null,
  rating smallint not null check (rating between 1 and 5),
  comment text check (length(comment) <= 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (order_id, store_id) references public.orders (id, store_id) on delete cascade
);
create index on public.reviews (store_id);
create index on public.reviews (customer_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);

---------------------------------------------------------------- funções auxiliares
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.platform_admins where user_id = (select auth.uid()));
$$;

create function private.is_store_member(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_members
                 where store_id = p_store and user_id = (select auth.uid()));
$$;

create function private.is_store_owner(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_members
                 where store_id = p_store and user_id = (select auth.uid()) and role = 'owner');
$$;

create function private.is_store_public(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.stores where id = p_store and status = 'approved');
$$;

create function private.can_see_order(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o where o.id = p_order and (
    o.customer_id = (select auth.uid())
    or (o.status <> 'aguardando_pagamento' and private.is_store_member(o.store_id))
    or private.is_admin()));
$$;

---------------------------------------------------------------- gatilhos
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_new_store() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.store_private (store_id) values (new.id);
  if new.created_by is not null then
    insert into public.store_members (store_id, user_id, role) values (new.id, new.created_by, 'owner');
  end if;
  return new;
end $$;
create trigger on_store_created after insert on public.stores
  for each row execute function private.handle_new_store();

-- LGPD: ao excluir a conta, o pedido fica (obrigação fiscal) sem dados pessoais.
create function private.anonymize_customer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set contact_name = null, contact_phone = null,
    delivery_address = null, notes = null where customer_id = old.id;
  update public.order_items set notes = null
    where order_id in (select id from public.orders where customer_id = old.id);
  update public.reviews set comment = null where customer_id = old.id;
  return old;
end $$;
create trigger on_auth_user_deleted before delete on auth.users
  for each row execute function private.anonymize_customer();

---------------------------------------------------------------- máquina de estados
create table private.order_transitions (
  from_status public.order_status not null,
  to_status public.order_status not null,
  actor text not null check (actor in ('customer','store','admin','system')),
  primary key (from_status, to_status, actor)
);
insert into private.order_transitions values
  ('aguardando_pagamento','pago','system'),
  ('aguardando_pagamento','expirado','system'),
  ('aguardando_pagamento','cancelado','customer'),
  ('pago','cancelado','customer'),
  ('pago','aceito','store'),
  ('pago','recusado','store'),
  ('pago','recusado','system'),          -- loja não respondeu no prazo
  ('aceito','em_preparo','store'),
  ('em_preparo','pronto','store'),
  ('pronto','saiu_para_entrega','store'),
  ('saiu_para_entrega','entregue','store'),
  ('aceito','cancelado','store'), ('em_preparo','cancelado','store'),
  ('pago','cancelado','admin'), ('aceito','cancelado','admin'),
  ('em_preparo','cancelado','admin'), ('pronto','cancelado','admin'),
  ('saiu_para_entrega','cancelado','admin');

create function private.transition_order(p_order uuid, p_to public.order_status, p_reason text)
returns public.order_status language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  v_uid uuid := (select auth.uid());
  v_role text := (select auth.role());
begin
  select * into o from public.orders where id = p_order for update;
  if not found or not exists (
    select 1 from private.order_transitions t
    where t.from_status = o.status and t.to_status = p_to and (
      (t.actor = 'system'   and v_role = 'service_role') or
      (t.actor = 'customer' and o.customer_id = v_uid) or
      (t.actor = 'store'    and private.is_store_member(o.store_id)) or
      (t.actor = 'admin'    and private.is_admin())))
  then
    -- Mesma mensagem para "não existe" e "sem permissão": não revela pedidos alheios.
    raise exception 'transição não permitida' using errcode = '42501';
  end if;
  update public.orders set status = p_to where id = p_order;
  insert into public.order_events (order_id, from_status, to_status, actor_id, reason)
    values (p_order, o.status, p_to, v_uid, p_reason);
  return p_to;
end $$;

create function private.submit_store(p_store uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_store_owner(p_store) then
    raise exception 'não permitido' using errcode = '42501';
  end if;
  update public.stores set status = 'pending'
   where id = p_store and status in ('draft','rejected') and location is not null;
  if not found then
    raise exception 'a loja precisa estar em rascunho e ter localização' using errcode = 'P0001';
  end if;
end $$;

create function private.review_store(p_store uuid, p_status public.store_status, p_reason text, p_commission_bps int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'não permitido' using errcode = '42501';
  end if;
  if p_status not in ('approved','rejected','suspended') then
    raise exception 'status inválido';
  end if;
  update public.store_private set review_reason = p_reason,
    commission_bps = coalesce(p_commission_bps, commission_bps) where store_id = p_store;
  if p_status = 'approved' and
     (select commission_bps from public.store_private where store_id = p_store) is null then
    raise exception 'defina a comissão antes de aprovar';
  end if;
  update public.stores set status = p_status where id = p_store;
  if not found then raise exception 'loja não encontrada'; end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, data)
    values ((select auth.uid()), 'review_store', 'stores', p_store,
            jsonb_build_object('status', p_status, 'commission_bps', p_commission_bps));
end $$;

-- Portas públicas (sem privilégio próprio).
create function public.transition_order(p_order uuid, p_to public.order_status, p_reason text default null)
returns public.order_status language sql set search_path = '' as
$$ select private.transition_order(p_order, p_to, p_reason); $$;

create function public.submit_store(p_store uuid) returns void language sql set search_path = '' as
$$ select private.submit_store(p_store); $$;

create function public.review_store(p_store uuid, p_status public.store_status,
  p_reason text default null, p_commission_bps int default null)
returns void language sql set search_path = '' as
$$ select private.review_store(p_store, p_status, p_reason, p_commission_bps); $$;

create function public.stores_nearby(p_lat double precision, p_lng double precision)
returns table (id uuid, slug text, name text, distance_m int, fee_cents int, is_paused boolean)
language sql stable set search_path = '' as $$
  select s.id, s.slug, s.name, d.m, f.fee_cents, s.is_paused
  from public.stores s
  cross join lateral (select extensions.st_distance(s.location,
    extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography)::int as m) d
  cross join lateral (select t.fee_cents from public.delivery_fee_tiers t
    where t.store_id = s.id and t.max_distance_m >= d.m order by t.max_distance_m limit 1) f
  where s.status = 'approved'
    and extensions.st_dwithin(s.location,
      extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography,
      s.delivery_radius_m)
  order by d.m limit 100;
$$;

---------------------------------------------------------------- RLS
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname in ('public','private') and tablename <> 'spatial_ref_sys'
  loop
    execute format('alter table %I.%I enable row level security',
      (select schemaname from pg_tables where tablename = t and schemaname in ('public','private')), t);
  end loop;
end $$;

-- perfis e endereços
create policy sel on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_admin());
create policy upd on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own on public.addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- lojas
create policy sel on public.cuisines for select to anon, authenticated using (true);
create policy adm_ins on public.cuisines for insert to authenticated with check (private.is_admin());
create policy adm_upd on public.cuisines for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

create policy sel_anon on public.stores for select to anon using (status = 'approved');
create policy sel on public.stores for select to authenticated
  using (status = 'approved' or created_by = (select auth.uid())
         or private.is_store_member(id) or private.is_admin());
create policy ins on public.stores for insert to authenticated
  with check (created_by = (select auth.uid()) and status = 'draft');
create policy upd on public.stores for update to authenticated
  using (private.is_store_member(id)) with check (private.is_store_member(id));

create policy sel on public.store_private for select to authenticated
  using (private.is_store_owner(store_id) or private.is_admin());
create policy upd on public.store_private for update to authenticated
  using (private.is_store_owner(store_id)) with check (private.is_store_owner(store_id));

create policy sel on public.store_members for select to authenticated
  using (user_id = (select auth.uid()) or private.is_store_owner(store_id) or private.is_admin());
create policy ins on public.store_members for insert to authenticated
  with check (private.is_store_owner(store_id) and role = 'staff');
create policy del on public.store_members for delete to authenticated
  using (private.is_store_owner(store_id) and role = 'staff');

-- horários, taxas e cardápio: leitura pública se a loja está aprovada; escrita por membros
do $$ declare t text; begin
  foreach t in array array['store_hours','store_hour_exceptions','delivery_fee_tiers',
                           'menu_categories','products','option_groups','options']
  loop
    execute format($f$create policy sel_anon on public.%I for select to anon
      using (private.is_store_public(store_id))$f$, t);
    execute format($f$create policy sel on public.%I for select to authenticated
      using (private.is_store_public(store_id) or private.is_store_member(store_id) or private.is_admin())$f$, t);
    execute format($f$create policy ins on public.%I for insert to authenticated
      with check (private.is_store_member(store_id))$f$, t);
    execute format($f$create policy upd on public.%I for update to authenticated
      using (private.is_store_member(store_id)) with check (private.is_store_member(store_id))$f$, t);
    execute format($f$create policy del on public.%I for delete to authenticated
      using (private.is_store_member(store_id))$f$, t);
  end loop;
end $$;

-- cupons: não listáveis pelo público (a validação acontece no checkout, no servidor)
create policy sel on public.coupons for select to authenticated
  using (private.is_admin() or (store_id is not null and private.is_store_member(store_id)));
create policy adm_ins on public.coupons for insert to authenticated with check (private.is_admin());
create policy adm_upd on public.coupons for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- pedidos: loja só enxerga depois de pago
create policy sel on public.orders for select to authenticated
  using (customer_id = (select auth.uid())
         or (status <> 'aguardando_pagamento' and private.is_store_member(store_id))
         or private.is_admin());
create policy sel on public.order_financials for select to authenticated
  using (private.is_store_member(store_id) or private.is_admin());
create policy sel on public.order_items for select to authenticated
  using (private.can_see_order(order_id));
create policy sel on public.order_item_options for select to authenticated
  using (exists (select 1 from public.order_items i where i.id = order_item_id));
create policy sel on public.order_events for select to authenticated
  using (private.can_see_order(order_id));
create policy sel on public.coupon_redemptions for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

-- avaliações: só de pedido próprio entregue
create policy sel on public.reviews for select to anon, authenticated using (not hidden);
create policy ins on public.reviews for insert to authenticated with check (
  customer_id = (select auth.uid()) and exists (
    select 1 from public.orders o where o.id = order_id and o.store_id = reviews.store_id
      and o.customer_id = (select auth.uid()) and o.status = 'entregue'));
create policy adm_upd on public.reviews for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

create policy sel on public.audit_log for select to authenticated using (private.is_admin());

---------------------------------------------------------------- GRANTs
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public, private from public, anon, authenticated;

grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.is_store_public(uuid) to anon, authenticated;
grant execute on function private.is_admin(), private.is_store_member(uuid),
  private.is_store_owner(uuid), private.can_see_order(uuid),
  private.submit_store(uuid), private.review_store(uuid, public.store_status, text, int)
  to authenticated;
grant execute on function private.transition_order(uuid, public.order_status, text)
  to authenticated, service_role;

grant execute on function public.stores_nearby(double precision, double precision) to anon, authenticated, service_role;
grant execute on function public.submit_store(uuid),
  public.review_store(uuid, public.store_status, text, int) to authenticated;
grant execute on function public.transition_order(uuid, public.order_status, text) to authenticated, service_role;

grant select on public.cuisines, public.stores, public.store_hours, public.store_hour_exceptions,
  public.delivery_fee_tiers, public.menu_categories, public.products, public.option_groups,
  public.options to anon, authenticated;
grant select (order_id, store_id, rating, comment, hidden, created_at) on public.reviews to anon, authenticated;
grant insert (order_id, store_id, rating, comment) on public.reviews to authenticated;
grant update (hidden) on public.reviews to authenticated;

grant select on public.profiles, public.addresses, public.favorites, public.store_private,
  public.store_members, public.coupons, public.orders, public.order_financials, public.order_items,
  public.order_item_options, public.order_events, public.coupon_redemptions, public.audit_log to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant insert, update, delete on public.addresses to authenticated;
grant insert, delete on public.favorites to authenticated;
grant insert, update on public.cuisines, public.coupons to authenticated;

-- status, created_by e comissão não são editáveis por GRANT: só por função.
grant insert (slug, name, description, cuisine_id, phone, address_line, city, state, location)
  on public.stores to authenticated;
grant update (name, description, cuisine_id, logo_path, cover_path, theme_color, phone, address_line,
  city, state, location, delivery_radius_m, min_order_cents, prep_time_minutes, is_paused)
  on public.stores to authenticated;
grant update (legal_name, cnpj) on public.store_private to authenticated;
grant insert (store_id, user_id), delete on public.store_members to authenticated;
grant insert, update, delete on public.store_hours, public.store_hour_exceptions,
  public.delivery_fee_tiers, public.menu_categories, public.products, public.option_groups,
  public.options to authenticated;

grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
