import { Link } from "react-router";
import { brDate } from "../lib/central";
import { formatBRL } from "../lib/demo-stores";
import { PAYMENTS, isPayment } from "../lib/order";
import { dbContext, userContext } from "../lib/panel.server";
import { change, periodRange, PERIODS, type Period } from "../lib/report";
import { loadOwned, report } from "../lib/store-admin.server";
import type { Route } from "./+types/store-sales";

export async function loader({ params, request, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store } = await loadOwned(db, context.get(userContext).id, params.slug);
  const asked = new URL(request.url).searchParams.get("periodo") ?? "";
  const period = (asked in PERIODS ? asked : "7dias") as Period;
  const range = periodRange(period);
  const [now, before] = await Promise.all([report(db, store.id, range.current), report(db, store.id, range.previous)]);
  return { period, range: range.current, now, before };
}

export default function StoreSales({ loaderData }: Route.ComponentProps) {
  const { period, range, now, before } = loaderData;
  const ticket = (total: number, orders: number) => (orders ? Math.round(total / orders) : 0);
  const max = Math.max(1, ...now.days.map((d) => d.total));
  const compare = (a: number, b: number) => {
    const delta = change(a, b);
    return delta && <small className={a >= b ? "up" : "down"}>{delta} vs. período anterior</small>;
  };
  return (
    <>
      <h1>Vendas</h1>
      <div className="filters">
        {Object.entries(PERIODS).map(([id, label]) => <Link key={id} to={`?periodo=${id}`} aria-current={period === id ? "true" : undefined} preventScrollReset>{label}</Link>)}
      </div>
      <p className="hint">De {brDate(range.from)} a {brDate(range.to)}. Conta todo pedido que não foi recusado nem cancelado.</p>
      <dl className="kpis">
        <div><dt>Faturamento</dt><dd>{formatBRL(now.total)}</dd>{compare(now.total, before.total)}</div>
        <div><dt>Pedidos</dt><dd>{now.orders}</dd>{compare(now.orders, before.orders)}</div>
        <div><dt>Valor médio por pedido</dt><dd>{formatBRL(ticket(now.total, now.orders))}</dd>{compare(ticket(now.total, now.orders), ticket(before.total, before.orders))}</div>
        <div><dt>Clientes novos</dt><dd>{now.new_customers}</dd>{compare(now.new_customers, before.new_customers)}</div>
      </dl>
      {now.days.length > 1 && (
        <section className="box" aria-labelledby="por-dia">
          <h2 id="por-dia">Faturamento por dia</h2>
          <ol className={now.days.length > 10 ? "chart dense" : "chart"}>
            {now.days.map((d) => (
              <li key={d.day} title={`${brDate(d.day)}: ${formatBRL(d.total)}`}>
                <i style={{ height: `${(d.total / max) * 7}rem` }} />
                <small>{d.day.slice(8)}</small>
                <span className="sr-only">{formatBRL(d.total)}</span>
              </li>
            ))}
          </ol>
          <p className="chart-note">Melhor dia: {formatBRL(Math.max(0, ...now.days.map((d) => d.total)))}</p>
        </section>
      )}
      <section className="box" aria-labelledby="mais-vendidos">
        <h2 id="mais-vendidos">Mais vendidos</h2>
        {now.products.length === 0 ? <p className="empty-row">Nenhum pedido neste período.</p> : (
          <ol className="list">
            {now.products.map((p, i) => <li key={p.name} className="row"><span className="avatar" aria-hidden="true">{i + 1}º</span><span className="who"><strong>{p.name}</strong></span><span>{p.quantity} un.</span></li>)}
          </ol>
        )}
      </section>
      {now.orders > 0 && (
        <section className="box" aria-labelledby="como">
          <h2 id="como">Como pagaram e receberam</h2>
          <ul className="list">
            {now.payments.map((p) => <li key={p.method} className="row"><span className="who"><strong>{isPayment(p.method) ? PAYMENTS[p.method] : p.method}</strong><small>{p.orders} {p.orders === 1 ? "pedido" : "pedidos"}</small></span><span>{formatBRL(p.total)}</span></li>)}
            <li className="row"><span className="who"><strong>Entrega</strong></span><span>{now.deliveries} de {now.orders}</span></li>
            <li className="row"><span className="who"><strong>Retirada na loja</strong></span><span>{now.orders - now.deliveries} de {now.orders}</span></li>
          </ul>
        </section>
      )}
    </>
  );
}
