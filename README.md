# brfood

Marketplace de delivery para o Brasil (nome provisório). Estado: Fase 1, fundação.

React Router 8 (SSR) em Cloudflare Workers · Supabase · TypeScript estrito.

## Rodar localmente
Requer Node 22.22+ e, para o banco, Docker.

```bash
npm ci
npm run db:start
npm run dev
```

## Verificações
`npm run lint` · `npm run typecheck` · `npm test` · `npm run test:e2e` · `npm run db:test`

`/health` mostra o estado do app e da conexão com o Supabase.

## Ambientes
| Ambiente | Worker | Supabase | Como publica |
|---|---|---|---|
| dev | local | local (Docker) | `npm run dev` |
| preview/staging | `brfood-preview` | `brfood-dev` (sa-east-1) | PR gera prévia; push na main publica |
| produção | `brfood` | ainda não criado | manual: Actions → CI/CD → Run workflow |

## Segredos do GitHub
Cadastrar em Settings → Secrets and variables → Actions. Nunca commitar nem enviar por chat.

| Nome | Onde obter |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare → My Profile → API Tokens, modelo "Edit Cloudflare Workers" |
| `CLOUDFLARE_ACCOUNT_ID` | painel da Cloudflare, na área de Workers |
| `SUPABASE_ACCESS_TOKEN` | Supabase → Account → Access Tokens (escopo só neste projeto) |
| `SUPABASE_DB_PASSWORD` | Supabase → projeto → configurações de banco → redefinir senha |

Sem eles o CI continua verde e as etapas de publicação são puladas com aviso.
Os dois do Supabase só passam a ser necessários quando houver migrations (Fase 2).

A URL e a chave "publishable" em `wrangler.jsonc` são públicas por natureza.
