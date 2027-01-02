// Aviso de pedido novo para quem ligou as notificações, mesmo com o painel fechado.
// As chaves do envio (VAPID) são criadas aqui na primeira vez e só o service_role as lê.
// O envio vai sem conteúdo: nenhum dado do pedido ou do cliente sai do projeto.
import { authorization, newKeys } from "./vapid.ts";

const URL_BASE = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SUBJECT = "https://brfood.alexandreanselmo20166.workers.dev";

async function rest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`${URL_BASE}/rest/v1/${path}`, {
    method,
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "return=representation,resolution=ignore-duplicates" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path.split("?")[0]}: ${response.status}`);
  return (await response.json()) as T;
}

/** Envia o aviso (sem conteúdo) e devolve quantos aparelhos receberam. */
async function push(endpoints: string[], forget: (endpoint: string) => Promise<unknown>): Promise<number> {
  if (!endpoints.length) return 0;
  const { public_key, private_jwk } = await keys();
  const results = await Promise.allSettled(endpoints.map(async (endpoint) => {
    const sent = await fetch(endpoint, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: await authorization(endpoint, public_key, private_jwk, SUBJECT), TTL: "3600", Urgency: "high" },
    });
    // Aparelho que desinstalou ou revogou: apaga.
    if (sent.status === 404 || sent.status === 410) await forget(encodeURIComponent(endpoint));
    if (!sent.ok) throw new Error(`push ${sent.status}`);
  }));
  results.forEach((r) => r.status === "rejected" && console.error("aviso:", String(r.reason)));
  return results.filter((r) => r.status === "fulfilled").length;
}

type Keys = { public_key: string; private_jwk: JsonWebKey };
async function keys(): Promise<Keys> {
  const [saved] = await rest<Keys[]>("push_keys?select=public_key,private_jwk");
  if (saved) return saved;
  const made = await newKeys();
  await rest("push_keys", "POST", { public_key: made.publicKey, private_jwk: made.privateJwk });
  return keys();
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  try {
    const { numero, cliente } = (await request.json().catch(() => ({}))) as { numero?: unknown; cliente?: unknown };
    // Mudança de etapa: avisa o cliente que pediu para acompanhar, uma vez por etapa.
    if (Number.isSafeInteger(cliente)) {
      const [changed] = await rest<{ id: string; status: string }[]>(`orders?number=eq.${cliente as number}&select=id,status`);
      if (!changed) return Response.json({ sent: 0 });
      const watches = await rest<{ endpoint: string }[]>(
        `order_watches?order_id=eq.${changed.id}&notified_status=neq.${changed.status}&select=endpoint`, "PATCH",
        { notified_status: changed.status, notified_at: new Date().toISOString() });
      return Response.json({ sent: await push(watches.map((w) => w.endpoint), (e) => rest(`order_watches?endpoint=eq.${e}`, "DELETE")) });
    }
    // Sem número: o painel está pedindo a chave pública para ligar os avisos.
    if (numero === undefined) return Response.json({ key: (await keys()).public_key });
    if (!Number.isSafeInteger(numero)) return new Response(null, { status: 400 });

    // Marca antes de enviar: cada pedido avisa uma vez só, quantas vezes chamarem.
    const [order] = await rest<{ store_id: string }[]>(
      `orders?number=eq.${numero as number}&status=eq.recebido&notified_at=is.null&select=store_id`, "PATCH", { notified_at: new Date().toISOString() });
    if (!order) return Response.json({ sent: 0 });

    // Só quem ainda faz parte da loja.
    const members = await rest<{ user_id: string }[]>(`store_members?store_id=eq.${order.store_id}&select=user_id`);
    if (!members.length) return Response.json({ sent: 0 });
    const devices = await rest<{ endpoint: string }[]>(
      `push_subscriptions?store_id=eq.${order.store_id}&user_id=in.(${members.map((m) => m.user_id).join(",")})&select=endpoint`);
    return Response.json({ sent: await push(devices.map((d) => d.endpoint), (e) => rest(`push_subscriptions?endpoint=eq.${e}`, "DELETE")) });
  } catch (error) {
    console.error("aviso:", error instanceof Error ? error.message : error);
    return new Response(null, { status: 500 });
  }
});
