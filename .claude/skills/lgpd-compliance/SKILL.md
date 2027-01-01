---
name: lgpd-compliance
description: LGPD no produto (bases legais, consentimento, cookies, retenção, exclusão e exportação de dados, política de privacidade). Use sempre que criar campo com dado pessoal, formulário, analytics, log, e-mail, push, compartilhamento com terceiro ou exclusão de conta.
---
# LGPD

Apoio de engenharia, não parecer jurídico: textos e prazos precisam de revisão de advogado antes do lançamento.

## Ao coletar um dado
Registrar em `docs/lgpd/inventario.md`: dado, finalidade, base legal (art. 7º), quem acessa, operadores, retenção. Sem finalidade, não coletar.
- Execução de contrato: pedido e entrega. Consentimento: marketing, analytics não essencial, recomendações personalizadas quando aplicável. Obrigação legal: fiscal e registros.
- Consentimento separado, desmarcado por padrão, versionado, revogável com a mesma facilidade.
- Observações do pedido podem revelar saúde ou religião (dado sensível): não usar para perfilamento.
- Loja e entregador veem só o necessário e só enquanto necessário.

## Direitos (art. 18)
Telas e fluxo para acesso, correção, exportação, exclusão e revogação, com verificação de identidade e registro do atendimento.

## Retenção (proposta, a validar)
Exclusão de conta anonimiza o perfil e apaga endereços e favoritos; pedidos e lançamentos ficam pelo prazo fiscal (referência: 5 anos). Registros de acesso à aplicação: 6 meses (Marco Civil, art. 15). Localização precisa: apagar após o pedido concluído, salvo disputa. Automatizar com job e testar.

## Incidentes e terceiros
Plano de resposta com responsável e prazo de comunicação à ANPD (Resolução CD/ANPD nº 15/2024; confirmar o prazo vigente). Listar operadores (Supabase, Cloudflare, pagamento, mapas, e-mail), região dos dados e transferência internacional. Publicar canal do encarregado.

## Checklist
- [ ] inventário atualizado  - [ ] sem dado pessoal em logs/URLs  - [ ] incluído na exportação e exclusão  - [ ] política de privacidade reflete a mudança
