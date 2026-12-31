-- Aparência da loja: cor e tamanho das letras. Cor nula = automática.
alter table public.stores
  add column hero_text_color text check (hero_text_color ~ '^#[0-9a-fA-F]{6}$'),
  add column text_color text check (text_color ~ '^#[0-9a-fA-F]{6}$'),
  add column title_scale smallint not null default 100 check (title_scale between 80 and 130),
  add column text_scale smallint not null default 100 check (text_scale between 90 and 130);
grant update (hero_text_color, text_color, title_scale, text_scale) on public.stores to authenticated;
