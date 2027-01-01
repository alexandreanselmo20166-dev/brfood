import type { Row } from "./extras";
import { FormError } from "./forms";
import { check, type Db } from "./panel.server";

const EXTRAS = { name: "Adicionais", min_select: 0, position: 90 };
const SIZES = { name: "Tamanho", min_select: 1, position: 0 };

async function findGroup(db: Db, storeId: string, productId: string, name: string) {
  const found = await db.from("option_groups").select("id,options(id,price_cents)")
    .eq("product_id", productId).eq("store_id", storeId).eq("name", name).eq("price_rule", "sum").limit(1).maybeSingle();
  check(found);
  return found.data;
}

/** Acrescenta opções ao grupo, criando o grupo se preciso. */
async function addToGroup(db: Db, storeId: string, productId: string, kind: typeof EXTRAS, rows: Row[], maxSelect: (total: number) => number) {
  const found = await findGroup(db, storeId, productId, kind.name);
  const max_select = maxSelect((found?.options.length ?? 0) + rows.length);
  let groupId = found?.id;
  if (groupId) {
    check(await db.from("option_groups").update({ max_select, min_select: kind.min_select }).eq("id", groupId).eq("store_id", storeId).select("id"));
  } else {
    const created = await db.from("option_groups")
      .insert({ store_id: storeId, product_id: productId, ...kind, max_select, price_rule: "sum" }).select("id").single();
    check(created);
    groupId = created.data?.id;
  }
  if (!groupId) return;
  check(await db.from("options").insert(rows.map((r) => ({ store_id: storeId, group_id: groupId, name: r.name, price_cents: r.cents }))).select("id"));
}

export async function addExtras(db: Db, storeId: string, productId: string, extras: Row[]) {
  if (extras.length > 0) await addToGroup(db, storeId, productId, EXTRAS, extras, (total) => Math.min(20, total));
}

/**
 * Com tamanhos, o preço passa a ser o de cada tamanho e o preço base do produto vira zero.
 * Se o produto já tinha preço base, ele é somado aos tamanhos antigos para os valores não mudarem.
 */
export async function addSizes(db: Db, storeId: string, productId: string, sizes: Row[]) {
  if (sizes.length === 0) return;
  const product = await db.from("products").select("price_cents").eq("id", productId).eq("store_id", storeId).maybeSingle();
  check(product);
  if (!product.data) throw new FormError("Produto não encontrado.");
  const base = product.data.price_cents;
  if (base > 0) {
    for (const old of (await findGroup(db, storeId, productId, SIZES.name))?.options ?? []) {
      check(await db.from("options").update({ price_cents: old.price_cents + base }).eq("id", old.id).eq("store_id", storeId).select("id"));
    }
  }
  await addToGroup(db, storeId, productId, SIZES, sizes, () => 1);
  check(await db.from("products").update({ price_cents: 0 }).eq("id", productId).eq("store_id", storeId).select("id"));
}

/**
 * Apaga uma opção. No último tamanho, o grupo sai junto (um grupo obrigatório vazio impediria a venda)
 * e o produto fica com o preço desse tamanho, para não passar a sair de graça.
 */
export async function removeOption(db: Db, storeId: string, optionId: string) {
  const found = await db.from("options").select("group_id,price_cents,option_groups(product_id,name,options(id))")
    .eq("id", optionId).eq("store_id", storeId).maybeSingle();
  check(found);
  const group = found.data?.option_groups;
  if (!found.data || !group) throw new FormError("Opção não encontrada.");
  if (group.name !== SIZES.name || group.options.length > 1) {
    check(await db.from("options").delete().eq("id", optionId).eq("store_id", storeId).select("id"));
    return;
  }
  const product = await db.from("products").select("price_cents").eq("id", group.product_id).eq("store_id", storeId).single();
  check(product);
  check(await db.from("products").update({ price_cents: (product.data?.price_cents ?? 0) + found.data.price_cents })
    .eq("id", group.product_id).eq("store_id", storeId).select("id"));
  check(await db.from("option_groups").delete().eq("id", found.data.group_id).eq("store_id", storeId).select("id"));
}
