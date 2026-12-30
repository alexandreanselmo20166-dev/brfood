import { index, route, type RouteConfig } from "@react-router/dev/routes";

export default [index("routes/home.tsx"), route("loja/:slug", "routes/store.tsx"), route("health", "routes/health.ts"), route("robots.txt", "routes/robots.ts")] satisfies RouteConfig;
