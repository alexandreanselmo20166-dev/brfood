import { useEffect } from "react";
import { Form, Link, useRevalidator } from "react-router";
import { PageHero } from "../components/PageHero";
import { formatBRL } from "../lib/demo-stores";
import { FormError } from "../lib/forms";
import { isPayment, PAYMENTS } from "../lib/order";
import { check, dbContext, formAction, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import type { Database } from "../types/database";
import type { Route } from "./+types/panel-orders";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

type Status = Database["public"]["Enums"]["order_status"];
const LABEL: Partial<Record<Status, string>> = {
  recebido: "Novo", aceito: "Aceito", em_preparo: "Em preparo", pronto: "Pronto",
  saiu_para_entrega: "Saiu para entrega", entregue: "Entregue", recusado: "Recusado", cancelado: "Cancelado",
};
// Botões de cada etapa; o banco confere se a mudança é permitida.
const NEXT: Partial<Record<Status, [Status, string][]>> = {
  recebido: [["aceito", "Aceitar"], ["recusado", "Recusar"]],
  aceito: [["em_preparo", "Começar preparo"], ["cancelado", "Cancelar"]],
  em_preparo: [["pronto", "Marcar pronto"], ["cancelado", "Cancelar"]],
  pronto: [["saiu_para_entrega", "Saiu para entrega"]],
  saiu_para_entrega: [["entregue", "Entregue"]],
};

export async function loader({ params, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store, isMember } = await loadStore(db, context.get(userContext).id, params.slug);
  const { data: orders, error } = await db.from("orders")
    .select("id,number,status,payment_method,total_cents,contact_name,contact_phone,delivery_address,notes,created_at,order_items(id,name,quantity,notes,order_item_options(name))")
    .eq("store_id", store.id).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return { slug: store.slug, name: store.name, timezone: store.timezone, isMember, orders };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const db = context.get(dbContext);
  await loadStore(db, context.get(userContext).id, params.slug);
  const form = await request.formData();
  return formAction(async () => {
    const to = String(form.get("para")) as Status;
    if (!Object.values(NEXT).flat().some(([status]) => status === to)) throw new FormError("Ação desconhecida.");
    check(await db.rpc("transition_order", { p_order: String(form.get("id")), p_to: to }));
  });
}

export default function PanelOrders({ loaderData, actionData }: Route.ComponentProps) {
  const { slug, name, timezone, isMember, orders } = loaderData;
  const { revalidate } = useRevalidator();
  // Atualização periódica simples; o tempo real entra depois.
  useEffect(() => {
    const timer = setInterval(() => void revalidate(), 20_000);
    return () => clearInterval(timer);
  }, [revalidate]);
  const time = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: timezone });

  return (
    <>
      <PageHero seed={slug} title={`Pedidos de ${name}`}>
        <p>A lista se atualiza sozinha a cada 20 segundos.</p>
        <p><Link className="hero-button" to={`/painel/${slug}`}>Voltar para a loja</Link>{" "}<Link className="hero-button" to={`/painel/${slug}/clientes`}>Ver clientes</Link></p>
      </PageHero>
      <div className="wrap tickets">
      {actionData?.error && <p className="error toast" role="alert">{actionData.error}</p>}
      {orders.length === 0 && <p>Nenhum pedido ainda. Divulgue o link da loja para os clientes.</p>}
      {orders.map((order) => {
        const delivery = order.delivery_address as { texto?: string; bairro?: string } | null;
        const address = delivery && [delivery.texto, delivery.bairro].filter(Boolean).join(", ");
        return (
          <section key={order.id} className="ticket order" data-status={order.status} aria-label={`Pedido ${order.number}`}>
            <h2>Pedido nº {order.number}: {LABEL[order.status] ?? order.status}</h2>
            <p className="note">{time.format(new Date(order.created_at))}</p>
            <ul className="rows">
              {order.order_items.map((item) => (
                <li key={item.id}>
                  <span>{item.quantity}x {item.name} {item.order_item_options.length > 0 && `(${item.order_item_options.map((o) => o.name).join(", ")})`}
                  {item.notes && <strong className="item-change">{item.notes}</strong>}</span>
                </li>
              ))}
            </ul>
            <p><strong>{formatBRL(order.total_cents)}</strong>, {isPayment(order.payment_method) ? PAYMENTS[order.payment_method] : order.payment_method}</p>
            <p>{order.contact_name}, {order.contact_phone}</p>
            <p>{address ?? "Vai retirar na loja"}</p>
            {order.notes && <p>Obs.: {order.notes}</p>}
            {isMember && NEXT[order.status] && (
              <Form method="post" className="buttons" preventScrollReset>
                <input type="hidden" name="id" value={order.id} />
                {(NEXT[order.status] ?? []).map(([to, label], i) => (
                  <button key={to} className={i === 0 ? "solid" : "ghost"} name="para" value={to}>{label}</button>
                ))}
              </Form>
            )}
          </section>
        );
      })}
      </div>
    </>
  );
}
