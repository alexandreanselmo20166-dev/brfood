-- Imagens das lojas (logo, capa e fotos de produto).
-- Bucket público para leitura pelo link; escrever e apagar só a equipe da loja, na própria pasta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', true, 2097152, array['image/jpeg','image/png','image/webp']);

-- Caminho sempre <id da loja>/<arquivo>. SVG fica de fora de propósito (pode carregar script).
create function private.can_manage_image(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
    then private.is_store_member(split_part(p_name, '/', 1)::uuid) else false end
$$;
revoke all on function private.can_manage_image(text) from public;
grant execute on function private.can_manage_image(text) to authenticated;

create policy imagens_sel on storage.objects for select to authenticated
  using (bucket_id = 'imagens' and private.can_manage_image(name));
create policy imagens_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'imagens' and private.can_manage_image(name));
create policy imagens_del on storage.objects for delete to authenticated
  using (bucket_id = 'imagens' and private.can_manage_image(name));

-- Uma loja não pode apontar para a imagem de outra.
alter table public.stores add constraint stores_imagens_da_loja check (
  (logo_path is null or starts_with(logo_path, id::text || '/')) and
  (cover_path is null or starts_with(cover_path, id::text || '/')));
alter table public.products add constraint products_imagem_da_loja check (
  image_path is null or starts_with(image_path, store_id::text || '/'));
