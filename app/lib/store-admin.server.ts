import { data } from "react-router";
import { ok } from "./central.server";
import { loadStore, type Db } from "./panel.server";
import type { Range, Report } from "./report";

/** Loja e permissão: dono e administrador veem o dinheiro; atendente, não. */
export async function loadOwned(db: Db, userId: string, slug: string) {
  const { store, isAdmin, isMember } = await loadStore(db, userId, slug);
  const { data: member } = await db.from("store_members").select("role").eq("store_id", store.id).eq("user_id", userId).maybeSingle();
  const isOwner = member?.role === "owner";
  if (!isOwner && !isAdmin) throw data(null, { status: 404 });
  return { store, isOwner, isMember };
}

export async function report(db: Db, store: string, range: Range): Promise<Report> {
  const result = await db.rpc("store_report", { p_store: store, p_from: range.from, p_to: range.to });
  ok(result);
  return result.data as Report;
}
