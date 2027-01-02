import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { PastOrder } from "../lib/account.server";
import { myOrders, type MyOrder } from "../lib/my-orders";
import { isFinal, stepsFor } from "../lib/order-status";

type Now = { status: string; delivery: boolean };
const OTHER: Record<string, string> = { aguardando_pagamento: "💸 Falta pagar", recusado: "✖️ Recusado", cancelado: "✖️ Cancelado", expirado: "✖️ Expirado" };
const label = (now: Now) => {
  const step = stepsFor(now.delivery).find((s) => s.status === now.status);
  return step ? `${step.icon} ${step.label}` : (OTHER[now.status] ?? "");
};

/** Atalho no topo da loja para os últimos pedidos. Com a conta aberta eles vêm da conta, em qualquer aparelho. */
export function MyOrders({ slug, account = [] }: { slug: string; account?: PastOrder[] }) {
  const [device, setDevice] = useState<MyOrder[]>([]);
  const [status, setStatus] = useState<Record<string, Now>>({});
  useEffect(() => {
    // No aparelho ficam só os pedidos feitos sem conta.
    const saved = myOrders(slug);
    setDevice(saved);
    if (!saved.length) return;
    void fetch("/aviso-pedido", { method: "POST", body: new URLSearchParams({ intent: "situacao", loja: slug, chaves: saved.map((o) => o.chave).join(",") }) })
      .then((r) => r.json() as Promise<Record<string, Now>>)
      .then(setStatus)
      .catch(() => {});
  }, [slug]);
  const fromAccount = new Set(account.map((o) => o.chave));
  const orders = [
    ...account.map((o) => ({ chave: o.chave, number: o.number, at: Date.parse(o.createdAt), now: { status: o.status, delivery: o.delivery } as Now })),
    ...device.filter((o) => !fromAccount.has(o.chave)).map((o) => ({ ...o, now: status[o.chave] })),
  ].sort((a, b) => b.at - a.at).slice(0, 5);
  if (!orders.length) return null;
  const date = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  // O pedido em andamento fica à vista, sem precisar abrir a lista.
  const active = orders.find((o) => !isFinal(o.now?.status ?? "entregue"));
  const row = (o: (typeof orders)[number]) => (
    <Link to={`/loja/${slug}/pedido/${o.chave}`}>
      <strong>Pedido nº {o.number}</strong>
      <span>{o.now ? label(o.now) : ""}</span>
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
