import { NavLink, Outlet } from "react-router";
import { OrderAlerts } from "../components/OrderAlerts";
import { ThemeToggle } from "../components/ThemeToggle";
import { loadStore, requireUserMiddleware, sessionMiddleware, dbContext, userContext } from "../lib/panel.server";
import "../styles/central.css";
import type { Route } from "./+types/store-admin-layout";

export const middleware: Route.MiddlewareFunction[] = [sessionMiddleware, requireUserMiddleware];
export const meta = () => [{ title: "Gestão da loja" }, { name: "robots", content: "noindex" }];

export async function loader({ params, context }: Route.LoaderArgs) {
  const { store } = await loadStore(context.get(dbContext), context.get(userContext).id, params.slug);
  return { slug: store.slug, name: store.name };
}

const ICONS = {
  vendas: "M4 20V10m6 10V4m6 16v-8m4 8H2",
  balanco: "M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0Zm14 0-3 7a3 3 0 0 0 6 0Z",
  clientes: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10c0-4 3-6 7-6s7 2 7 6m0-18a4 4 0 0 1 0 8m3 4c2 1 3 3 3 6",
  loja: "M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z",
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

export default function StoreAdminLayout({ loaderData }: Route.ComponentProps) {
  const base = `/gestao/${loaderData.slug}`;
  return (
    <div className="central">
      <header className="central-top"><p>{loaderData.name}</p><span className="role">Gestão</span><OrderAlerts key={loaderData.slug} slug={loaderData.slug} /><ThemeToggle /></header>
      <nav aria-label="Gestão da loja">
        <NavLink to={base} end><Icon name="vendas" />Vendas</NavLink>
        <NavLink to={`${base}/balanco`}><Icon name="balanco" />Balanço</NavLink>
        <NavLink to={`${base}/clientes`}><Icon name="clientes" />Clientes</NavLink>
        <NavLink to={`/painel/${loaderData.slug}`}><Icon name="loja" />Minha loja</NavLink>
      </nav>
      <main><Outlet /></main>
    </div>
  );
}
