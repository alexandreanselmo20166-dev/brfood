import { useState } from "react";
import { Form, Link, redirect } from "react-router";
import { PageHero } from "../components/PageHero";
import { Sheet } from "../components/Sheet";
import { textOn } from "../lib/theme";
import { cloudflareContext } from "../lib/context";
import { FormError, slugify, text } from "../lib/forms";
import { imageUrl } from "../lib/images";
import { check, dbContext, formAction, requireUserMiddleware, userContext } from "../lib/panel.server";
import type { Route } from "./+types/panel-home";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

export async function loader({ context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const user = context.get(userContext);
  const [{ data: isAdmin }, { data: canCreate }] = await Promise.all([db.rpc("is_platform_admin"), db.rpc("can_create_store")]);
  const query = isAdmin
    ? db.from("stores").select("slug,name,status,theme_color,logo_path,cover_path")
    : db.from("stores").select("slug,name,status,theme_color,logo_path,cover_path,store_members!inner(user_id)").eq("store_members.user_id", user.id);
  const { data: stores, error } = await query.order("name");
  if (error) throw error;
  return { stores, isAdmin: !!isAdmin, canCreate: canCreate !== false, base: context.get(cloudflareContext).env.SUPABASE_URL };
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const db = context.get(dbContext);
  if (form.get("intent") === "sair") {
    await db.auth.signOut();
    return redirect("/entrar");
  }
  return formAction(async () => {
    const name = text(form, "nome", "Nome da loja", 80);
    const slug = slugify(text(form, "endereco", "Endereço do link", 60, false) || name);
    if (name.length < 2 || slug.length < 3) throw new FormError("O nome precisa de pelo menos 3 letras ou números.");
    if (slug === "demonstracao") throw new FormError("Esse endereço é reservado.");
    check(await db.from("stores").insert({ name, slug }));
    return redirect(`/painel/${slug}`);
  });
}

export default function PanelHome({ loaderData, actionData }: Route.ComponentProps) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const preview = slugify(address || name);
  const [sheet, setSheet] = useState<boolean | null>(null);
  return (
    <>
      <PageHero title="Suas lojas">
        <p>Cada loja tem o próprio cardápio, o próprio link e os próprios pedidos.</p>
      </PageHero>
      <div className="wrap stack">
        {loaderData.isAdmin && <Link to="/central" className="hero-button">Abrir a Central do administrador</Link>}
        <ul className="store-cards">
          {loaderData.stores.map((s) => (
            <li key={s.slug}>
              {s.logo_path || s.cover_path
                ? <img className="thumb" src={imageUrl(loaderData.base, s.logo_path ?? s.cover_path) ?? ""} alt="" />
                : <span className="thumb" aria-hidden="true" style={{ background: s.theme_color ?? "#d32a1e", color: textOn(s.theme_color ?? "#d32a1e") }}>{s.name.slice(0, 1)}</span>}
              <Link to={`/painel/${s.slug}`} className="cover">{s.name}</Link>
              <span className={s.status === "approved" ? "status" : "status closed"}>{s.status === "approved" ? "no ar" : "ainda não publicada"}</span>
            </li>
          ))}
        </ul>
        {loaderData.canCreate && (
          <button type="button" className="add-tile wide" onClick={() => setSheet(true)}>
            <span aria-hidden="true">+</span>Nova loja
          </button>
        )}
        {sheet && (
          <Sheet title="Nova loja" error={actionData?.error} onClose={() => setSheet(null)}>
            <Form method="post" className="form">
              <label className="headline">Nome da loja<input name="nome" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label>Endereço do link (opcional)<input name="endereco" maxLength={60} placeholder="pizzaria-do-ze" value={address} onChange={(e) => setAddress(e.target.value)} /></label>
              <p className="link-preview">O link ficará <strong>/loja/{preview || "nome-da-loja"}</strong></p>
              <button className="solid big">Criar loja</button>
            </Form>
          </Sheet>
        )}
        <Form method="post">
          <button className="ghost" name="intent" value="sair">Sair</button>
        </Form>
      </div>
    </>
  );
}
