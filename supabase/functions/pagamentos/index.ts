// Pix automático com o Mercado Pago. O dinheiro vai direto para a conta de cada loja.
// Segredos (cadastrados no painel do Supabase): MP_CLIENT_ID e MP_CLIENT_SECRET.
// Nenhum aviso de "pago" é aceito de fora: o pagamento é sempre consultado no Mercado Pago.

const env = (name: string, fallback = "") => Deno.env.get(name) ?? fallback;
const URL_BASE = env("SUPABASE_URL");
const SERVICE = env("SUPABASE_SERVICE_ROLE_KEY");
const SITE = env("SITE_URL", "https://brfood.alexandreanselmo20166.workers.dev");
const MP_API = env("MP_API", "https://api.mercadopago.com");
const MP_AUTH = "https://auth.mercadopago.com.br/authorization";
// Endereço público desta função, que é o mesmo cadastrado como "Redirect URI" no Mercado Pago.
const SELF = `${env("PUBLIC_SUPABASE_URL", URL_BASE)}/functions/v1/pagamentos`;

const json = (body: unknown, status = 200) => Response.json(body, { status });

async function rest<T>(path: string, method = "GET", body?: unknown, prefer = "return=representation"): Promise<T> {
  const response = await fetch(`${URL_BASE}/rest/v1/${path}`, {
    method,
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: prefer },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path.split("?")[0]}: ${response.status}`);
  return (await response.json()) as T;
}

type Account = { store_id: string; access_token: string; refresh_token: string; expires_at: string };
type Tokens = { access_token: string; refresh_token: string; expires_in: number; user_id: number };
type Order = { id: string; number: number; store_id: string; status: string; total_cents: number; mp_payment_id: string | null; pix_code: string | null; paid_at: string | null; refunded_at: string | null };
type Payment = { id: number; status: string; transaction_amount: number; external_reference: string; point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } } };
const ORDER = "id,number,store_id,status,total_cents,mp_payment_id,pix_code,paid_at,refunded_at";

async function oauth(grant: Record<string, string>): Promise<Tokens> {
  const response = await fetch(`${MP_API}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ client_id: env("MP_CLIENT_ID"), client_secret: env("MP_CLIENT_SECRET"), ...grant }),
  });
  if (!response.ok) throw new Error(`oauth: ${response.status}`);
  return (await response.json()) as Tokens;
}
const saved = (t: Tokens) => ({
  access_token: t.access_token, refresh_token: t.refresh_token, mp_user_id: String(t.user_id),
  expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
});

/** Chave de acesso da loja, renovada quando está perto de vencer. */
async function tokenFor(storeId: string): Promise<string | null> {
  const [account] = await rest<Account[]>(`payment_accounts?store_id=eq.${storeId}`);
  if (!account) return null;
  if (Date.parse(account.expires_at) - Date.now() > 7 * 86_400_000) return account.access_token;
  const fresh = await oauth({ grant_type: "refresh_token", refresh_token: account.refresh_token });
  await rest(`payment_accounts?store_id=eq.${storeId}`, "PATCH", saved(fresh));
  return fresh.access_token;
}

async function mp<T>(token: string, path: string, body?: unknown, key?: string): Promise<T> {
  const response = await fetch(MP_API + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(key && { "X-Idempotency-Key": key }) },
    signal: AbortSignal.timeout(8000),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`mp ${path.split("/")[2]}: ${response.status}`);
  return (await response.json()) as T;
}

/** O pedido só vale como pago se o Mercado Pago confirmar o valor e o pedido certos. */
async function settle(order: Order): Promise<boolean> {
  if (order.paid_at) return true;
  if (!order.mp_payment_id || order.status !== "aguardando_pagamento") return false;
  const token = await tokenFor(order.store_id);
  if (!token) return false;
  const payment = await mp<Payment>(token, `/v1/payments/${order.mp_payment_id}`);
  if (payment.status !== "approved" || payment.external_reference !== order.id || Math.round(payment.transaction_amount * 100) !== order.total_cents) return false;
  if (await rest<boolean>("rpc/confirm_payment", "POST", { p_order: order.id })) {
    // Agora sim o pedido chega à loja: dispara o aviso.
    await fetch(`${URL_BASE}/functions/v1/avisar-pedido`, { method: "POST", body: JSON.stringify({ numero: order.number }) }).catch(() => null);
  }
  return true;
}

/** O pedido de um cliente: número e a chave que só o aparelho dele conhece. */
async function customerOrder(numero: unknown, chave: unknown): Promise<Order | null> {
  if (!Number.isSafeInteger(numero) || !/^[0-9a-f-]{36}$/i.test(String(chave))) return null;
  const [order] = await rest<Order[]>(`orders?number=eq.${numero}&idempotency_key=eq.${chave}&select=${ORDER}`);
  return order ?? null;
}

/** Só o dono da loja conecta ou desconecta a conta. */
async function ownedStore(request: Request, slug: string): Promise<{ id: string } | null> {
  const user = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: request.headers.get("Authorization") ?? "" } });
  if (!user.ok) return null;
  const { id } = (await user.json()) as { id: string };
  const [store] = await rest<{ id: string }[]>(`stores?slug=eq.${encodeURIComponent(slug)}&select=id,store_members!inner(user_id)&store_members.user_id=eq.${id}&store_members.role=eq.owner`);
  return store ?? null;
}

/** Volta do Mercado Pago depois que o dono autoriza. */
async function callback(url: URL) {
  const state = url.searchParams.get("state") ?? "";
  const back = (slug: string, result: "ok" | "erro") => Response.redirect(`${SITE}/painel${slug && `/${slug}`}?mp=${result}`, 302);
  if (!/^[0-9a-f-]{36}$/i.test(state)) return back("", "erro");
  // Uso único e com prazo curto.
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const [pending] = await rest<{ store_id: string }[]>(`payment_states?state=eq.${state}&created_at=gt.${since}`, "DELETE");
  if (!pending) return back("", "erro");
  const [store] = await rest<{ slug: string }[]>(`stores?id=eq.${pending.store_id}&select=slug`);
  try {
    const tokens = await oauth({ grant_type: "authorization_code", code: url.searchParams.get("code") ?? "", redirect_uri: SELF });
    await rest("payment_accounts?on_conflict=store_id", "POST", { store_id: pending.store_id, ...saved(tokens) }, "return=representation,resolution=merge-duplicates");
    await rest(`stores?id=eq.${pending.store_id}`, "PATCH", { pix_auto: true });
    return back(store?.slug ?? "", "ok");
  } catch (error) {
    console.error("conectar:", error instanceof Error ? error.message : error);
    return back(store?.slug ?? "", "erro");
  }
}

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET") return callback(url);
  if (request.method !== "POST") return new Response(null, { status: 405 });

  // Aviso do Mercado Pago: só diz qual pedido conferir. O conteúdo é ignorado.
  const notified = url.searchParams.get("pedido");
  if (notified) {
    if (!/^[0-9a-f-]{36}$/i.test(notified)) return json({}, 200);
    const [order] = await rest<Order[]>(`orders?id=eq.${notified}&select=${ORDER}`);
    if (order) await settle(order);
    return json({});
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  if (body.acao === "conectar" || body.acao === "desconectar") {
    const store = await ownedStore(request, String(body.slug ?? ""));
    if (!store) return json({ error: "Só o dono da loja pode fazer isso." }, 403);
    if (body.acao === "desconectar") {
      await rest(`payment_accounts?store_id=eq.${store.id}`, "DELETE");
      await rest(`stores?id=eq.${store.id}`, "PATCH", { pix_auto: false });
      return json({});
    }
    if (!env("MP_CLIENT_ID") || !env("MP_CLIENT_SECRET")) return json({ error: "O Pix automático ainda não foi configurado pela plataforma." }, 503);
    const [created] = await rest<{ state: string }[]>("payment_states", "POST", { store_id: store.id });
    const query = new URLSearchParams({ client_id: env("MP_CLIENT_ID"), response_type: "code", platform_id: "mp", state: created?.state ?? "", redirect_uri: SELF });
    return json({ url: `${MP_AUTH}?${query}` });
  }

  if (body.acao === "cobrar" || body.acao === "situacao") {
    const order = await customerOrder(body.numero, body.chave);
    if (!order) return json({ error: "Pedido não encontrado." }, 404);
    if (body.acao === "situacao") return json({ paid: await settle(order) });
    // Loja sem Pix automático: o pedido já está com ela, não há o que cobrar aqui.
    if (order.status !== "aguardando_pagamento") return json({ auto: false });
    const token = await tokenFor(order.store_id);
    const email = String(body.email ?? "").trim().slice(0, 200);
    if (!token || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Confira o e-mail para gerar o Pix." }, 400);
    const expires = new Date(Date.now() + 30 * 60_000 - 3 * 3600_000).toISOString().replace("Z", "-03:00");
    // A mesma chave devolve a mesma cobrança: reenviar não cobra duas vezes.
    const payment = order.mp_payment_id
      ? await mp<Payment>(token, `/v1/payments/${order.mp_payment_id}`)
      : await mp<Payment>(token, "/v1/payments", {
        transaction_amount: order.total_cents / 100, payment_method_id: "pix", description: `Pedido ${order.number}`,
        external_reference: order.id, notification_url: `${SELF}?pedido=${order.id}`, date_of_expiration: expires, payer: { email },
      }, order.id);
    const data = payment.point_of_interaction?.transaction_data;
    // Numa segunda chamada vale o código já guardado, mesmo que a consulta não o repita.
    const code = data?.qr_code ?? order.pix_code;
    if (!code) throw new Error("resposta sem código Pix");
    await rest(`orders?id=eq.${order.id}`, "PATCH", { mp_payment_id: String(payment.id), pix_code: code });
    return json({ auto: true, code, qr: data?.qr_code_base64 ?? null });
  }

  // Estorno: só de pedido pago que a loja recusou ou cancelou. Chamar a mais não faz nada.
  if (body.acao === "estornar" && Number.isSafeInteger(body.numero)) {
    const [order] = await rest<Order[]>(`orders?number=eq.${body.numero}&status=in.(recusado,cancelado)&paid_at=not.is.null&refunded_at=is.null&select=${ORDER}`);
    if (!order?.mp_payment_id) return json({ refunded: false });
    const token = await tokenFor(order.store_id);
    if (!token) return json({ error: "Conta do Mercado Pago desconectada." }, 409);
    await mp(token, `/v1/payments/${order.mp_payment_id}/refunds`, {}, `${order.id}-estorno`);
    await rest(`orders?id=eq.${order.id}`, "PATCH", { refunded_at: new Date().toISOString() });
    return json({ refunded: true });
  }
  return json({ error: "Ação desconhecida." }, 400);
}

Deno.serve((request) => handle(request).catch((error: unknown) => {
  console.error("pagamentos:", error instanceof Error ? error.message : error);
  return json({ error: "O Mercado Pago não respondeu. Tente de novo." }, 502);
}));
