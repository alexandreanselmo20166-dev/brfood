import { dbContext, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import type { Route } from "./+types/panel-new-orders";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

/** Pedidos ainda sem resposta, consultados pelo aviso sonoro. */
export async function loader({ params, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store } = await loadStore(db, context.get(userContext).id, params.slug);
  const { data: orders, error } = await db.from("orders").select("id,number,total_cents")
    .eq("store_id", store.id).eq("status", "recebido").order("created_at", { ascending: false }).limit(20);
  if (error) throw error;
  return Response.json({ orders });
}
