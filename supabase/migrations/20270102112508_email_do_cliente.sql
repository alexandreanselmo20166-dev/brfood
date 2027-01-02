-- E-mail do cliente fica na conta: o Pix automático não precisa perguntar a cada pedido.
alter table private.customer_accounts add column email text check (length(email) <= 200);

create function private.customer_email(p_slug text, p_token text, p_email text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare a private.customer_accounts;
begin
  select c.* into a from private.customer_sessions t
    join private.customer_accounts c using (store_id, phone)
    join public.stores s on s.id = c.store_id
    where t.token_hash = extensions.digest(p_token, 'sha256') and t.expires_at > now() and s.slug = p_slug;
  if not found then return null; end if;
  if trim(p_email) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(trim(p_email)) <= 200 then
    update private.customer_accounts set email = lower(trim(p_email)) where store_id = a.store_id and phone = a.phone;
    return lower(trim(p_email));
  end if;
  -- Quem entrou com o Google já tem e-mail confirmado.
  return coalesce(a.email, (select u.email::text from auth.users u where u.id = a.google_user_id), '');
end $$;
create function public.customer_email(p_slug text, p_token text, p_email text default null) returns text
  language sql set search_path = '' as $$ select private.customer_email(p_slug, p_token, p_email) $$;
grant execute on function private.customer_email(text, text, text), public.customer_email(text, text, text) to anon, authenticated;
