import { createServerClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createContext, data, redirect, type MiddlewareFunction } from "react-router";
import type { Database } from "../types/database";
import { cloudflareContext } from "./context";
import { FormError } from "./forms";

export type Db = SupabaseClient<Database>;
export const dbContext = createContext<Db>();
export const userContext = createContext<User>();

/** Cliente com a sessão do cookie: toda consulta roda com as permissões de quem entrou. */
export const sessionMiddleware: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  // Envio de formulário só vale se vier do próprio site (proteção contra CSRF).
  if (request.method !== "GET" && request.method !== "HEAD" && request.headers.get("Origin") !== new URL(request.url).origin) {
    throw new Response("Origem não permitida", { status: 403 });
  }
  const { env } = context.get(cloudflareContext);
  const headers = new Headers();
  const db = createServerClient<Database>(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: { httpOnly: true, secure: true, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => parseCookieHeader(request.headers.get("Cookie") ?? "").map((c) => ({ name: c.name, value: c.value ?? "" })),
      setAll: (cookies) => {
        for (const c of cookies) headers.append("Set-Cookie", serializeCookieHeader(c.name, c.value, c.options));
      },
    },
  });
  context.set(dbContext, db);
  const response = await next();
  for (const cookie of headers.getSetCookie()) response.headers.append("Set-Cookie", cookie);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
};

export const requireUserMiddleware: MiddlewareFunction<Response> = async ({ context }, next) => {
  const { data: auth } = await context.get(dbContext).auth.getUser(); // confere com o servidor de Auth
  if (!auth.user) throw redirect("/entrar");
  // Ter conta não basta: sem aprovação do administrador, ninguém abre o painel.
  const access = await context.get(dbContext).rpc("panel_access");
  if (access.error) throw access.error;
  if (!access.data) {
    await context.get(dbContext).auth.signOut({ scope: "local" });
    throw redirect("/entrar?aguardando=1");
  }
  context.set(userContext, auth.user);
  return next();
};

/** Loja que a pessoa pode administrar. Para as demais, a resposta é a mesma de "não existe". */
export async function loadStore(db: Db, userId: string, slug: string) {
  const { data: store, error } = await db.from("stores").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  const [{ data: member }, { data: isAdmin }] = await Promise.all([
    store ? db.from("store_members").select("role").eq("store_id", store.id).eq("user_id", userId).maybeSingle() : { data: null },
    db.rpc("is_platform_admin"),
  ]);
  if (!store || (!member && !isAdmin)) throw data(null, { status: 404 });
  return { store, isMember: !!member, isAdmin: !!isAdmin };
}

type Result = { error: { code?: string; message: string } | null; data?: unknown };

/** Falha de banco ou escrita que a RLS ignorou (nenhuma linha) viram mensagem na tela. */
export function check({ error, data: rows }: Result) {
  if (error?.code === "23505") throw new FormError("Já existe um cadastro igual a esse.");
  if (error) {
    console.error("painel:", error.code, error.message);
    throw new FormError("Não foi possível salvar. Confira os campos e tente de novo.");
  }
  if (Array.isArray(rows) && rows.length === 0) throw new FormError("Nada foi alterado. Você tem acesso a esta loja?");
}

/** Executa a ação do formulário e devolve o erro de validação para a própria tela. */
export async function formAction(run: () => Promise<unknown>) {
  try {
    const result = await run();
    return result instanceof Response ? result : { error: null };
  } catch (error) {
    if (error instanceof FormError) return data({ error: error.message }, { status: 400 });
    throw error;
  }
}
