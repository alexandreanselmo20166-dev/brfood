-- Valores novos precisam ser confirmados antes de serem usados (migration separada).
alter type public.order_status add value if not exists 'recebido' before 'pago';
alter type public.payment_method add value if not exists 'cash';
