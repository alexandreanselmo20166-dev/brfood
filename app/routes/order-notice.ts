import { cloudflareContext } from "../lib/context";
import type { Route } from "./+types/order-notice";

async function rpc(env: { SUPABASE_URL: string; SUPABASE_PUBLISHABLE_KEY: string }, name: string, body: unknown): Promise<unknown> {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.ok ? response.json() : null;
}

/** Chave pública para o cliente ligar o aviso. */
export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const response = await fetch(`${env.SUPABASE_URL}/functions/v1/avisar-pedido`, { method: "POST", body: "{}" }).catch(() => null);
  const key = response?.ok ? ((await response.json()) as { key: string }).key : null;
  return Response.json({ key });
}

/** "seguir": liga o aviso de um pedido. "ler": o texto que o aparelho vai mostrar. */
export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const form = await request.formData();
  const endpoint = String(form.get("endpoint") ?? "");
  if (form.get("intent") === "seguir") {
    const ok = await rpc(env, "watch_order", { p_slug: String(form.get("loja")), p_key: String(form.get("chave")), p_endpoint: endpoint });
    return Response.json({ ok: ok === true });
  }
  return Response.json(await rpc(env, "order_notice", { p_endpoint: endpoint }), { headers: { "Cache-Control": "no-store" } });
}
