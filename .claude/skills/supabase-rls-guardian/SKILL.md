---
name: supabase-rls-guardian
description: Segurança de dados multi-tenant no Supabase. Use SEMPRE que for criar ou alterar tabela, view, função SQL, trigger, bucket, canal Realtime, Edge Function ou query que use chave secreta/service_role, mesmo que ninguém mencione "RLS" ou "segurança".
---
# Guardião de RLS

Qualquer pessoa pode chamar a Data API com a chave pública. O banco, e não a interface, é quem isola lojas e clientes.

## Papéis
| Papel | Pode |
|---|---|
| anon | ler catálogo de lojas aprovadas e ativas |
| cliente | os próprios perfil, endereços, pedidos, favoritos, avaliações |
| lojista | dados das lojas em que é membro (`store_members`), pedidos dessas lojas |
| entregador (fase 2) | somente entregas atribuídas a ele |
| admin | gestão e moderação, sempre auditado |

Papel global fica em `app_metadata` ou tabela protegida, nunca em `user_metadata` (o usuário edita). Vínculo com loja é consultado em `store_members`, porque claim em JWT fica desatualizada até o refresh.

## Toda tabela nasce assim (na MESMA migration)
1. `enable row level security`.
2. `revoke all ... from anon, authenticated` e depois `grant` só do necessário (GRANT controla a tabela e colunas; RLS controla linhas).
3. Uma política por operação e papel, com `to anon|authenticated`; nada de `auth.role()`.
4. `using` e `with check` em UPDATE. UPDATE precisa de política de SELECT.
5. `(select auth.uid())` entre parênteses (avaliado uma vez) e índice em toda coluna usada em política.
6. Teste pgTAP em `supabase/tests/`.

Modelo de SQL e de teste: `references/padroes.md`.

## Armadilhas
- View: `with (security_invoker = true)`.
- `security definer`: só quando inevitável, em schema `private`, `set search_path = ''`, checando `auth.uid()`, com `revoke execute from public`.
- RLS não protege colunas: comissão, status de aprovação, total do pedido e dados de repasse não têm GRANT de escrita para o cliente; mudam por função ou servidor.
- Storage: upsert exige políticas de INSERT, SELECT e UPDATE.
- Realtime: canal privado com políticas; testar que loja A não recebe evento da loja B.
- Chave secreta/service_role: só em Worker ou Edge Function, e a função valida o chamador antes de usar.

## Testes obrigatórios por tabela
Para anon, dono, outro usuário do mesmo papel, lojista de outra loja e admin: SELECT, INSERT, UPDATE, DELETE permitidos E negados. Inclua tentativa de trocar `store_id`/`user_id` (sequestro de linha).

## Checklist antes do merge
- [ ] `psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/rls_audit.sql` sem linhas
- [ ] `supabase test db` verde
- [ ] advisors de segurança e performance sem alerta aberto
- [ ] tipos TypeScript regenerados e commitados
- [ ] nenhum segredo no diff

O Supabase muda com frequência: confira o changelog e a documentação atual antes de usar um recurso.
