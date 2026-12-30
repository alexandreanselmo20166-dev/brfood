import { check, type Db } from "./panel.server";

/** Grava os adicionais no grupo "Adicionais" do produto, criando o grupo se preciso. */
export async function addExtras(db: Db, storeId: string, productId: string, extras: { name: string; cents: number }[]) {
  if (extras.length === 0) return;
  const found = await db.from("option_groups").select("id,options(id)")
    .eq("product_id", productId).eq("store_id", storeId).eq("name", "Adicionais").eq("price_rule", "sum").limit(1).maybeSingle();
  check(found);
  const max_select = Math.min(20, (found.data?.options.length ?? 0) + extras.length);
  let groupId = found.data?.id;
  if (groupId) {
    check(await db.from("option_groups").update({ max_select }).eq("id", groupId).eq("store_id", storeId).select("id"));
  } else {
    const created = await db.from("option_groups")
      .insert({ store_id: storeId, product_id: productId, name: "Adicionais", min_select: 0, max_select, price_rule: "sum", position: 90 })
      .select("id").single();
    check(created);
    groupId = created.data?.id;
  }
  if (!groupId) return;
  check(await db.from("options").insert(extras.map((e) => ({ store_id: storeId, group_id: groupId, name: e.name, price_cents: e.cents }))).select("id"));
}
