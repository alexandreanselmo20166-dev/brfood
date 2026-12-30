# Inventário de dados pessoais (proposta, a revisar com advogado)

| Dado (tabela) | Finalidade | Base legal (art. 7º) | Quem acessa | Retenção |
|---|---|---|---|---|
| nome e telefone (profiles) | conta e contato | contrato | titular, admin | até excluir a conta |
| endereço e localização (addresses) | entrega | contrato | titular | até excluir a conta |
| contato, endereço e observações (orders, order_items) | entregar o pedido | contrato | titular, loja após pagamento, admin | anonimizado na exclusão da conta; job por prazo pendente |
| valores do pedido (orders, order_financials) | fiscal e repasse | obrigação legal | titular (sem comissão), loja, admin | referência de 5 anos |
| avaliação (reviews) | reputação da loja | contrato | público, sem identificar o autor | comentário removido na exclusão da conta |
| CNPJ e razão social (store_private) | cadastro e repasse | contrato e obrigação legal | dono da loja, admin | enquanto houver relação e prazo legal |

Operadores previstos: Supabase (banco em São Paulo), Cloudflare (hospedagem), provedor de pagamento (a definir).

Pendências: e-mail fica no Supabase Auth e entra na exportação; telas de exportação e exclusão;
apagar endereço do pedido após a conclusão; observações podem conter dado sensível e não são usadas para perfil.
