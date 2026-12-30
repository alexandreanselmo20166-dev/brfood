export type SupabaseStatus = "ok" | "indisponivel" | "nao_configurado";

/** Consulta o serviço de Auth com a chave pública; não lê dados do banco. */
export async function checkSupabase(
  url: string,
  key: string,
  fetcher: typeof fetch = fetch,
): Promise<SupabaseStatus> {
  if (!url || !key) return "nao_configurado";
  try {
    const response = await fetcher(`${url}/auth/v1/health`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(3000),
    });
    return response.ok ? "ok" : "indisponivel";
  } catch {
    return "indisponivel";
  }
}
