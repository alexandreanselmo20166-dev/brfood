import { data, Form, Link, useNavigation } from "react-router";
import { ThemeToggle } from "../components/ThemeToggle";
import { cloudflareContext } from "../lib/context";
import { digits } from "../lib/order";
import "../styles/home.css";
import type { Route } from "./+types/signup";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Cadastre a sua loja" }, { name: "description", content: "Peça o cadastro da sua loja de comida. O acesso é liberado depois da aprovação." }];
}

const fail = (error: string) => data({ ok: false as const, error }, { status: 400 });

export async function action({ request, context }: Route.ActionArgs) {
  if (request.headers.get("Origin") !== new URL(request.url).origin) throw new Response("Origem não permitida", { status: 403 });
  const form = await request.formData();
  const field = (name: string) => String(form.get(name) ?? "").trim().slice(0, 200);
  // Campo escondido que só robô preenche: finge que deu certo.
  if (field("site")) return data({ ok: true as const, error: null });
  if (!form.get("aceite")) return fail("Marque que concorda com o uso dos dados.");
  const { env } = context.get(cloudflareContext);
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/request_store`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ p_store: field("loja"), p_name: field("nome"), p_email: field("email"), p_whatsapp: digits(field("whatsapp")), p_city: field("cidade") }),
  });
  if (response.ok) return data({ ok: true as const, error: null });
  const reason = (await response.json().catch(() => null)) as { code?: string; message?: string } | null;
  if (reason?.code === "P0001" && reason.message) return fail(reason.message);
  console.error("cadastro:", response.status, reason?.code);
  return fail("Não foi possível enviar agora. Tente de novo.");
}

export default function Signup({ actionData }: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";
  return (
    <div className="site">
      <header className="sign short">
        <div className="wrap">
          <div className="sign-bar">
            <Link to="/" className="sign-link">Voltar ao início</Link>
            <ThemeToggle />
          </div>
          <div className="sign-copy">
            <h1>Cadastre a sua loja</h1>
            <p>Deixe os seus dados. Depois da aprovação, você entra no painel e monta o cardápio.</p>
          </div>
        </div>
      </header>
      <main className="wrap site-main">
        {actionData?.ok ? (
          <section className="closing" role="status">
            <h2>Cadastro enviado</h2>
            <p>Vamos analisar e avisar pelo WhatsApp. Até a aprovação, o painel fica fechado.</p>
            <Link to="/" className="cta">Voltar ao início</Link>
          </section>
        ) : (
          <Form method="post" className="signup">
            <label>Nome da loja<input name="loja" required minLength={2} maxLength={80} autoComplete="organization" /></label>
            <label>Seu nome<input name="nome" required minLength={2} maxLength={80} autoComplete="name" /></label>
            <label>E-mail da sua conta Google<input name="email" type="email" required maxLength={200} autoComplete="email" /><small>É com ele que você vai entrar depois.</small></label>
            <label>WhatsApp com DDD<input name="whatsapp" type="tel" inputMode="tel" required maxLength={20} autoComplete="tel" /></label>
            <label>Cidade<input name="cidade" required minLength={2} maxLength={80} autoComplete="address-level2" /></label>
            <label className="trap" aria-hidden="true">Site<input name="site" tabIndex={-1} autoComplete="off" /></label>
            <label className="agree"><input type="checkbox" name="aceite" required /><span>Concordo com o uso destes dados para analisar o cadastro e entrar em contato. <Link to="/privacidade">Política de privacidade</Link></span></label>
            {actionData?.error && <p className="error" role="alert">{actionData.error}</p>}
            <button className="cta" disabled={busy}>Enviar cadastro</button>
          </Form>
        )}
      </main>
    </div>
  );
}
