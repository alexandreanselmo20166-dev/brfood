import { digits } from "./order";

/** Conta do cliente numa loja. A senha e a sessão são conferidas no banco. */
export type PastOrder = { number: number; status: string; totalCents: number; createdAt: string; items: string[] };
export type Account = { name: string; phone: string; address: string | null; neighborhood: string | null; orders: PastOrder[] };
export type AccountResult = { account: true; ok: boolean; error?: string; token?: string };

export const cookieName = (slug: string) => `cliente_${slug}`;

export function readToken(request: Request, slug: string): string | null {
  const found = (request.headers.get("Cookie") ?? "").split("; ").find((c) => c.startsWith(`${cookieName(slug)}=`));
  const token = found?.slice(cookieName(slug).length + 1) ?? "";
  return /^[0-9a-f]{64}$/.test(token) ? token : null;
}

/** Path=/loja cobre também as chamadas internas (/loja/x.data). Token vazio apaga o cookie. */
export const sessionCookie = (slug: string, token: string) =>
  `${cookieName(slug)}=${token}; Path=/loja; HttpOnly; Secure; SameSite=Lax; Max-Age=${token ? 7776000 : 0}`;

export async function rpc<T>(url: string, key: string, name: string, args: object, fetcher: typeof fetch = fetch): Promise<T> {
  const response = await fetcher(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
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
