-- Taxa de entrega por bairro.
create table public.delivery_neighborhoods (
  store_id uuid not null references public.stores on delete cascade,
  name text not null check (length(name) between 2 and 80),
  fee_cents int not null check (fee_cents between 0 and 100000),
  primary key (store_id, name)
);
alter table public.delivery_neighborhoods enable row level security;
create policy sel_anon on public.delivery_neighborhoods for select to anon
  using (private.is_store_public(store_id));
create policy sel on public.delivery_neighborhoods for select to authenticated
  using (private.is_store_public(store_id) or private.is_store_member(store_id) or private.is_admin());
create policy ins on public.delivery_neighborhoods for insert to authenticated
  with check (private.is_store_member(store_id));
create policy upd on public.delivery_neighborhoods for update to authenticated
  using (private.is_store_member(store_id)) with check (private.is_store_member(store_id));
create policy del on public.delivery_neighborhoods for delete to authenticated
  using (private.is_store_member(store_id));
revoke all on public.delivery_neighborhoods from anon, authenticated;
grant select on public.delivery_neighborhoods to anon, authenticated;
grant insert, update, delete on public.delivery_neighborhoods to authenticated;
grant all on public.delivery_neighborhoods to service_role;

-- O pedido passa a aceitar o bairro. O parâmetro tem padrão: a versão anterior do site continua funcionando.
drop function public.place_order(text,jsonb,boolean,int,public.payment_method,text,text,text,text,uuid,int);
drop function private.place_order(text,jsonb,boolean,int,public.payment_method,text,text,text,text,uuid,int);

create function private.place_order(
  p_slug text, p_items jsonb, p_delivery boolean, p_distance_m int, p_payment public.payment_method,
  p_name text, p_phone text, p_address text, p_notes text, p_key uuid, p_expected_total int, p_neighborhood text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s public.stores;
  o public.orders;
  item jsonb;
  prod public.products;
  grp public.option_groups;
  v_ids uuid[];
  v_qty int;
  v_count int;
  v_add int;
  v_unit int;
  v_used int;
  v_item uuid;
  v_order uuid := gen_random_uuid();
  v_subtotal int := 0;
  v_fee int := 0;
  v_lines jsonb := '[]';
begin
  select * into s from public.stores where slug = p_slug and status = 'approved';
  if not found then raise exception 'Loja não encontrada.'; end if;

  -- Reenvio do mesmo formulário devolve o pedido já criado.
  select * into o from public.orders where store_id = s.id and idempotency_key = p_key;
  if found then return jsonb_build_object('number', o.number, 'total_cents', o.total_cents); end if;

  if s.is_paused then raise exception 'A loja está fechada no momento.'; end if;
  if coalesce(length(trim(p_name)), 0) not between 2 and 80 then raise exception 'Informe seu nome.'; end if;
  if p_phone is null or p_phone !~ '^[0-9]{10,11}$' then raise exception 'Informe o telefone com DDD.'; end if;
  if p_delivery and coalesce(length(trim(p_address)), 0) not between 8 and 300 then
    raise exception 'Informe o endereço com rua, número e bairro.';
  end if;
  if length(p_notes) > 300 then raise exception 'A observação aceita até 300 caracteres.'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'O carrinho está vazio ou grande demais.';
  end if;

  -- Freio contra abuso enquanto não há verificação anti-robô.
  if (select count(*) from public.orders where contact_phone = p_phone and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.orders where store_id = s.id and status = 'recebido'
           and created_at > now() - interval '15 minutes') >= 40 then
    raise exception 'Muitos pedidos em pouco tempo. Aguarde alguns minutos ou fale com a loja.';
  end if;

  for item in select * from jsonb_array_elements(p_items) loop
    v_qty := (item->>'quantity')::int;
    if v_qty is null or v_qty not between 1 and 99 then raise exception 'Quantidade inválida.'; end if;
    select * into prod from public.products
      where id = (item->>'productId')::uuid and store_id = s.id and available
        and category_id in (select id from public.menu_categories where store_id = s.id and active);
    if not found then raise exception 'Um produto saiu do cardápio. Atualize a página.'; end if;

    v_ids := coalesce((select array_agg(distinct x::uuid) from jsonb_array_elements_text(item->'optionIds') x), '{}');
    v_unit := prod.price_cents;
    v_used := 0;
    for grp in select * from public.option_groups where product_id = prod.id loop
      select count(*),
             case when count(*) = 0 then 0
                  when grp.price_rule = 'max' then max(price_cents)
                  when grp.price_rule = 'avg' then round(avg(price_cents))
                  else sum(price_cents) end
        into v_count, v_add
        from public.options where group_id = grp.id and available and id = any(v_ids);
      if v_count < grp.min_select or v_count > grp.max_select then
        raise exception 'Confira as escolhas de %.', prod.name;
      end if;
      v_unit := v_unit + v_add;
      v_used := v_used + v_count;
    end loop;
    if v_used <> cardinality(v_ids) then raise exception 'Uma opção saiu do cardápio. Atualize a página.'; end if;

    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_object('product', prod.id, 'name', prod.name, 'unit', v_unit, 'qty', v_qty, 'options', to_jsonb(v_ids));
  end loop;

  if v_subtotal < s.min_order_cents then raise exception 'O pedido está abaixo do mínimo da loja.'; end if;
  if p_delivery then
    -- Com bairros cadastrados, vale a taxa do bairro; sem eles, a da distância.
    if exists (select 1 from public.delivery_neighborhoods where store_id = s.id) then
      select fee_cents into v_fee from public.delivery_neighborhoods where store_id = s.id and name = p_neighborhood;
      if not found then raise exception 'Escolha um bairro atendido pela loja.'; end if;
    else
      select fee_cents into v_fee from public.delivery_fee_tiers where store_id = s.id and max_distance_m = p_distance_m;
      if not found then raise exception 'Escolha a distância da entrega.'; end if;
    end if;
  end if;
  if p_expected_total is distinct from v_subtotal + v_fee then
    raise exception 'Os preços mudaram. Atualize a página e confira o pedido.';
  end if;

  insert into public.orders (id, customer_id, store_id, status, payment_method, subtotal_cents, delivery_fee_cents,
      total_cents, contact_name, contact_phone, delivery_address, notes, idempotency_key)
  values (v_order, (select auth.uid()), s.id, 'recebido', p_payment, v_subtotal, v_fee, v_subtotal + v_fee,
      trim(p_name), p_phone,
      case when p_delivery then jsonb_strip_nulls(jsonb_build_object('texto', trim(p_address),
        'bairro', p_neighborhood, 'ate_m', nullif(p_distance_m, 0))) end,
      nullif(trim(p_notes), ''), p_key)
  returning * into o;

  for item in select * from jsonb_array_elements(v_lines) loop
    insert into public.order_items (order_id, product_id, name, unit_price_cents, quantity)
      values (v_order, (item->>'product')::uuid, item->>'name', (item->>'unit')::int, (item->>'qty')::int)
      returning id into v_item;
    insert into public.order_item_options (order_item_id, name, price_cents)
      select v_item, name, price_cents from public.options
       where id in (select x::uuid from jsonb_array_elements_text(item->'options') x)
       order by position, name;
  end loop;
  insert into public.order_events (order_id, to_status, actor_id) values (v_order, 'recebido', (select auth.uid()));
  return jsonb_build_object('number', o.number, 'total_cents', o.total_cents);
end $$;

create function public.place_order(
  p_slug text, p_items jsonb, p_delivery boolean, p_distance_m int, p_payment public.payment_method,
  p_name text, p_phone text, p_address text, p_notes text, p_key uuid, p_expected_total int, p_neighborhood text default null
) returns jsonb language sql set search_path = '' as $$
  select private.place_order(p_slug, p_items, p_delivery, p_distance_m, p_payment,
    p_name, p_phone, p_address, p_notes, p_key, p_expected_total, p_neighborhood);
$$;

revoke execute on function
  private.place_order(text,jsonb,boolean,int,public.payment_method,text,text,text,text,uuid,int,text),
  public.place_order(text,jsonb,boolean,int,public.payment_method,text,text,text,text,uuid,int,text) from public;
grant execute on function
  private.place_order(text,jsonb,boolean,int,public.payment_method,text,text,text,text,uuid,int,text),
  public.place_order(text,jsonb,boolean,int,public.payment_method,text,text,text,text,uuid,int,text) to anon, authenticated;
