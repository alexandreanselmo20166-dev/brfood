// Cadastro de loja com senha. A conta nasce SEM confirmação, então o Supabase não deixa entrar
// até o administrador aprovar. A chave service_role existe só aqui dentro.
// Sem bibliotecas de fora: são três chamadas à própria API do projeto.

const reply = (status: number, error?: string) => Response.json(error ? { ok: false, error } : { ok: true }, { status });

const URL_BASE = Deno.env.get("SUPABASE_URL") ?? "";
const call = (key: string, path: string, method: string, body?: unknown) =>
  fetch(URL_BASE + path, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

Deno.serve(async (request) => {
  if (request.method !== "POST") return reply(405, "Método não permitido.");
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const field = (name: string) => String(body[name] ?? "").trim().slice(0, 200);
  const password = String(body.senha ?? "");
  if (password.length < 8 || password.length > 72) return reply(400, "A senha precisa ter de 8 a 72 caracteres.");
  const email = field("email").toLowerCase();
  const whatsapp = field("whatsapp").replace(/\D/g, "");

  // Com a chave pública: o banco confere os campos e limita a quantidade de cadastros por hora.
  const asked = await call(Deno.env.get("SUPABASE_ANON_KEY") ?? "", "/rest/v1/rpc/request_store", "POST", {
    p_store: field("loja"), p_name: field("nome"), p_email: email, p_whatsapp: whatsapp, p_city: field("cidade"),
  });
  if (!asked.ok) {
    const reason = (await asked.json().catch(() => ({}))) as { code?: string; message?: string };
    if (reason.code === "P0001" && reason.message) return reply(400, reason.message);
    console.error("cadastro:", asked.status, reason.code);
    return reply(500, "Não foi possível enviar agora. Tente de novo.");
  }

  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const created = await call(service, "/auth/v1/admin/users", "POST", { email, password, email_confirm: false });
  // E-mail que já tem conta: o pedido fica registrado e a resposta não revela isso.
  if (!created.ok) return reply(200);
  const { id } = (await created.json()) as { id: string };
  const match = new URLSearchParams({ email: `eq.${email}`, whatsapp: `eq.${whatsapp}`, status: "eq.pendente", user_id: "is.null" });
  const linked = await call(service, `/rest/v1/store_requests?${match}`, "PATCH", { user_id: id });
  // Conta sem pedido correspondente não serve para nada: desfaz.
  if (!linked.ok || ((await linked.json()) as unknown[]).length === 0) await call(service, `/auth/v1/admin/users/${id}`, "DELETE");
  return reply(200);
});
