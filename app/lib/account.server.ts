import { digits } from "./order";

/** Conta do cliente numa loja. A senha e a sessão são conferidas no banco. */
export type PastOrder = { number: number; status: string; totalCents: number; createdAt: string; items: string[]; chave: string; delivery: boolean };
export type Account = { name: string; phone: string; address: string | null; neighborhood: string | null; email?: string; orders: PastOrder[] };
export type AccountResult = { account: true; ok: boolean; error?: string; token?: string };

export const cookieName = (slug: string) => `cliente_${slug}`;

export function readCookie(request: Request, name: string): string {
  const found = (request.headers.get("Cookie") ?? "").split("; ").find((c) => c.startsWith(`${name}=`));
  return found?.slice(name.length + 1) ?? "";
}

export function readToken(request: Request, slug: string): string | null {
  const token = readCookie(request, cookieName(slug));
  return /^[0-9a-f]{64}$/.test(token) ? token : null;
}

/** Path=/loja cobre também as chamadas internas (/loja/x.data). Valor vazio apaga o cookie. */
export const cookie = (name: string, value: string, seconds: number) =>
  `${name}=${value}; Path=/loja; HttpOnly; Secure; SameSite=Lax; Max-Age=${value ? seconds : 0}`;

export const sessionCookie = (slug: string, token: string) => cookie(cookieName(slug), token, 7776000);

export async function rpc<T>(url: string, key: string, name: string, args: object, jwt?: string): Promise<T> {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json", ...(jwt && { Authorization: `Bearer ${jwt}` }) },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify(args),
  });
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return (response.status === 204 ? null : await response.json()) as T;
}

export async function signIn(url: string, key: string, slug: string, form: FormData): Promise<AccountResult> {
  const signup = form.get("intent") === "cadastrar";
  const args = {
    p_slug: slug, p_phone: digits(String(form.get("telefone") ?? "")), p_password: String(form.get("senha") ?? ""),
    ...(signup && { p_name: String(form.get("nome") ?? "") }),
  };
  try {
    const result = await rpc<{ ok: boolean; error?: string; token?: string }>(url, key, signup ? "customer_signup" : "customer_login", args);
    return { account: true, ...result };
  } catch (error) {
    console.error("conta:", error instanceof Error ? error.message : error);
    return { account: true, ok: false, error: "Não foi possível agora. Tente de novo." };
  }
}
