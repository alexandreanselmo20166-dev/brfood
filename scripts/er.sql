-- Gera o diagrama ER (Mermaid) a partir do catálogo do banco.
select 'erDiagram';
select format('  %s ||--o{ %s : "%s"',
  case when pn.nspname = 'auth' then 'auth_users' else p.relname end, c.relname,
  (select string_agg(a.attname, ', ' order by k.ord) from unnest(f.conkey) with ordinality k(n, ord)
     join pg_attribute a on a.attrelid = f.conrelid and a.attnum = k.n))
from pg_constraint f
join pg_class c on c.oid = f.conrelid join pg_namespace cn on cn.oid = c.relnamespace
join pg_class p on p.oid = f.confrelid join pg_namespace pn on pn.oid = p.relnamespace
where f.contype = 'f' and cn.nspname = 'public'
order by 1;
select format('  %s {%s%s%s  }', c.relname, E'\n',
  string_agg(format('    %s %s%s', regexp_replace(format_type(a.atttypid, null), '^.*\.|[^a-z0-9_]', '', 'g'), a.attname,
    case when a.attnum = any(pk.conkey) then ' PK' else '' end), E'\n' order by a.attnum), E'\n')
from pg_class c join pg_namespace n on n.oid = c.relnamespace
join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
left join pg_constraint pk on pk.conrelid = c.oid and pk.contype = 'p'
where n.nspname = 'public' and c.relkind = 'r'
group by c.relname order by c.relname;
