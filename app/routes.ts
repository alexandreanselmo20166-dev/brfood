import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("loja/:slug", "routes/store.tsx"),
  route("aviso-pedido", "routes/order-notice.ts"),
  route("loja/:slug/pix", "routes/store-pix.ts"),
  route("loja/:slug/pedido/:chave", "routes/track.tsx"),
  route("loja/:slug/google", "routes/store-google.ts"),
  layout("routes/panel-layout.tsx", [
    route("entrar", "routes/login.tsx"),
    route("entrar/google", "routes/login-google.ts"),
    route("painel", "routes/panel-home.tsx"),
    route("painel/:slug", "routes/panel-store.tsx"),
    route("painel/:slug/pedidos", "routes/panel-orders.tsx"),
    route("painel/:slug/push", "routes/panel-push.ts"),
    route("painel/:slug/novos", "routes/panel-new-orders.ts"),
    route("painel/:slug/impressora", "routes/panel-printer.tsx"),
    route("painel/:slug/clientes", "routes/panel-customers.tsx"),
    route("painel/:slug/produto/:id", "routes/panel-product.tsx"),
  ]),
  layout("routes/central-layout.tsx", [
    route("central", "routes/central-home.tsx"),
    route("central/lojas", "routes/central-stores.tsx"),
    route("central/cadastros", "routes/central-requests.tsx"),
    route("central/pessoas", "routes/central-people.tsx"),
  ]),
  layout("routes/store-admin-layout.tsx", [
    route("gestao/:slug", "routes/store-sales.tsx"),
    route("gestao/:slug/balanco", "routes/store-balance.tsx"),
    route("gestao/:slug/clientes", "routes/store-clients.tsx"),
  ]),
  route("cadastro", "routes/signup.tsx"),
  route("planos", "routes/plans.tsx"),
  route("privacidade", "routes/privacy.tsx"),
  route("health", "routes/health.ts"),
  route("robots.txt", "routes/robots.ts"),
] satisfies RouteConfig;
