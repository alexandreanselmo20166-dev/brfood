import { FormError } from "./forms";
import type { SupabaseClient } from "@supabase/supabase-js";

type Db = Pick<SupabaseClient, "storage">;

const MAX_BYTES = 2 * 1024 * 1024;

/** Confere o conteúdo do arquivo (não o nome nem o tipo informado pelo navegador). */
export function imageType(bytes: Uint8Array): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  const at = (offset: number, text: string) => [...text].every((c, i) => bytes[offset + i] === c.charCodeAt(0));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes[0] === 0x89 && at(1, "PNG")) return { ext: "png", mime: "image/png" };
  if (at(0, "RIFF") && at(8, "WEBP")) return { ext: "webp", mime: "image/webp" };
  return null;
}

/** Arquivo escolhido no campo, ou null se o campo veio vazio. */
export async function readImage(form: FormData, field: string) {
  const file = form.get(field);
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_BYTES) throw new FormError("A imagem passou de 2 MB. Escolha uma menor.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) throw new FormError("Use uma imagem JPG, PNG ou WebP.");
  return { bytes, ...type };
}

export async function saveImage(db: Db, storeId: string, image: NonNullable<Awaited<ReturnType<typeof readImage>>>) {
  const path = `${storeId}/${crypto.randomUUID()}.${image.ext}`;
  const { error } = await db.storage.from("imagens").upload(path, image.bytes, { contentType: image.mime, cacheControl: "31536000" });
  if (error) {
    console.error("imagem:", error.message);
    throw new FormError("Não foi possível enviar a imagem. Tente de novo.");
  }
  return path;
}

/** Limpeza do arquivo antigo. Falhar aqui só deixa sobra no armazenamento, não perde nada. */
export async function removeImage(db: Db, path: string | null) {
  if (!path) return;
  // A logo redonda guarda "?forma=redondo" depois do nome do arquivo.
  const { error } = await db.storage.from("imagens").remove([path.replace(/\?.*$/, "")]);
  if (error) console.error("imagem:", error.message);
}
