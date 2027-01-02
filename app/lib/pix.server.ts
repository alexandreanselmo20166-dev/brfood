/** Chamada à função "pagamentos" do Supabase, onde ficam as chaves das lojas. */
export async function payments<T>(url: string, body: Record<string, unknown>, jwt?: string): Promise<T & { error?: string }> {
  const response = await fetch(`${url}/functions/v1/pagamentos`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(jwt && { Authorization: `Bearer ${jwt}` }) },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify(body),
  }).catch(() => null);
  const result = (await response?.json().catch(() => null)) as (T & { error?: string }) | null;
  return result ?? ({ error: "Não foi possível falar com o Mercado Pago agora. Tente de novo." } as T & { error: string });
}
