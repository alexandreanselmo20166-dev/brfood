import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("loja/:slug", "routes/store.tsx"),
  route("loja/:slug/google", "routes/store-google.ts"),
  layout("routes/panel-layout.tsx", [
    route("entrar", "routes/login.tsx"),
    route("painel", "routes/panel-home.tsx"),
    route("painel/:slug", "routes/panel-store.tsx"),
    route("painel/:slug/pedidos", "routes/panel-orders.tsx"),
    route("painel/:slug/clientes", "routes/panel-customers.tsx"),
    route("painel/:slug/produto/:id", "routes/panel-product.tsx"),
  ]),
  route("privacidade", "routes/privacy.tsx"),
  route("health", "routes/health.ts"),
  route("robots.txt", "routes/robots.ts"),
] satisfies RouteConfig;
