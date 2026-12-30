import { cloudflareContext } from "~/lib/context";
import { checkSupabase } from "~/lib/health";
import type { Route } from "./+types/health";

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const supabase = await checkSupabase(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY);
  return Response.json(
    { app: "ok", env: env.APP_ENV, supabase },
    { status: supabase === "indisponivel" ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
