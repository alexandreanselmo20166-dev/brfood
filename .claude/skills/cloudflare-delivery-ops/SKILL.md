---
name: cloudflare-delivery-ops
description: Deploy, ambientes, CI/CD, segredos, imagens no R2, cache, rate limiting, Turnstile, antifraude e observabilidade na Cloudflare. Use ao mexer em wrangler, GitHub Actions, variáveis, upload de imagem, rotas públicas, login, cadastro, checkout, logs ou alertas.
---
# Operação na Cloudflare

APIs e CLI mudam: confira a documentação atual antes de configurar. Novos apps vão em Workers com Static Assets, não em Pages.

## Ambientes
| Ambiente | Worker | Supabase |
|---|---|---|
| dev | local (workerd) | `supabase start` |
| preview por PR | versão de preview | branch ou projeto de staging, só dados falsos |
| produção | produção | projeto próprio |
Migrations só pelo CI, em ordem, sempre compatíveis com a versão anterior do código (expandir, depois remover). Deploy de produção exige aprovação no GitHub Environment. PR de fork não recebe segredos.

## Segredos
Públicos: URL do Supabase, chave publishable, site key do Turnstile. Secretos (GitHub Secrets e Workers secrets): chave secreta, pagamentos, webhooks. Local em `.dev.vars` no `.gitignore`. O usuário cadastra nos painéis; nunca pedir valor no chat.

## Imagens e cache
Upload por URL assinada de curta duração; validar tipo por conteúdo e tamanho; remover EXIF (localização); nome imutável com hash; redimensionar em tamanhos fixos (verificar custo do Cloudflare Images antes). Nunca cachear resposta autenticada na borda.

## Proteção
Turnstile com validação server-side em cadastro, login e checkout; rate limit por IP e usuário; WAF; limite de cupom por conta, telefone e dispositivo; cabeçalhos CSP, HSTS, `Referrer-Policy`.

## Observabilidade
Logs estruturados com `request_id`, sem dado pessoal; captura de erros no cliente e no Worker; alertas para taxa de 5xx, webhook falhando, pedido pago sem aceite e divergência de conciliação.
