import { cloudflareContext } from "../lib/context";
import { dbContext, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import type { Route } from "./+types/panel-push";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

/** Chave pública que o navegador precisa para se inscrever nos avisos. */
export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const response = await fetch(`${env.SUPABASE_URL}/functions/v1/avisar-pedido`, { method: "POST", signal: AbortSignal.timeout(8000), body: "{}" });
  if (!response.ok) return Response.json({ key: null }, { status: 502 });
  return Response.json(await response.json());
}

/** Liga ou desliga o aviso deste aparelho para a loja. */
export async function action({ request, params, context }: Route.ActionArgs) {
  const db = context.get(dbContext);
  const user = context.get(userContext);
  const { store } = await loadStore(db, user.id, params.slug);
  const form = await request.formData();
  const row = { store_id: store.id, user_id: user.id, endpoint: String(form.get("endpoint") ?? "") };
  const { error } = form.get("intent") === "desligar"
    ? await db.from("push_subscriptions").delete().match(row)
    : await db.from("push_subscriptions").insert(row);
  // Repetido (23505) quer dizer que já estava ligado.
  if (error && error.code !== "23505") {
    console.error("aviso:", error.code);
    return Response.json({ ok: false }, { status: 400 });
  }
  return Response.json({ ok: true });
}
