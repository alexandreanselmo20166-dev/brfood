import { useState } from "react";
import { Form, Link } from "react-router";
import { PageHero } from "../components/PageHero";
import { formatBRL } from "../lib/demo-stores";
import { FormError } from "../lib/forms";
import { digits } from "../lib/order";
import { check, dbContext, formAction, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import "../styles/panel.css";
import type { Route } from "./+types/panel-customers";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

export async function loader({ params, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store, isMember } = await loadStore(db, context.get(userContext).id, params.slug);
  const { data: customers, error } = await db.from("store_customer_list")
    .select("phone,name,address,neighborhood,last_order_at,orders_count,total_cents")
    .eq("store_id", store.id).order("last_order_at", { ascending: false }).limit(500);
  if (error) throw error;
  return { slug: store.slug, name: store.name, timezone: store.timezone, isMember, customers };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const db = context.get(dbContext);
  const { store } = await loadStore(db, context.get(userContext).id, params.slug);
  const form = await request.formData();
  return formAction(async () => {
    if (form.get("intent") !== "apagar-cliente") throw new FormError("Ação desconhecida.");
    check(await db.from("store_customers").delete().eq("store_id", store.id).eq("phone", String(form.get("telefone"))).select("phone"));
  });
}

const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default function PanelCustomers({ loaderData, actionData }: Route.ComponentProps) {
  const { slug, name, timezone, isMember, customers } = loaderData;
  const [search, setSearch] = useState("");
  const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: timezone });
  const term = plain(search.trim());
  const shown = customers.filter((c) => !term || plain(`${c.name} ${c.neighborhood ?? ""}`).includes(term) || (digits(term) && c.phone?.includes(digits(term))));

  return (
    <>
      <PageHero seed={slug} title={`Clientes de ${name}`}>
        <p>{customers.length === 1 ? "1 cliente" : `${customers.length} clientes`}. Só a sua loja vê esta lista.</p>
        <p><Link className="hero-button" to={`/painel/${slug}`}>Voltar para a loja</Link></p>
      </PageHero>
      <div className="wrap tickets">
        {actionData?.error && <p className="error toast" role="alert">{actionData.error}</p>}
        {customers.length === 0 && <p>Quem fizer um pedido aparece aqui.</p>}
        {customers.length > 5 && <label className="search">Buscar por nome, bairro ou telefone<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>}
        {shown.map((c) => (
          <section key={c.phone} className="ticket" aria-label={c.name ?? ""}>
            <h2>{c.name}</h2>
            <p><a href={`https://wa.me/55${c.phone}`} target="_blank" rel="noreferrer">WhatsApp {c.phone}</a></p>
            {c.address && <p>{[c.address, c.neighborhood].filter(Boolean).join(", ")}</p>}
            <p><strong>{c.orders_count === 1 ? "1 pedido" : `${c.orders_count} pedidos`}, {formatBRL(c.total_cents ?? 0)}</strong></p>
            {!!c.orders_count && c.last_order_at && <p className="note">Último pedido em {date.format(new Date(c.last_order_at))}</p>}
            {isMember && (
              <Form method="post" preventScrollReset onSubmit={(e) => { if (!confirm(`Apagar ${c.name} da lista de clientes?`)) e.preventDefault(); }}>
                <input type="hidden" name="telefone" value={c.phone ?? ""} />
                <button className="link-button" name="intent" value="apagar-cliente">Apagar cadastro</button>
              </Form>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
