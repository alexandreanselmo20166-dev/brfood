# Modelo de dados

Diagrama gerado do banco com `scripts/er.sql`. Não editar o bloco à mão.

## Regras principais
- Cada loja é um inquilino: `store_id` em tudo que é da loja, com FKs compostas que impedem misturar lojas.
- Um pedido tem uma única loja; nomes e preços são copiados para o pedido.
- O cliente não cria nem edita pedido direto no banco: isso é feito pelo servidor (Fase 4).
- Status do pedido só muda por `transition_order`; aprovação de loja só por `review_store`.
- A loja só enxerga o pedido depois de pago; comissão e CNPJ ficam em tabelas separadas.
- Exclusão de conta apaga os dados pessoais do pedido e mantém os valores.
- Tabelas de pagamento e webhooks entram na Fase 6.

## Diagrama
```mermaid
erDiagram
  auth_users ||--o{ addresses : "user_id"
  auth_users ||--o{ coupon_redemptions : "user_id"
  auth_users ||--o{ favorites : "user_id"
  auth_users ||--o{ orders : "customer_id"
  auth_users ||--o{ profiles : "id"
  auth_users ||--o{ reviews : "customer_id"
  auth_users ||--o{ store_members : "user_id"
  auth_users ||--o{ stores : "created_by"
  coupons ||--o{ coupon_redemptions : "coupon_id"
  cuisines ||--o{ stores : "cuisine_id"
  menu_categories ||--o{ products : "category_id, store_id"
  option_groups ||--o{ options : "group_id, store_id"
  order_items ||--o{ order_item_options : "order_item_id"
  orders ||--o{ coupon_redemptions : "order_id"
  orders ||--o{ order_events : "order_id"
  orders ||--o{ order_financials : "order_id, store_id"
  orders ||--o{ order_items : "order_id"
  orders ||--o{ reviews : "order_id, store_id"
  products ||--o{ option_groups : "product_id, store_id"
  products ||--o{ order_items : "product_id"
  stores ||--o{ coupons : "store_id"
  stores ||--o{ delivery_fee_tiers : "store_id"
  stores ||--o{ favorites : "store_id"
  stores ||--o{ menu_categories : "store_id"
  stores ||--o{ orders : "store_id"
  stores ||--o{ products : "store_id"
  stores ||--o{ store_hour_exceptions : "store_id"
  stores ||--o{ store_hours : "store_id"
  stores ||--o{ store_members : "store_id"
  stores ||--o{ store_private : "store_id"
  addresses {
    uuid id PK
    uuid user_id
    text label
    text street
    text number
    text complement
    text neighborhood
    text city
    character state
    text zip
    geography location
    timestampwithtimezone created_at
  }
  audit_log {
    bigint id PK
    uuid actor_id
    text action
    text entity
    uuid entity_id
    jsonb data
    timestampwithtimezone created_at
  }
  coupon_redemptions {
    uuid order_id PK
    uuid coupon_id
    uuid user_id
  }
  coupons {
    uuid id PK
    text code
    uuid store_id
    coupon_type type
    integer value
    integer min_order_cents
    integer max_redemptions
    integer per_user_limit
    timestampwithtimezone starts_at
    timestampwithtimezone ends_at
    boolean active
  }
  cuisines {
    uuid id PK
    text slug
    text name
  }
  delivery_fee_tiers {
    uuid store_id PK
    integer max_distance_m PK
    integer fee_cents
  }
  favorites {
    uuid user_id PK
    uuid store_id PK
  }
  menu_categories {
    uuid id PK
    uuid store_id
    text name
    integer position
    boolean active
  }
  option_groups {
    uuid id PK
    uuid store_id
    uuid product_id
    text name
    integer min_select
    integer max_select
    integer position
  }
  options {
    uuid id PK
    uuid store_id
    uuid group_id
    text name
    integer price_cents
    boolean available
    integer position
  }
  order_events {
    bigint id PK
    uuid order_id
    order_status from_status
    order_status to_status
    uuid actor_id
    text reason
    timestampwithtimezone created_at
  }
  order_financials {
    uuid order_id PK
    uuid store_id
    integer commission_bps
    integer commission_cents
  }
  order_item_options {
    uuid id PK
    uuid order_item_id
    text name
    integer price_cents
    integer quantity
  }
  order_items {
    uuid id PK
    uuid order_id
    uuid product_id
    text name
    integer unit_price_cents
    integer quantity
    text notes
  }
  orders {
    uuid id PK
    bigint number
    uuid customer_id
    uuid store_id
    order_status status
    payment_method payment_method
    integer subtotal_cents
    integer delivery_fee_cents
    integer discount_cents
    integer total_cents
    text contact_name
    text contact_phone
    jsonb delivery_address
    text notes
    uuid idempotency_key
    timestampwithtimezone expires_at
    timestampwithtimezone created_at
  }
  products {
    uuid id PK
    uuid store_id
    uuid category_id
    text name
    text description
    integer price_cents
    text image_path
    boolean available
    integer position
  }
  profiles {
    uuid id PK
    text full_name
    text phone
    timestampwithtimezone created_at
  }
  reviews {
    uuid order_id PK
    uuid store_id
    uuid customer_id
    smallint rating
    text comment
    boolean hidden
    timestampwithtimezone created_at
  }
  store_hour_exceptions {
    uuid store_id PK
    date day PK
    boolean closed
    timewithouttimezone opens
    timewithouttimezone closes
  }
  store_hours {
    uuid id PK
    uuid store_id
    smallint weekday
    timewithouttimezone opens
    timewithouttimezone closes
  }
  store_members {
    uuid store_id PK
    uuid user_id PK
    member_role role
  }
  store_private {
    uuid store_id PK
    text legal_name
    text cnpj
    integer commission_bps
    text payment_account_ref
    text review_reason
  }
  stores {
    uuid id PK
    text slug
    text name
    text description
    uuid cuisine_id
    store_status status
    text logo_path
    text cover_path
    text theme_color
    text phone
    text timezone
    text address_line
    text city
    character state
    geography location
    integer delivery_radius_m
    integer min_order_cents
    integer prep_time_minutes
    boolean is_paused
    uuid created_by
    timestampwithtimezone created_at
  }
```
