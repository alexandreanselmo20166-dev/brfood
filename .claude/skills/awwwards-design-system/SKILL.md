---
name: awwwards-design-system
description: Sistema de design do produto (tokens, tipografia, grid, motion, microinterações, fotografia, modo escuro, avaliação visual). Use junto com frontend-design em QUALQUER trabalho de interface, inclusive ajuste pequeno de componente, estado vazio ou skeleton.
---
# Design system

Use sempre com `frontend-design`. Se a direção visual ainda não foi aprovada (tabela de tokens abaixo vazia), não invente uma: apresente 3 direções e peça a escolha.

## Tokens (preencher na Fase 3, após aprovação)
Direção aprovada: **Azulejo** (modernismo brasileiro: calmo, geométrico, confiável).
- Cores: cobalto `#1b3fb5`, folha `#1f7a4d`, manga `#ffa41b`, louça `#fbfcff`, noite `#0e1433`.
- Tipos: Bricolage Grotesque 700 (títulos), Instrument Sans 400/600 (texto), servidas por nós.
- Assinatura: painel de azulejos (`app/components/Tiles.tsx`), que se reencaixa quando o conteúdo muda. Cantos "folha" (dois cantos opostos arredondados).
- Voz: gentil e clara, sem gíria.
Arquivo-fonte: `app/styles/tokens.css` (variáveis CSS; temas claro e escuro). Componentes usam só tokens semânticos, nunca hex ou px soltos.
Grupos: cor, tipo (display e texto, escala fluida com `clamp`), espaço (base 4px), raio, elevação, duração, easing, z-index.

## Layout
Mobile-first a partir de 360px; 4 colunas no celular, 12 no desktop. Ações principais na zona do polegar; alvos de toque de 44px; todo gesto tem alternativa em botão.

## Motion
- Cada animação responde: o que ela ajuda a entender?
- Padrão: CSS e View Transitions. `motion` para gestos e layout. GSAP/Lenis só na home e em chunk separado. WebGL apenas com prova de que o orçamento se mantém.
- Referência de duração: feedback 100–150ms, componente 200–300ms, tela até 400ms. Animar só `transform` e `opacity`.
- Sem scroll sequestrado em checkout, cardápio e painel.
- `prefers-reduced-motion`: remover deslocamento e parallax, manter o significado.

## Conteúdo
Fotografia de comida é o protagonista: proporções fixas, placeholder de cor dominante, alt descritivo. Planejar o caso de loja com foto ruim ou sem foto. Skeleton com a geometria exata do conteúdo. Texto em pt-BR, direto; erro diz como resolver.

## Avaliação (nota 0–10 com justificativa e captura de tela)
| Critério | Peso | Perguntas |
|---|---|---|
| Design | 40% | hierarquia, tipografia, consistência, autoria |
| Usabilidade | 30% | pedir com uma mão, estados completos, velocidade, WCAG |
| Criatividade | 20% | há uma ideia reconhecível que não é template? |
| Conteúdo | 10% | texto e imagem ajudam a decidir? |
Meta interna: média ponderada ≥ 8. É autoavaliação, não previsão de prêmio.
Capturar 360×800 e 1440×900, claro e escuro, antes de dar nota.
