-- Tipo de letra dos títulos, escolhido pela loja.
alter table public.stores add column font text not null default 'cartaz'
  check (font in ('cartaz','classica','elegante','manuscrita','arredondada','moderna'));
grant update (font) on public.stores to authenticated;
