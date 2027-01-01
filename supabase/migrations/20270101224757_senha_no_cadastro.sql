-- A loja cria a senha no cadastro; aprovar é o que confirma a conta e libera a entrada.
alter table public.store_requests add column user_id uuid references auth.users on delete set null;

create or replace function private.admin_decide_request(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text; v_user uuid;
begin
  perform private.require_admin();
  update public.store_requests set status = case when p_approve then 'aprovado' else 'recusado' end, decided_at = now()
    where id = p_id and status = 'pendente' returning email, user_id into v_email, v_user;
  if v_email is null then raise exception 'Esse cadastro já foi respondido.' using errcode = 'P0001'; end if;
  if p_approve then
    insert into public.lojistas (email) values (v_email) on conflict do nothing;
    update auth.users set email_confirmed_at = now()
      where id = v_user and email_confirmed_at is null and lower(email) = v_email;
  else
    -- Recusado: apaga só a conta que nunca foi liberada.
    delete from auth.users where id = v_user and email_confirmed_at is null;
  end if;
  insert into public.audit_log (actor_id, action, entity, entity_id, data)
    values ((select auth.uid()), 'decide_request', 'store_requests', p_id, jsonb_build_object('approved', p_approve));
end $$;
