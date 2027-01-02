import { useEffect, useState } from "react";
import { Link } from "react-router";
import { myOrders, type MyOrder } from "../lib/my-orders";
import { isFinal, stepsFor } from "../lib/order-status";

type Now = { status: string; delivery: boolean };
const OTHER: Record<string, string> = { aguardando_pagamento: "💸 Falta pagar", recusado: "✖️ Recusado", cancelado: "✖️ Cancelado", expirado: "✖️ Expirado" };
const label = (now: Now) => {
  const step = stepsFor(now.delivery).find((s) => s.status === now.status);
  return step ? `${step.icon} ${step.label}` : (OTHER[now.status] ?? "");
};

/** Atalho no topo da loja para os últimos pedidos, com a situação de cada um. */
export function MyOrders({ slug }: { slug: string }) {
  const [orders, setOrders] = useState<MyOrder[]>([]);
  const [status, setStatus] = useState<Record<string, Now>>({});
  useEffect(() => {
    const saved = myOrders(slug);
    setOrders(saved);
    if (!saved.length) return;
    void fetch("/aviso-pedido", { method: "POST", body: new URLSearchParams({ intent: "situacao", loja: slug, chaves: saved.map((o) => o.chave).join(",") }) })
      .then((r) => r.json() as Promise<Record<string, Now>>)
      .then(setStatus)
      .catch(() => {});
  }, [slug]);
  if (!orders.length) return null;
  const date = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  // O pedido em andamento fica à vista, sem precisar abrir a lista.
  const active = orders.find((o) => !isFinal(status[o.chave]?.status ?? "entregue"));
  const row = (o: MyOrder, now = status[o.chave]) => (
    <Link to={`/loja/${slug}/pedido/${o.chave}`}>
      <strong>Pedido nº {o.number}</strong>
      <span>{now ? label(now) : ""}</span>
      <time>{date.format(o.at)}</time>
    </Link>
  );
  return (
    <nav className="my-orders" aria-label="Seus pedidos">
      {active && <div className="active">{row(active)}</div>}
      <details>
        <summary>🧾 Meus últimos pedidos ({orders.length})</summary>
        <ul>{orders.map((o) => <li key={o.chave}>{row(o)}</li>)}</ul>
      </details>
    </nav>
  );
}
