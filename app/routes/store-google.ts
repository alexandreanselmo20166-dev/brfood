import { redirect } from "react-router";
import { cookie, readCookie, rpc, sessionCookie } from "../lib/account.server";
import { cloudflareContext } from "../lib/context";
import { authorizeUrl, exchangeCode, pkce } from "../lib/google.server";
import { isSlug } from "../lib/store";
import type { Route } from "./+types/store-google";

/** Ida e volta do "Continuar com Google" de uma loja. */
export async function loader({ params, context, request }: Route.LoaderArgs) {
  const slug = params.slug;
  if (!isSlug(slug)) throw new Response(null, { status: 404 });
  const { env } = context.get(cloudflareContext);
  const [url, key] = [env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY];
  const here = new URL(request.url);
  const code = here.searchParams.get("code");
  const store = `/loja/${slug}`;

  if (!code && !here.searchParams.has("error")) {
    const { verifier, challenge } = await pkce();
    return redirect(authorizeUrl(url, `${here.origin}${store}/google`, challenge), {
      headers: { "Set-Cookie": cookie(`pkce_${slug}`, verifier, 600) },
    });
  }

  const headers = new Headers({ "Cache-Control": "no-store" });
  headers.append("Set-Cookie", cookie(`pkce_${slug}`, "", 0));
  const failed = () => redirect(`${store}?google=erro`, { headers });
  const verifier = readCookie(request, `pkce_${slug}`);
  if (!code || !verifier) return failed();
  try {
    const jwt = await exchangeCode(url, key, code, verifier);
    if (!jwt) return failed();
    const result = await rpc<{ ok: boolean; token?: string; needsPhone?: boolean }>(url, key, "customer_google", { p_slug: slug }, jwt);
    if (result.token) {
      headers.append("Set-Cookie", sessionCookie(slug, result.token));
      return redirect(store, { headers });
    }
    if (!result.needsPhone) return failed();
    // Primeira vez nesta loja: falta o telefone. O token fica só o tempo de informar.
    headers.append("Set-Cookie", cookie(`google_${slug}`, jwt, 600));
    return redirect(`${store}?google=telefone`, { headers });
  } catch (error) {
    console.error("google:", error instanceof Error ? error.message : error);
    return failed();
  }
}
