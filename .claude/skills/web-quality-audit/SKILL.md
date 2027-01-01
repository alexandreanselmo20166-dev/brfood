---
name: web-quality-audit
description: Auditoria de performance, Core Web Vitals, Lighthouse, acessibilidade WCAG 2.2 AA, SEO e bundle size com metas numéricas. Use antes de todo PR com interface, ao fim de cada fase e quando algo parecer lento, mesmo que só peçam "dá uma olhada na página".
---
# Auditoria de qualidade

## Metas
| Métrica | Meta | Onde medir |
|---|---|---|
| LCP | < 2,0 s (4G, celular) | laboratório e campo p75 |
| CLS | < 0,05 | laboratório e campo p75 |
| INP | < 200 ms | campo (`web-vitals`); no laboratório usar TBT < 200 ms como indício |
| Lighthouse (4 categorias) | ≥ 95 | mobile, build de produção, mediana de 5 execuções |
| JS inicial por rota (gzip) | ≤ 130 KB cliente; ≤ 220 KB painel | relatório de build |
| CSS inicial (gzip) | ≤ 30 KB | relatório de build |
| Imagem de destaque | ≤ 120 KB, AVIF/WebP, com `srcset` | rede |
| Fontes | ≤ 2 famílias, ≤ 100 KB, self-hosted | rede |

Os limites de bytes são orçamento inicial do projeto; revisar com medições reais.

## Procedimento
1. Build de produção ou preview do PR (nunca o servidor de dev).
2. Lighthouse CI nas rotas: home, busca, loja, carrinho, checkout, login, painel de pedidos.
3. axe via Playwright em cada rota e estado (modal, carrinho aberto, erro, escuro).
4. Manual: só teclado, leitor de tela no fluxo de compra, zoom 200%, reflow em 320px, reduced motion, foco não encoberto (2.4.11), alternativa a arrastar (2.5.7).
5. SEO: title e description por loja, canonical, sitemap, JSON-LD `Restaurant`/`Menu`, Open Graph; painel e checkout `noindex`.

## Relatório
Tabela rota × métrica × meta × resultado, com o comando usado. Nota automática não prova acessibilidade. O que não foi medido aparece como "não medido"; nunca estimar.
