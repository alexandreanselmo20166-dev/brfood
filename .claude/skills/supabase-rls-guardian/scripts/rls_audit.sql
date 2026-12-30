-- Cada linha retornada é um problema. Saída vazia = aprovado.
select 'RLS desativado' as problema, format('%I.%I', n.nspname, c.relname) as objeto
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity
union all
select 'view sem security_invoker', format('%I.%I', n.nspname, c.relname)
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'v'
  and not coalesce(c.reloptions::text[] && array['security_invoker=true','security_invoker=on'], false)
union all
select 'security definer exposta em public', p.oid::regprocedure::text
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
union all
select 'política permissiva de escrita (true)', format('%I.%I: %s', schemaname, tablename, policyname)
from pg_policies
where schemaname in ('public','storage') and cmd <> 'SELECT'
  and (qual = 'true' or with_check = 'true')
order by 1, 2;
