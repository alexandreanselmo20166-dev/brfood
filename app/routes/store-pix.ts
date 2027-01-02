import { cloudflareContext } from "../lib/context";
import { payments } from "../lib/pix.server";
import type { Route } from "./+types/store-pix";

/** O aparelho do cliente pergunta se o Pix dele já caiu. */
export async function loader({ context, request }: Route.LoaderArgs) {
  const query = new URL(request.url).searchParams;
  const { env } = context.get(cloudflareContext);
  const { paid } = await payments<{ paid?: boolean }>(env.SUPABASE_URL, { acao: "situacao", numero: Number(query.get("numero")), chave: query.get("chave") });
  return Response.json({ paid: !!paid }, { headers: { "Cache-Control": "no-store" } });
}
