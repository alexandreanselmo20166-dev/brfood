import { data, Form, redirect, useNavigation } from "react-router";
import { StoreArt } from "../components/StoreArt";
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
  // Mesma mensagem para e-mail inexistente e senha errada.
  if (error) return data({ error: "E-mail ou senha não conferem. Tente de novo." }, { status: 401 });
  return redirect("/painel");
}

export default function Login({ actionData }: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";
  return (
    <div className="split">
      <StoreArt seed="entrar" cols={8} rows={10} className="split-mural" />
      <div className="split-form">
        <h1>Sua cozinha, seus pedidos</h1>
        <p className="lede">Entre para cuidar do cardápio e acompanhar o que chegou.</p>
        <Form method="post" className="form">
          <label>E-mail<input name="email" type="email" autoComplete="username" required /></label>
          <label>Senha<input name="senha" type="password" autoComplete="current-password" required /></label>
          {actionData?.error && <p className="error" role="alert">{actionData.error}</p>}
          <button className="solid big" disabled={busy}>Entrar</button>
        </Form>
        <p className="note">O acesso é criado por quem administra o serviço.</p>
      </div>
    </div>
  );
}
