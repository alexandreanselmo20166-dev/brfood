import type { Account, PastOrder } from "../lib/account.server";
import { formatBRL } from "../lib/demo-stores";
import { isStopped, stepsFor } from "../lib/order-status";

const date = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Cor e nome da situação, os mesmos das comandas da loja. */
function situation(order: PastOrder) {
  if (order.status === "aguardando_pagamento") return { tone: "new", icon: "💸", label: "Falta pagar" };
  if (isStopped(order.status)) return { tone: "stop", icon: "✖️", label: order.status === "recusado" ? "Recusado" : "Cancelado" };
  const step = stepsFor(order.delivery).find((s) => s.status === order.status);
  const tone = order.status === "recebido" ? "new" : order.status === "entregue" ? "done" : order.status === "aceito" || order.status === "em_preparo" ? "cook" : "ready";
  return { tone, icon: step?.icon ?? "🧾", label: step?.label ?? "Em andamento" };
}

type Props = { account: Account; slug: string; storeName: string; canEdit: boolean; onEdit: () => void; onClose: () => void; children: React.ReactNode };

/** Perfil do cliente: quem é, para onde entregar e os pedidos como comandas. */
export function AccountProfile({ account, slug, storeName, canEdit, onEdit, onClose, children }: Props) {
  const first = account.name.split(" ")[0];
  return (
    <div className="profile">
      <header>
        <span className="avatar" aria-hidden="true">{account.name.charAt(0).toLocaleUpperCase("pt-BR")}</span>
        <div>
          <h2 id="conta">Olá, {first}</h2>
          <p>Cliente {storeName}</p>
        </div>
        <button type="button" className="profile-close" aria-label="Fechar" onClick={onClose}>✕</button>
      </header>
      <div className="profile-body">
        <section className="place" aria-label="Endereço de entrega">
          <span className="pin" aria-hidden="true">📍</span>
          <div>
            <h3>Entregar em</h3>
            <p>{account.address ? [account.address, account.neighborhood].filter(Boolean).join(", ") : "Nenhum endereço salvo"}</p>
          </div>
          {canEdit && <button type="button" onClick={onEdit}>Editar endereço</button>}
        </section>
        <section aria-labelledby="historico">
          <h3 id="historico" className="history">Seus pedidos</h3>
          {account.orders.length === 0 && <p className="empty">🧾 O seu primeiro pedido vai aparecer aqui.</p>}
          <ul>
            {account.orders.map((order) => {
              const now = situation(order);
              return (
                <li key={order.number}>
                  <a className="past-order" data-tone={now.tone} href={`/loja/${slug}/pedido/${order.chave}`}>
                    <span className="past-head">
                      <strong>Pedido nº {order.number}</strong>
                      <span><span aria-hidden="true">{now.icon} </span>{now.label}</span>
                    </span>
                    <span className="past-items">{order.items.join(", ")}</span>
                    <span className="past-foot">
                      <time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time>
                      <b>{formatBRL(order.totalCents)}</b>
                      <span aria-hidden="true">→</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
        {children}
      </div>
    </div>
  );
}
