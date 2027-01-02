
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
      "push_subscriptions": {
  Row: { "created_at": string, "endpoint": string, "store_id": string, "user_id": string }
  Insert: { "created_at"?: string, "endpoint": string, "store_id": string, "user_id": string }
  Update: { "created_at"?: string, "endpoint"?: string, "store_id"?: string, "user_id"?: string }
  Relationships: []
},
            "addresses": {
                  Row: {
                    "city": string,"complement": string | null,"created_at": string,"id": string,"label": string,"location": unknown,"neighborhood": string,"number": string,"state": string,"street": string,"user_id": string,"zip": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city": string,"complement"?: string | null,"created_at"?: string,"id"?: string,"label"?: string,"location": unknown,"neighborhood": string,"number": string,"state": string,"street": string,"user_id"?: string,"zip": string
                  }
                  Update: {
                    "city"?: string,"complement"?: string | null,"created_at"?: string,"id"?: string,"label"?: string,"location"?: unknown,"neighborhood"?: string,"number"?: string,"state"?: string,"street"?: string,"user_id"?: string,"zip"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"data": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                },"coupon_redemptions": {
                  Row: {
                    "coupon_id": string,"order_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "coupon_id": string,"order_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "coupon_id"?: string,"order_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "coupon_redemptions_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coupon_redemptions_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"coupons": {
                  Row: {
                    "active": boolean,"code": string,"ends_at": string | null,"id": string,"max_redemptions": number | null,"min_order_cents": number,"per_user_limit": number,"starts_at": string,"store_id": string | null,"type": Database["public"]['Enums']["coupon_type"],"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"ends_at"?: string | null,"id"?: string,"max_redemptions"?: number | null,"min_order_cents"?: number,"per_user_limit"?: number,"starts_at"?: string,"store_id"?: string | null,"type": Database["public"]['Enums']["coupon_type"],"value": number
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"ends_at"?: string | null,"id"?: string,"max_redemptions"?: number | null,"min_order_cents"?: number,"per_user_limit"?: number,"starts_at"?: string,"store_id"?: string | null,"type"?: Database["public"]['Enums']["coupon_type"],"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "coupons_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"cuisines": {
                  Row: {
                    "id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"delivery_neighborhoods": {
                  Row: {
                    "fee_cents": number,"name": string,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fee_cents": number,"name": string,"store_id": string
                  }
                  Update: {
                    "fee_cents"?: number,"name"?: string,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "delivery_neighborhoods_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"delivery_fee_tiers": {
                  Row: {
                    "fee_cents": number,"max_distance_m": number,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fee_cents": number,"max_distance_m": number,"store_id": string
                  }
                  Update: {
                    "fee_cents"?: number,"max_distance_m"?: number,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "delivery_fee_tiers_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "store_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "store_id": string,"user_id"?: string
                  }
                  Update: {
                    "store_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"menu_categories": {
                  Row: {
                    "active": boolean,"id": string,"name": string,"position": number,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"id"?: string,"name": string,"position"?: number,"store_id": string
                  }
                  Update: {
                    "active"?: boolean,"id"?: string,"name"?: string,"position"?: number,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "menu_categories_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"option_groups": {
                  Row: {
                    "id": string,"max_select": number,"min_select": number,"name": string,"position": number,"price_rule": string,"product_id": string,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"max_select"?: number,"min_select"?: number,"name": string,"position"?: number,"price_rule"?: string,"product_id": string,"store_id": string
                  }
                  Update: {
                    "id"?: string,"max_select"?: number,"min_select"?: number,"name"?: string,"position"?: number,"price_rule"?: string,"product_id"?: string,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "option_groups_product_id_store_id_fkey"
      columns: ["product_id","store_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id","store_id"]
    }
                  ]
                },"options": {
                  Row: {
                    "available": boolean,"group_id": string,"id": string,"name": string,"position": number,"price_cents": number,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "available"?: boolean,"group_id": string,"id"?: string,"name": string,"position"?: number,"price_cents"?: number,"store_id": string
                  }
                  Update: {
                    "available"?: boolean,"group_id"?: string,"id"?: string,"name"?: string,"position"?: number,"price_cents"?: number,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "options_group_id_store_id_fkey"
      columns: ["group_id","store_id"]
isOneToOne: false
      referencedRelation: "option_groups"
      referencedColumns: ["id","store_id"]
    }
                  ]
                },"order_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"from_status": Database["public"]['Enums']["order_status"] | null,"id": number,"order_id": string,"reason": string | null,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: never,"order_id": string,"reason"?: string | null,"to_status": Database["public"]['Enums']["order_status"]
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["order_status"] | null,"id"?: never,"order_id"?: string,"reason"?: string | null,"to_status"?: Database["public"]['Enums']["order_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_events_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_financials": {
                  Row: {
                    "commission_bps": number,"commission_cents": number,"order_id": string,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "commission_bps": number,"commission_cents": number,"order_id": string,"store_id": string
                  }
                  Update: {
                    "commission_bps"?: number,"commission_cents"?: number,"order_id"?: string,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_financials_order_id_store_id_fkey"
      columns: ["order_id","store_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","store_id"]
    }
                  ]
                },"order_item_options": {
                  Row: {
                    "id": string,"name": string,"order_item_id": string,"price_cents": number,"quantity": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"order_item_id": string,"price_cents": number,"quantity"?: number
                  }
                  Update: {
                    "id"?: string,"name"?: string,"order_item_id"?: string,"price_cents"?: number,"quantity"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_item_options_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    }
                  ]
                },"store_customers": {
                  Row: {
                    "address": string | null,"first_order_at": string,"last_order_at": string,"name": string,"neighborhood": string | null,"phone": string,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"name": string,"neighborhood"?: string | null,"phone": string,"store_id": string
                  }
                  Update: {
                    "address"?: string | null,"name"?: string,"neighborhood"?: string | null,"phone"?: string,"store_id"?: string
                  }
                  Relationships: []
                },"order_items": {
                  Row: {
                    "id": string,"name": string,"notes": string | null,"order_id": string,"product_id": string | null,"quantity": number,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"notes"?: string | null,"order_id": string,"product_id"?: string | null,"quantity": number,"unit_price_cents": number
                  }
                  Update: {
                    "id"?: string,"name"?: string,"notes"?: string | null,"order_id"?: string,"product_id"?: string | null,"quantity"?: number,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "contact_name": string | null,"contact_phone": string | null,"created_at": string,"customer_id": string | null,"delivery_address": Json | null,"delivery_fee_cents": number,"discount_cents": number,"expires_at": string | null,"id": string,"idempotency_key": string,"paid_at": string | null, "refunded_at": string | null, "pix_code": string | null, "mp_payment_id": string | null, "notes": string | null,"number": number,"payment_method": Database["public"]['Enums']["payment_method"],"status": Database["public"]['Enums']["order_status"],"store_id": string,"subtotal_cents": number,"total_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"customer_id"?: string | null,"delivery_address"?: Json | null,"delivery_fee_cents": number,"discount_cents"?: number,"expires_at"?: string | null,"id"?: string,"idempotency_key": string,"paid_at"?: string | null, "refunded_at"?: string | null, "pix_code"?: string | null, "mp_payment_id"?: string | null, "notes"?: string | null,"number"?: never,"payment_method": Database["public"]['Enums']["payment_method"],"status"?: Database["public"]['Enums']["order_status"],"store_id": string,"subtotal_cents": number,"total_cents": number
                  }
                  Update: {
                    "contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"customer_id"?: string | null,"delivery_address"?: Json | null,"delivery_fee_cents"?: number,"discount_cents"?: number,"expires_at"?: string | null,"id"?: string,"idempotency_key"?: string,"paid_at"?: string | null, "refunded_at"?: string | null, "pix_code"?: string | null, "mp_payment_id"?: string | null, "notes"?: string | null,"number"?: never,"payment_method"?: Database["public"]['Enums']["payment_method"],"status"?: Database["public"]['Enums']["order_status"],"store_id"?: string,"subtotal_cents"?: number,"total_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "available": boolean,"category_id": string,"description": string,"id": string,"image_path": string | null,"ingredients": string[],"name": string,"position": number,"price_cents": number,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "available"?: boolean,"category_id": string,"description"?: string,"id"?: string,"image_path"?: string | null,"ingredients"?: string[],"name": string,"position"?: number,"price_cents": number,"store_id": string
                  }
                  Update: {
                    "available"?: boolean,"category_id"?: string,"description"?: string,"id"?: string,"image_path"?: string | null,"ingredients"?: string[],"name"?: string,"position"?: number,"price_cents"?: number,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_store_id_fkey"
      columns: ["category_id","store_id"]
isOneToOne: false
      referencedRelation: "menu_categories"
      referencedColumns: ["id","store_id"]
    },{
      foreignKeyName: "products_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name"?: string,"id": string,"phone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"reviews": {
                  Row: {
                    "comment": string | null,"created_at": string,"customer_id": string | null,"hidden": boolean,"order_id": string,"rating": number,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"customer_id"?: string | null,"hidden"?: boolean,"order_id": string,"rating": number,"store_id": string
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"customer_id"?: string | null,"hidden"?: boolean,"order_id"?: string,"rating"?: number,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_order_id_store_id_fkey"
      columns: ["order_id","store_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","store_id"]
    }
                  ]
                },"store_hour_exceptions": {
                  Row: {
                    "closed": boolean,"closes": string | null,"day": string,"opens": string | null,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed"?: boolean,"closes"?: string | null,"day": string,"opens"?: string | null,"store_id": string
                  }
                  Update: {
                    "closed"?: boolean,"closes"?: string | null,"day"?: string,"opens"?: string | null,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_hour_exceptions_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"store_hours": {
                  Row: {
                    "closes": string,"id": string,"opens": string,"store_id": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "closes": string,"id"?: string,"opens": string,"store_id": string,"weekday": number
                  }
                  Update: {
                    "closes"?: string,"id"?: string,"opens"?: string,"store_id"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_hours_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"store_members": {
                  Row: {
                    "role": Database["public"]['Enums']["member_role"],"store_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "role"?: Database["public"]['Enums']["member_role"],"store_id": string,"user_id": string
                  }
                  Update: {
                    "role"?: Database["public"]['Enums']["member_role"],"store_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_members_store_id_fkey"
      columns: ["store_id"]
isOneToOne: false
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"store_expenses": {
Row: { "amount_cents": number, "created_at": string, "day": string, "description": string, "id": string, "store_id": string }
Insert: { "amount_cents": number, "created_at"?: string, "day": string, "description": string, "id"?: string, "store_id": string }
Update: { "amount_cents"?: number, "created_at"?: string, "day"?: string, "description"?: string, "id"?: string, "store_id"?: string }
Relationships: []
},
"store_private": {
                  Row: {
                    "cnpj": string | null,"commission_bps": number | null,"legal_name": string | null,"payment_account_ref": string | null,"review_reason": string | null,"store_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cnpj"?: string | null,"commission_bps"?: number | null,"legal_name"?: string | null,"payment_account_ref"?: string | null,"review_reason"?: string | null,"store_id": string
                  }
                  Update: {
                    "cnpj"?: string | null,"commission_bps"?: number | null,"legal_name"?: string | null,"payment_account_ref"?: string | null,"review_reason"?: string | null,"store_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_private_store_id_fkey"
      columns: ["store_id"]
isOneToOne: true
      referencedRelation: "stores"
      referencedColumns: ["id"]
    }
                  ]
                },"stores": {
                  Row: {
                    "address_line": string,"city": string,"cover_path": string | null,"created_at": string,"created_by": string | null,"cuisine_id": string | null,"delivery_radius_m": number,"description": string,"id": string,"is_paused": boolean,"location": unknown,"logo_path": string | null,"min_order_cents": number,"name": string,"pix_auto": boolean, "phone": string | null,"pix_key": string | null,"prep_time_minutes": number,"slug": string,"state": string | null,"status": Database["public"]['Enums']["store_status"],"theme_color": string | null,"font": string, "hero_text_color": string | null,"text_color": string | null,"title_scale": number,"text_scale": number,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line"?: string,"city"?: string,"cover_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"cuisine_id"?: string | null,"delivery_radius_m"?: number,"description"?: string,"id"?: string,"is_paused"?: boolean,"location"?: unknown,"logo_path"?: string | null,"min_order_cents"?: number,"name": string,"pix_auto"?: boolean, "phone"?: string | null,"pix_key"?: string | null,"prep_time_minutes"?: number,"slug": string,"state"?: string | null,"status"?: Database["public"]['Enums']["store_status"],"theme_color"?: string | null,"font"?: string, "hero_text_color"?: string | null,"text_color"?: string | null,"title_scale"?: number,"text_scale"?: number,"timezone"?: string
                  }
                  Update: {
                    "address_line"?: string,"city"?: string,"cover_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"cuisine_id"?: string | null,"delivery_radius_m"?: number,"description"?: string,"id"?: string,"is_paused"?: boolean,"location"?: unknown,"logo_path"?: string | null,"min_order_cents"?: number,"name"?: string,"pix_auto"?: boolean, "phone"?: string | null,"pix_key"?: string | null,"prep_time_minutes"?: number,"slug"?: string,"state"?: string | null,"status"?: Database["public"]['Enums']["store_status"],"theme_color"?: string | null,"font"?: string, "hero_text_color"?: string | null,"text_color"?: string | null,"title_scale"?: number,"text_scale"?: number,"timezone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stores_cuisine_id_fkey"
      columns: ["cuisine_id"]
isOneToOne: false
      referencedRelation: "cuisines"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "store_customer_list": {
              Row: {
                "address": string | null,"last_order_at": string | null,"name": string | null,"neighborhood": string | null,"orders_count": number | null,"phone": string | null,"store_id": string | null,"total_cents": number | null
              }
              ComputedFields: never
              Relationships: []
            }
          }
          Functions: {
            "is_platform_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_stores":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_people":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_set_paid_until":
{ Args: { "p_date": string,"p_store": string }; Returns: undefined
                           },
"admin_set_access":
{ Args: { "p_allowed": boolean,"p_email": string }; Returns: undefined
                           },
"admin_add_owner":
{ Args: { "p_email": string,"p_store": string }; Returns: undefined
                           },
"store_report":
{ Args: { "p_from": string,"p_store": string,"p_to": string }; Returns: Json
                           },
"admin_requests":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_decide_request":
{ Args: { "p_approve": boolean,"p_id": string }; Returns: undefined
                           },
"panel_access":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_create_store":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"place_order":
{ Args: { "p_address": string,"p_delivery": boolean,"p_distance_m": number,"p_expected_total": number,"p_items": Json,"p_key": string,"p_name": string,"p_neighborhood"?: string,"p_notes": string,"p_payment": Database["public"]['Enums']["payment_method"],"p_phone": string,"p_slug": string }; Returns: Json
                           },
"review_store":
{ Args: { "p_commission_bps"?: number,"p_reason"?: string,"p_status": Database["public"]['Enums']["store_status"],"p_store": string }; Returns: undefined
                           },
"stores_nearby":
{ Args: { "p_lat": number,"p_lng": number }; Returns: {
              "distance_m": number,"fee_cents": number,"id": string,"is_paused": boolean,"name": string,"slug": string
            }[]
                           },
"submit_store":
{ Args: { "p_store": string }; Returns: undefined
                           },
"transition_order":
{ Args: { "p_order": string,"p_reason"?: string,"p_to": Database["public"]['Enums']["order_status"] }; Returns: Database["public"]['Enums']["order_status"]
                           }
          }
          Enums: {
            "coupon_type": "percent"|"fixed","member_role": "owner"|"staff","order_status": "aguardando_pagamento"|"recebido"|"pago"|"aceito"|"em_preparo"|"pronto"|"saiu_para_entrega"|"entregue"|"expirado"|"recusado"|"cancelado","payment_method": "pix"|"card"|"cash","store_status": "draft"|"pending"|"approved"|"rejected"|"suspended"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "coupon_type": ["percent", "fixed"],"member_role": ["owner", "staff"],"order_status": ["aguardando_pagamento", "recebido", "pago", "aceito", "em_preparo", "pronto", "saiu_para_entrega", "entregue", "expirado", "recusado", "cancelado"],"payment_method": ["pix", "card", "cash"],"store_status": ["draft", "pending", "approved", "rejected", "suspended"]
          }
        }
} as const
