-- Regra de preço do grupo de escolha. 'max' e 'avg' atendem pizza meio a meio.
alter table public.option_groups
  add column price_rule text not null default 'sum' check (price_rule in ('sum','max','avg'));

-- O painel precisa saber se deve mostrar o botão de publicar loja. Quem decide de fato
-- continua sendo a RLS e as funções privilegiadas.
create function public.is_platform_admin() returns boolean language sql stable set search_path = '' as
$$ select private.is_admin(); $$;
revoke execute on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;
