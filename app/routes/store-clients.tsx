import { useState } from "react";
import { Form } from "react-router";
import { formatBRL } from "../lib/demo-stores";
import { FormError } from "../lib/forms";
import { digits } from "../lib/order";
import { check, dbContext, formAction, loadStore, userContext } from "../lib/panel.server";
import type { Route } from "./+types/store-clients";

export async function loader({ params, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store, isMember } = await loadStore(db, context.get(userContext).id, params.slug);
  const { data: customers, error } = await db.from("store_customer_list")
    .select("phone,name,address,neighborhood,last_order_at,orders_count,total_cents")
    .eq("store_id", store.id).order("last_order_at", { ascending: false }).limit(500);
  if (error) throw error;
  return { timezone: store.timezone, isMember, customers };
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
const ORDERS = { recentes: "Mais recentes", gastam: "Que mais compram" };

export default function StoreClients({ loaderData, actionData }: Route.ComponentProps) {
  const { timezone, isMember, customers } = loaderData;
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<keyof typeof ORDERS>("recentes");
  const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: timezone });
  const term = plain(search.trim());
  const filtered = customers.filter((c) => !term || plain(`${c.name} ${c.neighborhood ?? ""}`).includes(term) || (digits(term) && c.phone?.includes(digits(term))));
  const shown = order === "gastam" ? [...filtered].sort((a, b) => (b.total_cents ?? 0) - (a.total_cents ?? 0)) : filtered;

  return (
    <>
      <h1>Clientes</h1>
      <p className="hint">{customers.length === 1 ? "1 cliente" : `${customers.length} clientes`}. Só a sua loja vê esta lista.</p>
      <input className="search-field" type="search" aria-label="Buscar por nome, bairro ou telefone" placeholder="Buscar por nome, bairro ou telefone" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="filters" role="group" aria-label="Ordem">
        {(Object.keys(ORDERS) as (keyof typeof ORDERS)[]).map((id) => <button key={id} type="button" aria-pressed={order === id} onClick={() => setOrder(id)}>{ORDERS[id]}</button>)}
      </div>
      {actionData?.error && <p className="alert" role="alert">{actionData.error}</p>}
      {customers.length === 0 && <p className="empty-row">Quem fizer um pedido aparece aqui.</p>}
      <ul className="list box">
        {shown.map((c) => (
          <li key={c.phone}>
            <details>
              <summary className="row">
                <span className="avatar" aria-hidden="true">{(c.name ?? "?").slice(0, 2).toUpperCase()}</span>
                <span className="who"><h2>{c.name}</h2><small>{c.orders_count === 1 ? "1 pedido" : `${c.orders_count} pedidos`} · {formatBRL(c.total_cents ?? 0)}</small></span>
                {!!c.orders_count && c.last_order_at && <small>{date.format(new Date(c.last_order_at))}</small>}
              </summary>
              <div className="detail">
                {c.address && <p>{[c.address, c.neighborhood].filter(Boolean).join(", ")}</p>}
                <p className="links"><a href={`https://wa.me/55${c.phone}`} target="_blank" rel="noreferrer">WhatsApp {c.phone}</a></p>
                {isMember && (
                  <Form method="post" preventScrollReset onSubmit={(e) => { if (!confirm(`Apagar ${c.name} da lista de clientes?`)) e.preventDefault(); }}>
                    <input type="hidden" name="telefone" value={c.phone ?? ""} />
                    <button className="btn danger" name="intent" value="apagar-cliente">Apagar cadastro</button>
                  </Form>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
