import { isRouteErrorResponse, Link, Outlet, useLocation, useParams } from "react-router";
import { OrderAlerts } from "../components/OrderAlerts";
import { ThemeToggle } from "../components/ThemeToggle";
import { sessionMiddleware } from "../lib/panel.server";
import "../styles/panel.css";
import type { Route } from "./+types/panel-layout";

export const middleware: Route.MiddlewareFunction[] = [sessionMiddleware];
export const meta = () => [{ title: "Painel da loja" }, { name: "robots", content: "noindex" }];
export const links = () => [{ rel: "manifest", href: "/manifest.webmanifest" }];

export default function PanelLayout() {
  const login = useLocation().pathname === "/entrar";
  const { slug } = useParams();
  return (
    <div className="panel-app">
      <div className={login ? "topbar over" : "topbar"}>
        <Link to="/painel" className="brand">Painel da loja</Link>
        {slug && <OrderAlerts key={slug} slug={slug} />}
        <ThemeToggle />
      </div>
      <main className="panel-main">
        <Outlet />
      </main>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="wrap">
      <h1>{notFound ? "Não encontrado" : "Algo falhou"}</h1>
      <p><a href="/painel">Voltar ao painel</a></p>
    </main>
  );
}
