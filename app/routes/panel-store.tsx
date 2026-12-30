import { useState } from "react";
import { Form, Link } from "react-router";
import { formatBRL } from "../lib/demo-stores";
import { FormError, integer, money, moneyInput, text } from "../lib/forms";
import { check, dbContext, formAction, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import type { Route } from "./+types/panel-store";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

export async function loader({ params, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store, isMember, isAdmin } = await loadStore(db, context.get(userContext).id, params.slug);
  const [fees, categories] = await Promise.all([
    db.from("delivery_fee_tiers").select("max_distance_m,fee_cents").eq("store_id", store.id).order("max_distance_m"),
    db.from("menu_categories").select("id,name,products(id,name,price_cents,available,position)")
      .eq("store_id", store.id).order("position").order("name"),
  ]);
  if (fees.error) throw fees.error;
  if (categories.error) throw categories.error;
  return { store, isMember, isAdmin, fees: fees.data, categories: categories.data };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const db = context.get(dbContext);
  const { store } = await loadStore(db, context.get(userContext).id, params.slug);
  const form = await request.formData();
  const intent = String(form.get("intent"));
  const store_id = store.id;
  const id = String(form.get("id") ?? "");

  return formAction(async () => {
    switch (intent) {
      case "loja": {
        const color = text(form, "cor", "Cor", 7);
        if (!/^#[0-9a-f]{6}$/i.test(color)) throw new FormError("Escolha uma cor válida.");
        return check(await db.from("stores").update({
          name: text(form, "nome", "Nome", 80),
          phone: text(form, "whatsapp", "WhatsApp", 20, false) || null,
          pix_key: text(form, "pix", "Chave Pix", 140, false) || null,
          description: text(form, "descricao", "Descrição", 500, false),
          theme_color: color,
          min_order_cents: money(form, "minimo", "Pedido mínimo"),
          prep_time_minutes: integer(form, "preparo", "Tempo de preparo", 1, 240),
          is_paused: form.get("pausada") === "on",
        }).eq("id", store_id).select("id"));
      }
      case "taxa":
        return check(await db.from("delivery_fee_tiers").upsert({
          store_id, max_distance_m: integer(form, "km", "Distância em km", 1, 50) * 1000, fee_cents: money(form, "valor", "Taxa"),
        }).select("store_id"));
      case "apagar-taxa":
        return check(await db.from("delivery_fee_tiers").delete().eq("store_id", store_id)
          .eq("max_distance_m", integer(form, "id", "Faixa", 1, 50000)).select("store_id"));
      case "categoria":
        return check(await db.from("menu_categories").insert({ store_id, name: text(form, "nome", "Categoria", 60) }).select("id"));
      case "apagar-categoria": {
        const { count } = await db.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
        if (count) throw new FormError("Apague ou mova os produtos antes de excluir a categoria.");
        return check(await db.from("menu_categories").delete().eq("id", id).eq("store_id", store_id).select("id"));
      }
      case "produto":
        return check(await db.from("products").insert({
          store_id, category_id: text(form, "categoria", "Categoria", 36), name: text(form, "nome", "Produto", 100),
          description: text(form, "descricao", "Descrição", 500, false), price_cents: money(form, "preco", "Preço"),
        }).select("id"));
      case "disponivel":
        return check(await db.from("products").update({ available: form.get("valor") === "sim" })
          .eq("id", id).eq("store_id", store_id).select("id"));
      case "publicar":
        return check(await db.rpc("review_store", { p_store: store_id, p_status: "approved", p_commission_bps: 0 }));
      default:
        throw new FormError("Ação desconhecida.");
    }
  });
}

export default function PanelStore({ loaderData, actionData }: Route.ComponentProps) {
  const { store, isMember, isAdmin, fees, categories } = loaderData;
  const [copied, setCopied] = useState(false);
  const published = store.status === "approved";
  const path = `/loja/${store.slug}`;
  const error = actionData?.error && <p className="error toast" role="alert">{actionData.error}</p>;

  return (
    <>
      <h1>{store.name}</h1>
      {error}
      <p><Link className="solid link" to="pedidos" relative="path">Ver pedidos</Link></p>
      <section className="card">
        <h2>Seu link de delivery</h2>
        {published ? (
          <>
            <p><a href={path}>{path}</a></p>
            <button type="button" className="ghost" onClick={async () => {
              await navigator.clipboard.writeText(new URL(path, location.origin).href);
              setCopied(true);
            }}>{copied ? "Link copiado" : "Copiar link"}</button>
          </>
        ) : (
          <>
            <p>A loja ainda não está no ar.{!isAdmin && " Avise o administrador quando o cardápio estiver pronto."}</p>
            {isAdmin && <Form method="post"><button className="solid" name="intent" value="publicar">Publicar loja</button></Form>}
          </>
        )}
      </section>

      {!isMember ? <p>Só a equipe da loja altera os dados e o cardápio.</p> : (
        <>
          <section>
            <h2>Cardápio</h2>
            {categories.length === 0 && <p>Para cadastrar um produto, crie primeiro uma categoria, como “Lanches” ou “Bebidas”.</p>}
            {categories.map((category) => (
              <div key={category.id} className="card">
                <h3>{category.name}</h3>
                <ul className="rows">
                  {[...category.products].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)).map((p) => (
                    <li key={p.id}>
                      <Link to={`produto/${p.id}`} relative="path">{p.name}</Link>
                      <span>{p.price_cents > 0 ? formatBRL(p.price_cents) : "preço nas opções"}</span>
                      <Form method="post" preventScrollReset>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="valor" value={p.available ? "nao" : "sim"} />
                        <button className="ghost" name="intent" value="disponivel" aria-label={`${p.available ? "Marcar como esgotado" : "Voltar a vender"}: ${p.name}`}>
                          {p.available ? "Esgotar" : "Voltar a vender"}
                        </button>
                      </Form>
                    </li>
                  ))}
                </ul>
                <details open={category.products.length === 0 || undefined}>
                  <summary className="solid">+ Adicionar produto em {category.name}</summary>
                  <Form method="post" className="form" preventScrollReset key={category.products.length}>
                    <input type="hidden" name="categoria" value={category.id} />
                    <label>Nome do produto<input name="nome" required maxLength={100} /></label>
                    <label>Descrição<input name="descricao" maxLength={500} /></label>
                    <label>Preço<input name="preco" required inputMode="decimal" placeholder="0,00" /></label>
                    <p className="note">Se o preço depende do tamanho ou do sabor, coloque 0 e crie as opções depois.</p>
                    <button className="solid" name="intent" value="produto">Adicionar produto</button>
                  </Form>
                </details>
                {category.products.length === 0 && (
                  <Form method="post" preventScrollReset>
                    <input type="hidden" name="id" value={category.id} />
                    <button className="ghost" name="intent" value="apagar-categoria">Excluir categoria</button>
                  </Form>
                )}
              </div>
            ))}
            <Form method="post" className="form" preventScrollReset key={categories.length}>
              <label>Nova categoria<input name="nome" required maxLength={60} placeholder="Pizzas, marmitas, doces, bebidas" /></label>
              <button className="solid" name="intent" value="categoria">Criar categoria</button>
            </Form>
          </section>

          <section className="card">
            <h2>Taxas de entrega</h2>
            <ul className="rows">
              {fees.map((f) => (
                <li key={f.max_distance_m}>
                  <span>Até {f.max_distance_m / 1000} km: {formatBRL(f.fee_cents)}</span>
                  <Form method="post" preventScrollReset>
                    <input type="hidden" name="id" value={f.max_distance_m} />
                    <button className="ghost" name="intent" value="apagar-taxa">Excluir</button>
                  </Form>
                </li>
              ))}
            </ul>
            <Form method="post" className="form" preventScrollReset key={fees.length}>
              <label>Até quantos km<input name="km" required inputMode="numeric" /></label>
              <label>Taxa<input name="valor" required inputMode="decimal" placeholder="0,00" /></label>
              <button className="solid" name="intent" value="taxa">Salvar taxa</button>
            </Form>
          </section>

          <section className="card">
            <h2>Dados da loja</h2>
            <Form method="post" className="form" preventScrollReset key={store.id}>
              <label>Nome<input name="nome" required maxLength={80} defaultValue={store.name} /></label>
              <label>Descrição<input name="descricao" maxLength={500} defaultValue={store.description} /></label>
              <label>WhatsApp que recebe os pedidos<input name="whatsapp" inputMode="tel" maxLength={20} placeholder="11 99999-0000" defaultValue={store.phone ?? ""} /></label>
              <label>Chave Pix (opcional)<input name="pix" maxLength={140} defaultValue={store.pix_key ?? ""} /></label>
              <label>Cor da loja<input name="cor" type="color" defaultValue={store.theme_color ?? "#1b3fb5"} /></label>
              <label>Pedido mínimo<input name="minimo" inputMode="decimal" defaultValue={moneyInput(store.min_order_cents)} /></label>
              <label>Tempo de preparo (minutos)<input name="preparo" inputMode="numeric" defaultValue={store.prep_time_minutes} /></label>
              <label className="choice"><input name="pausada" type="checkbox" defaultChecked={store.is_paused} />Pausar pedidos (loja fechada)</label>
              <button className="solid" name="intent" value="loja">Salvar dados</button>
            </Form>
          </section>
        </>
      )}
    </>
  );
}
