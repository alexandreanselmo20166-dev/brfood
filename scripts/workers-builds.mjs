// A Cloudflare (Workers Builds) roda "npm ci" e depois o wrangler. Sem uma build
// entre os dois, o deploy quebra. Fora de lá (WORKERS_CI ausente) não faz nada.
import { execSync } from "node:child_process";

if (process.env.WORKERS_CI) {
  execSync("npm run build", {
    stdio: "inherit",
    env: { ...process.env, CLOUDFLARE_ENV: process.env.CLOUDFLARE_ENV ?? "preview" },
  });
}
