// Roda o teste do painel contra o Supabase LOCAL, com um administrador descartável.
import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", ...opts });
const status = run("npx", ["supabase", "status", "-o", "env"]);
const value = (name) => new RegExp(`\\b${name}"?[=:]"([^"]+)`).exec(status)?.[1];
const url = value("API_URL");
if (!url?.startsWith("http://127.0.0.1")) throw new Error("Suba o Supabase local com: npx supabase start");
if (existsSync(".dev.vars")) throw new Error("Já existe .dev.vars; mova o arquivo antes de rodar este teste.");

const email = `painel-${Date.now()}@teste.local`;
const password = randomUUID();
const secret = value("SECRET_KEY");
const createUser = async (address) => {
  const response = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: secret, "Content-Type": "application/json" },
    body: JSON.stringify({ email: address, password, email_confirm: true }),
  });
  if (!response.ok) throw new Error(`Não criou o usuário de teste: ${response.status}`);
  return response.json();
};
const { id } = await createUser(email);
// Conta que existe, mas não foi aprovada: não pode abrir o painel.
const outsider = `sem-aprovacao-${Date.now()}@teste.local`;
await createUser(outsider);
run("docker", ["exec", "supabase_db_brfood", "psql", "-U", "postgres", "-c", `insert into private.platform_admins values ('${id}')`]);

writeFileSync(".dev.vars", `SUPABASE_URL=${url}\nSUPABASE_PUBLISHABLE_KEY=${value("PUBLISHABLE_KEY")}\n`);
try {
  run("npx", ["playwright", "test", "panel.spec.ts", "--trace", "off"], {
    stdio: "inherit",
    env: { ...process.env, PANEL_EMAIL: email, PANEL_OUTSIDER: outsider, PANEL_PASSWORD: password },
  });
} finally {
  rmSync(".dev.vars", { force: true });
  rmSync("build/server/.dev.vars", { force: true });
}
