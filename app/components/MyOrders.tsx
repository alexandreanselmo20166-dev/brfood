import { Link } from "react-router";
import type { PastOrder } from "../lib/account.server";
import { isFinal, stepsFor } from "../lib/order-status";

const OTHER: Record<string, string> = { aguardando_pagamento: "💸 Falta pagar", recusado: "✖️ Recusado", cancelado: "✖️ Cancelado", expirado: "✖️ Expirado" };
const label = (order: PastOrder) => {
  const step = stepsFor(order.delivery).find((s) => s.status === order.status);
  return step ? `${step.icon} ${step.label}` : (OTHER[order.status] ?? "");
};
const date = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Atalho no topo da loja para os últimos pedidos da conta, em qualquer aparelho. */
export function MyOrders({ slug, orders = [] }: { slug: string; orders?: PastOrder[] }) {
  const last = orders.slice(0, 5);
  if (!last.length) return null;
  // O pedido em andamento fica à vista, sem precisar abrir a lista.
  const active = last.find((o) => !isFinal(o.status));
  const row = (o: PastOrder) => (
    <Link to={`/loja/${slug}/pedido/${o.chave}`}>
      <strong>Pedido nº {o.number}</strong>
      <span>{label(o)}</span>
      <time>{date.format(new Date(o.createdAt))}</time>
    </Link>
  );
  return (
    <nav className="my-orders" aria-label="Seus pedidos">
      {active && <div className="active">{row(active)}</div>}
      <details>
        <summary>🧾 Meus últimos pedidos ({last.length})</summary>
        <ul>{last.map((o) => <li key={o.chave}>{row(o)}</li>)}</ul>
      </details>
    </nav>
  );
}
