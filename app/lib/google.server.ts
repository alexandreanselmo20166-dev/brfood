/** Login com Google pelo Supabase, com PKCE: o código devolvido só serve com o verificador guardado no cookie. */
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function pkce(verifier = base64url(crypto.getRandomValues(new Uint8Array(32)))) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: base64url(new Uint8Array(digest)) };
}

export function authorizeUrl(supabaseUrl: string, redirectTo: string, challenge: string): string {
  const query = new URLSearchParams({ provider: "google", redirect_to: redirectTo, code_challenge: challenge, code_challenge_method: "s256" });
  return `${supabaseUrl}/auth/v1/authorize?${query}`;
}

/** Troca o código do retorno pelo token de acesso. null se o Supabase recusar. */
export async function exchangeCode(url: string, key: string, code: string, verifier: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  const response = await fetcher(`${url}/auth/v1/token?grant_type=pkce`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
  });
  if (!response.ok) return null;
  return ((await response.json()) as { access_token?: string }).access_token ?? null;
}
