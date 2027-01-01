import { redirect } from "react-router";
import { dbContext } from "../lib/panel.server";
import type { Route } from "./+types/login-google";

/** "Entrar com Google" do painel. Quem não foi aprovado é barrado logo em seguida. */
export async function loader({ context, request }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const here = new URL(request.url);
  const code = here.searchParams.get("code");
  if (!code && !here.searchParams.has("error")) {
    const { data, error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${here.origin}/entrar/google`, skipBrowserRedirect: true } });
    if (error || !data.url) throw redirect("/entrar?google=erro");
    return redirect(data.url);
  }
  if (!code || (await db.auth.exchangeCodeForSession(code)).error) return redirect("/entrar?google=erro");
  return redirect("/painel");
}
