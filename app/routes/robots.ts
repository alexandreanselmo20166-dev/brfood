import { cloudflareContext } from "~/lib/context";
import { robotsTxt } from "~/lib/robots";
import type { Route } from "./+types/robots";

export function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return new Response(robotsTxt(env.APP_ENV), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
