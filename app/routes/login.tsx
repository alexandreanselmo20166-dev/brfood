import { data, Form, Link, redirect, useNavigation, useSearchParams } from "react-router";
import { dbContext } from "../lib/panel.server";
import type { Route } from "./+types/login";

export async function loader({ context }: Route.LoaderArgs) {
  const { data: auth } = await context.get(dbContext).auth.getUser();
  if (auth.user) throw redirect("/painel");
  return null;
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const { error } = await context.get(dbContext).auth.signInWithPassword({
    email: String(form.get("email") ?? "").slice(0, 200),
    password: String(form.get("senha") ?? "").slice(0, 200),
  });
  // Senha certa de uma loja ainda não aprovada.
  if (error?.code === "email_not_confirmed") return data({ error: "Seu cadastro ainda aguarda aprovação. Vamos avisar pelo WhatsApp." }, { status: 401 });
  // Mesma mensagem para e-mail inexistente e senha errada.
  if (error) return data({ error: "E-mail ou senha não conferem. Tente de novo." }, { status: 401 });
  return redirect("/painel");
}

export default function Login({ actionData }: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";
  const [query] = useSearchParams();
  return (
    <div className="split">
      <header className="split-sign">
        <h1>Sua cozinha, seus pedidos</h1>
        <p>Entre para cuidar do cardápio e acompanhar o que chegou.</p>
      </header>
      <div className="split-form">
        {query.has("aguardando") && <p className="error" role="alert">Esse e-mail ainda não foi aprovado. Se você já pediu o cadastro, aguarde o nosso aviso.</p>}
        {query.get("google") === "erro" && <p className="error" role="alert">Não foi possível entrar com o Google. Tente de novo.</p>}
        <a className="ghost google" href="/entrar/google">Entrar com Google</a>
        <Form method="post" className="form">
          <label>E-mail<input name="email" type="email" autoComplete="username" required /></label>
          <label>Senha<input name="senha" type="password" autoComplete="current-password" required /></label>
          {actionData?.error && <p className="error" role="alert">{actionData.error}</p>}
          <button className="solid big" disabled={busy}>Entrar</button>
        </Form>
        <p className="note">Ainda não tem acesso? <Link to="/cadastro">Cadastre a sua loja</Link>.</p>
      </div>
    </div>
  );
}
