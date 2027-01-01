import { Form, Link, useNavigation } from "react-router";
import { ok, read } from "../lib/central.server";
import { brDate, storeChip, type AdminStore } from "../lib/central";
import { formatBRL } from "../lib/demo-stores";
import { FormError } from "../lib/forms";
import { dbContext, formAction } from "../lib/panel.server";
import type { Route } from "./+types/central-stores";

export async function loader({ context }: Route.LoaderArgs) {
  return { stores: await read<AdminStore[]>(context.get(dbContext), "admin_stores") };
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const db = context.get(dbContext);
  const store = String(form.get("loja") ?? "");
  return formAction(async () => {
    switch (form.get("intent")) {
      case "publicar":
        return ok(await db.rpc("review_store", { p_store: store, p_status: "approved", p_commission_bps: 0 }));
      case "suspender":
        return ok(await db.rpc("review_store", { p_store: store, p_status: "suspended" }));
      case "mensalidade": {
        const date = String(form.get("ate") ?? "");
        if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new FormError("Data inválida.");
        // Data vazia limpa a marcação.
        return ok(await db.rpc("admin_set_paid_until", { p_store: store, p_date: (date || null) as string }));
      }
      case "dono":
        return ok(await db.rpc("admin_add_owner", { p_store: store, p_email: String(form.get("email") ?? "") }));
      default:
        throw new FormError("Ação desconhecida.");
    }
  });
}

export default function CentralStores({ loaderData, actionData }: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";
  return (
    <>
      <h1>Lojas</h1>
      {actionData?.error && <p className="alert" role="alert">{actionData.error}</p>}
      {loaderData.stores.length === 0 && <p className="empty-row">Nenhuma loja ainda.</p>}
      <ul className="list box">
        {loaderData.stores.map((s) => {
          const chip = storeChip(s);
          return (
            <li key={s.id}>
              <details>
                <summary className="row">
                  <span className="avatar" aria-hidden="true">{s.name.slice(0, 2).toUpperCase()}</span>
                  <span className="who"><strong>{s.name}</strong><small>{s.orders_30d} pedidos em 30 dias · {formatBRL(s.sales_30d)}</small></span>
                  <span className="chip" data-tone={chip.tone}>{chip.label}</span>
                </summary>
                <div className="detail">
                  <dl className="facts-list">
                    <div><dt>Dono</dt><dd>{s.owners.join(", ") || "ninguém vinculado"}</dd></div>
                    <div><dt>Clientes cadastrados</dt><dd>{s.customers}</dd></div>
                    <div><dt>Mensalidade paga até</dt><dd>{s.paid_until ? brDate(s.paid_until) : "não marcada"}</dd></div>
                  </dl>
                  <p className="links"><Link to={`/loja/${s.slug}`}>Ver loja</Link><Link to={`/painel/${s.slug}`}>Abrir no painel</Link></p>
                  <Form method="post" preventScrollReset className="inline">
                    <input type="hidden" name="loja" value={s.id} />
                    <label>Paga até<input type="date" name="ate" defaultValue={s.paid_until ?? ""} /></label>
                    <button className="btn" name="intent" value="mensalidade" disabled={busy}>Salvar data</button>
                  </Form>
                  <Form method="post" preventScrollReset className="inline">
                    <input type="hidden" name="loja" value={s.id} />
                    <label>Vincular dono (e-mail)<input type="email" name="email" required maxLength={200} /></label>
                    <button className="btn" name="intent" value="dono" disabled={busy}>Vincular</button>
                  </Form>
                  <Form method="post" preventScrollReset onSubmit={(e) => {
                    const leaving = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "suspender";
                    if (leaving && !confirm(`Suspender ${s.name}? A loja sai do ar para os clientes.`)) e.preventDefault();
                  }}>
                    <input type="hidden" name="loja" value={s.id} />
                    {s.status === "approved"
                      ? <button className="btn danger" name="intent" value="suspender" disabled={busy}>Suspender loja</button>
                      : <button className="btn primary" name="intent" value="publicar" disabled={busy}>Publicar loja</button>}
                  </Form>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
