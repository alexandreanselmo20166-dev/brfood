import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/root";
import bricolage from "./assets/fonts/bricolage-var.woff2?url";
import instrument from "./assets/fonts/instrument-400.woff2?url";
import { themeFromCookie } from "./lib/theme";
import "./styles/app.css";

export const links: Route.LinksFunction = () =>
  [bricolage, instrument].map((href) => ({ rel: "preload", as: "font", type: "font/woff2", href, crossOrigin: "anonymous" }));

export function loader({ request }: Route.LoaderArgs) {
  return { theme: themeFromCookie(request.headers.get("Cookie")) };
}

export function Layout({ children }: { children: React.ReactNode }) {
  const theme = useRouteLoaderData<typeof loader>("root")?.theme;
  return (
    <html lang="pt-BR" data-theme={theme}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="wrap">
      <h1>{notFound ? "Página não encontrada" : "Algo falhou"}</h1>
      <p>
        <a href="/">{notFound ? "Voltar ao início" : "Recarregar a página inicial"}</a>
      </p>
    </main>
  );
}
