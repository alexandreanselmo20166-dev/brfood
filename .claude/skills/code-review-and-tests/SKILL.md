---
name: code-review-and-tests
description: Padrão de testes (unitários, integração, pgTAP, Playwright), revisão de PR e definição de pronto. Use ao implementar qualquer funcionalidade ou correção, antes de commit, ao abrir ou revisar PR e quando um teste falhar.
---
# Testes e revisão

## Pirâmide
- Unitário (Vitest): preço, frete, cupom, comissão, horários, máquina de estados. Funções puras.
- Banco (pgTAP, `supabase test db`): RLS, constraints, funções.
- Integração: actions/loaders e webhooks contra Supabase local.
- E2E (Playwright, viewport de celular): cadastro, pedido Pix, pedido cartão, lojista aceita e despacha, isolamento entre lojas. Sandbox do provedor, nunca produção.

Correção de bug começa com um teste que falha. Seletores por papel e nome acessível. Sem `sleep`; teste instável é bug.

## Revisão (nesta ordem)
1. Segurança e isolamento (`supabase-rls-guardian`)
2. Correção e casos de borda (dinheiro, concorrência, fuso `America/Sao_Paulo`)
3. Testes provam o comportamento?
4. Simplicidade; TypeScript estrito sem `any` nem `@ts-ignore` injustificado; validação de entrada com schema nas bordas
5. Interface, acessibilidade, orçamento (`web-quality-audit`)

## Pronto
- [ ] lint, typecheck, testes e build verdes no CI
- [ ] estados de carregando, vazio, erro e sem conexão
- [ ] migration aplicável em banco limpo e tipos regenerados
- [ ] logs úteis sem dado pessoal
- [ ] PR diz o que mudou, por quê, como validar, riscos e como reverter
Informe falhas com a saída real e o que foi pulado.
