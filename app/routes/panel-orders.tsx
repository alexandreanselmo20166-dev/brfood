import { useEffect, useState } from "react";
import { Link, useRevalidator } from "react-router";
import { OrderCard } from "../components/OrderCard";
import { PageHero } from "../components/PageHero";
import { Receipt } from "../components/Receipt";
import { formatBRL } from "../lib/demo-stores";
import { FormError } from "../lib/forms";
import { CANCEL_REASONS, OTHER_REASON } from "../lib/order-status";
import { isPayment, PAYMENTS } from "../lib/order";
import { check, dbContext, formAction, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import { DEFAULT_PRINTER, escpos, loadPrinter, type ReceiptOrder } from "../lib/printer";
import { send } from "../lib/printer-device";
import { cloudflareContext } from "../lib/context";
import { payments } from "../lib/pix.server";
import type { Database } from "../types/database";
import type { Route } from "./+types/panel-orders";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

type Status = Database["public"]["Enums"]["order_status"];
const LABEL: Partial<Record<Status, string>> = {
  aguardando_pagamento: "Aguardando Pix", recebido: "Novo", aceito: "Aceito", em_preparo: "Em preparo", pronto: "Pronto",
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
    .select("id,number,status,payment_method,subtotal_cents,delivery_fee_cents,total_cents,contact_name,contact_phone,delivery_address,notes,created_at,paid_at,refunded_at,order_items(id,name,quantity,notes,order_item_options(name)),order_events(reason)")
    .eq("store_id", store.id).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return { slug: store.slug, name: store.name, timezone: store.timezone, isMember, orders };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const db = context.get(dbContext);
  const { env } = context.get(cloudflareContext);
  await loadStore(db, context.get(userContext).id, params.slug);
  const form = await request.formData();
  const result = await formAction(async () => {
    const to = String(form.get("para")) as Status;
    if (!Object.values(NEXT).flat().some(([status]) => status === to)) throw new FormError("Ação desconhecida.");
    const order = String(form.get("id"));
    const stopping = to === "recusado" || to === "cancelado";
    let reason = stopping ? String(form.get("motivo") ?? "") : "";
    if (reason === OTHER_REASON) reason = String(form.get("outro") ?? "").trim().slice(0, 200);
    else if (reason && !CANCEL_REASONS.includes(reason)) reason = "";
    if (stopping && !reason) throw new FormError("Escolha o motivo para o cliente saber o que aconteceu.");
    check(await db.rpc("transition_order", { p_order: order, p_to: to, ...(reason && { p_reason: reason }) }));
    // Avisa o cliente que ligou as notificações; se falhar, o pedido segue normal.
    const { data: changed } = await db.from("orders").select("number,paid_at").eq("id", order).maybeSingle();
    if (changed) {
      context.get(cloudflareContext).ctx.waitUntil(fetch(`${env.SUPABASE_URL}/functions/v1/avisar-pedido`,
        { method: "POST", body: JSON.stringify({ cliente: changed.number }) }).catch(() => null));
    }
    // Pedido pago que a loja recusa ou cancela: devolve o dinheiro.
    if (stopping) {
      if (changed?.paid_at) {
        const refund = await payments<{ refunded?: boolean }>(env.SUPABASE_URL, { acao: "estornar", numero: changed.number });
        if (!refund.refunded) throw new FormError("O pedido foi cancelado, mas o estorno falhou. Devolva o valor pelo Mercado Pago.");
      }
    }
  });
  // Aceitou pelo botão "e imprimir": a tela abre a impressão deste pedido.
  const print = form.get("para") === "aceito" && "error" in result && result.error === null;
  return print ? { error: null, print: String(form.get("id")), at: Date.now() } : result;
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

  // Configuração feita na tela "Impressora", guardada neste aparelho.
  const [printer, setPrinter] = useState(DEFAULT_PRINTER);
  useEffect(() => setPrinter(loadPrinter()), []);
  const [printError, setPrintError] = useState<string | null>(null);

  const [job, setJob] = useState<{ id: string; at: number } | null>(null);
  const accepted = actionData && "print" in actionData ? actionData : null;
  if (printer.auto && accepted?.print && accepted.at && accepted.at > (job?.at ?? 0)) setJob({ id: accepted.print, at: accepted.at });
  const receiptOf = (order: (typeof orders)[number]): ReceiptOrder => {
    const delivery = order.delivery_address as { texto?: string; bairro?: string } | null;
    return {
      number: order.number, date: time.format(new Date(order.created_at)),
      payment: isPayment(order.payment_method) ? PAYMENTS[order.payment_method] : order.payment_method,
      subtotalCents: order.subtotal_cents, feeCents: order.delivery_fee_cents, totalCents: order.total_cents,
      name: order.contact_name ?? "", phone: order.contact_phone ?? "",
      address: delivery && [delivery.texto, delivery.bairro].filter(Boolean).join(", "), notes: order.notes,
      items: order.order_items.map((i) => ({ id: i.id, quantity: i.quantity, name: i.name, notes: i.notes, options: i.order_item_options.map((o) => o.name) })),
    };
  };
  const printing = job && orders.find((o) => o.id === job.id);
  useEffect(() => {
    if (!job) return;
    const settings = loadPrinter();
    const order = orders.find((o) => o.id === job.id);
    if (settings.mode === "sistema") window.print();
    else if (order) send(settings.mode, escpos(name, receiptOf(order), settings.paper), settings.copies)
      .then(() => setPrintError(null))
      .catch((error: unknown) => setPrintError(error instanceof Error ? error.message : "A impressora não respondeu."));
    // Só um novo pedido de impressão (job) dispara; a atualização automática da lista, não.
  }, [job]);

  const card = (order: (typeof orders)[number]) => {
    const delivery = order.delivery_address as { texto?: string; bairro?: string } | null;
    const address = delivery && [delivery.texto, delivery.bairro].filter(Boolean).join(", ");
    const printable = order.status !== "recusado" && order.status !== "cancelado" && order.status !== "recebido";
    const actions = (isMember ? (NEXT[order.status] ?? []) : []).map(([to, label]): [string, string] => [to,
      to !== "aceito" ? label : order.payment_method === "pix" && !order.paid_at ? "Pix recebido: aceitar e imprimir" : "Aceitar e imprimir"]);
    return (
      <OrderCard key={order.id} id={order.id} number={order.number} status={order.status} delivery={!!delivery}
        label={LABEL[order.status] ?? order.status} time={time.format(new Date(order.created_at))} actions={actions}
        onPrint={printable ? () => setJob({ id: order.id, at: Date.now() }) : undefined}>
        <ul className="items">
          {order.order_items.map((item) => (
            <li key={item.id}>
              <b>{item.quantity}x</b>
              <span>{item.name}
                {item.order_item_options.length > 0 && <small>{item.order_item_options.map((o) => o.name).join(", ")}</small>}
                {item.notes && <strong className="item-change">{item.notes}</strong>}
              </span>
            </li>
          ))}
        </ul>
        {order.notes && <p><strong className="item-change">Obs.: {order.notes}</strong></p>}
        <div className="money">
          <strong>{formatBRL(order.total_cents)}</strong>
          {order.paid_at
            ? <span className="badge paid">{order.refunded_at ? "Pix devolvido ao cliente" : "Pago pelo Pix automático"}</span>
            : <span className="badge">{isPayment(order.payment_method) ? PAYMENTS[order.payment_method] : order.payment_method}</span>}
        </div>
        <p><strong>{delivery ? "🛵 Entregar" : "🛍️ Vai retirar na loja"}</strong>{address && <><br />{address}</>}</p>
        <p>{order.contact_name}, <a href={`tel:${order.contact_phone}`}>{order.contact_phone}</a></p>
        {(order.status === "recusado" || order.status === "cancelado") && (() => {
          const reason = order.order_events.find((e) => e.reason)?.reason;
          const text = `Olá, ${order.contact_name}. O seu pedido nº ${order.number} foi cancelado.${reason ? ` Motivo: ${reason}.` : ""}`;
          return (
            <>
              {reason && <p><strong>Motivo: {reason}</strong></p>}
              <a className="pill" href={`https://wa.me/55${(order.contact_phone ?? "").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Avisar o cliente pelo WhatsApp</a>
            </>
          );
        })()}
      </OrderCard>
    );
  };
  const groups: [string, typeof orders][] = [
    ["Novos", orders.filter((o) => o.status === "recebido")],
    ["Em andamento", orders.filter((o) => ["aceito", "em_preparo", "pronto", "saiu_para_entrega"].includes(o.status))],
    ["Finalizados", orders.filter((o) => ["entregue", "recusado", "cancelado", "expirado", "aguardando_pagamento", "pago"].includes(o.status))],
  ];

  return (
    <>
      <PageHero title={`Pedidos de ${name}`}>
        <p>A lista se atualiza sozinha a cada 20 segundos.</p>
        <p><Link className="hero-button" to={`/painel/${slug}`}>Voltar para a loja</Link>{" "}<Link className="hero-button" to={`/gestao/${slug}/clientes`}>Ver clientes</Link></p>
      </PageHero>
      <div className="wrap board">
      {actionData?.error && <p className="error toast" role="alert">{actionData.error}</p>}
      {orders.length === 0 && <p>Nenhum pedido ainda. Divulgue o link da loja para os clientes.</p>}
      {printError && <p className="error toast" role="alert">{printError}</p>}
      <p className="paper"><Link className="pill" to={`/painel/${slug}/impressora`}>Configurar impressora</Link></p>
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title} aria-label={title}>
          <h2>{title} <span>{list.length}</span></h2>
          <div className="comandas">{list.map(card)}</div>
        </section>
      ))}
      </div>
      {printing && printer.mode === "sistema" && <Receipt store={name} order={receiptOf(printing)} paper={printer.paper} />}
    </>
  );
}
