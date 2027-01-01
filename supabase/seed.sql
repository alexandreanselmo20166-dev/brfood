-- Dados FICTÍCIOS para desenvolvimento local. Nunca rodar em produção.
insert into public.cuisines (slug, name) values
  ('pizza','Pizza'), ('lanches','Lanches'), ('brasileira','Brasileira'), ('japonesa','Japonesa'), ('doces','Doces');

insert into public.stores (slug, name, description, cuisine_id, status, location, city, state, delivery_radius_m, min_order_cents, theme_color)
select v.slug, v.name, v.descr, c.id, 'approved', extensions.st_geogfromtext(v.pt), 'Cidade Exemplo', 'SP', 5000, v.minimo, v.cor
from (values
  ('forno-exemplo','Forno Exemplo','Pizzaria fictícia','pizza','POINT(-46.6333 -23.5505)',3000,'#8a2b12'),
  ('chapa-modelo','Chapa Modelo','Lanchonete fictícia','lanches','POINT(-46.6400 -23.5550)',2000,'#1f4d3a')
) v(slug,name,descr,cozinha,pt,minimo,cor) join public.cuisines c on c.slug = v.cozinha;

insert into public.store_hours (store_id, weekday, opens, closes)
  select s.id, d, '18:00', '00:30' from public.stores s cross join generate_series(0,6) d;
insert into public.delivery_fee_tiers
  select s.id, f.m, f.fee from public.stores s cross join (values (2000,500),(5000,900)) f(m,fee);
insert into public.menu_categories (store_id, name)
  select id, case slug when 'forno-exemplo' then 'Pizzas' else 'Burgers' end from public.stores;
insert into public.products (store_id, category_id, name, description, price_cents, position)
  select m.store_id, m.id, v.name, v.descr, v.price, v.pos from public.menu_categories m
  join (values ('Pizzas','Margherita','Molho, mozarela e manjericão',4900,1),
               ('Pizzas','Calabresa','Calabresa e cebola',5200,2),
               ('Burgers','Clássico','Carne, queijo e picles',2800,1),
               ('Burgers','Vegetal','Grão-de-bico e salada',3000,2)) v(cat,name,descr,price,pos) on v.cat = m.name;
insert into public.option_groups (store_id, product_id, name, min_select, max_select)
  select store_id, id, 'Adicionais', 0, 3 from public.products;
insert into public.options (store_id, group_id, name, price_cents)
  select g.store_id, g.id, o.name, o.price from public.option_groups g
  cross join (values ('Queijo extra',500),('Molho da casa',200)) o(name,price);
