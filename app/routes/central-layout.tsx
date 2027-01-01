import { NavLink, Outlet } from "react-router";
import { ThemeToggle } from "../components/ThemeToggle";
import { requireAdminMiddleware } from "../lib/central.server";
import { sessionMiddleware } from "../lib/panel.server";
import "../styles/central.css";
import type { Route } from "./+types/central-layout";

export const middleware: Route.MiddlewareFunction[] = [sessionMiddleware, requireAdminMiddleware];
export const meta = () => [{ title: "Central" }, { name: "robots", content: "noindex" }];
export const loader = () => null; // garante que o middleware rode também na navegação no navegador

const ICONS = {
  resumo: "M4 20V10m6 10V4m6 16v-8m4 8H2",
  lojas: "M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z",
  pessoas: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10c0-4 3-6 7-6s7 2 7 6m0-18a4 4 0 0 1 0 8m3 4c2 1 3 3 3 6",
  cadastros: "M9 5H6v16h12V5h-3M9 3h6v4H9Zm0 10 2 2 4-4",
  painel: "M10 6H5v13h13v-5m-4-10h6v6m0-6-9 9",
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

export default function CentralLayout() {
  return (
    <div className="central">
      <header className="central-top"><p>Central</p><span className="role">Administrador</span><ThemeToggle /></header>
      <nav aria-label="Central">
        <NavLink to="/central" end><Icon name="resumo" />Resumo</NavLink>
        <NavLink to="/central/lojas"><Icon name="lojas" />Lojas</NavLink>
        <NavLink to="/central/cadastros"><Icon name="cadastros" />Cadastros</NavLink>
        <NavLink to="/central/pessoas"><Icon name="pessoas" />Pessoas</NavLink>
        <NavLink to="/painel"><Icon name="painel" />Painel</NavLink>
      </nav>
      <main><Outlet /></main>
    </div>
  );
}
