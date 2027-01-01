import { Link } from "react-router";
import { read } from "../lib/central.server";
import { storeChip, type AdminStore, type Overview } from "../lib/central";
import { formatBRL } from "../lib/demo-stores";
import { dbContext } from "../lib/panel.server";
import type { Route } from "./+types/central-home";

export async function loader({ context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const [overview, stores] = await Promise.all([read<Overview>(db, "admin_overview"), read<AdminStore[]>(db, "admin_stores")]);
  return { overview, attention: stores.filter((s) => storeChip(s).tone !== "good") };
}

const weekday = (day: string) => new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)).replace(".", "");

export default function CentralHome({ loaderData }: Route.ComponentProps) {
  const { overview, attention } = loaderData;
  const max = Math.max(1, ...overview.days.map((d) => d.orders));
  return (
    <>
      <h1>Resumo de hoje</h1>
      <dl className="kpis">
        <div><dt>Pedidos</dt><dd>{overview.orders_today}</dd></div>
        <div><dt>Vendas nas lojas</dt><dd>{formatBRL(overview.sales_today)}</dd></div>
        <div><dt>Lojas no ar</dt><dd>{overview.stores_active}</dd></div>
        <div><dt>Cadastros de clientes</dt><dd>{overview.customers}</dd></div>
      </dl>
      <section className="box" aria-labelledby="semana">
        <h2 id="semana">Pedidos nos últimos 7 dias</h2>
        <ol className="chart">
          {overview.days.map((d) => (
            <li key={d.day}>
              <span>{d.orders}</span>
              <i style={{ height: `${(d.orders / max) * 6}rem` }} />
              <small>{weekday(d.day)}</small>
            </li>
          ))}
        </ol>
      </section>
      <section className="box" aria-labelledby="atencao">
        <h2 id="atencao">Pede atenção</h2>
        {attention.length === 0 && <p className="empty-row">Nada pendente. Todas as lojas estão no ar e em dia.</p>}
        <ul className="list">
          {attention.map((s) => {
            const chip = storeChip(s);
            return (
              <li key={s.id}>
                <Link to="/central/lojas" className="row">
                  <span className="avatar" aria-hidden="true">{s.name.slice(0, 2).toUpperCase()}</span>
                  <span className="who"><strong>{s.name}</strong><small>/loja/{s.slug}</small></span>
                  <span className="chip" data-tone={chip.tone}>{chip.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
