import { data, redirect, type MiddlewareFunction } from "react-router";
import { FormError } from "./forms";
import { dbContext, type Db } from "./panel.server";

/** Só administrador. Para os demais a Central responde como página inexistente. */
export const requireAdminMiddleware: MiddlewareFunction<Response> = async ({ context }, next) => {
  const db = context.get(dbContext);
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) throw redirect("/entrar");
  const { data: isAdmin } = await db.rpc("is_platform_admin");
  if (!isAdmin) throw data(null, { status: 404 });
  return next();
};

export async function read<T>(db: Db, name: "admin_overview" | "admin_stores" | "admin_people" | "admin_requests"): Promise<T> {
  const { data: result, error } = await db.rpc(name);
  if (error) throw error;
  return result as T;
}

/** As funções do banco devolvem P0001 com uma frase pronta para a tela. */
export function ok({ error }: { error: { code?: string; message: string } | null }) {
  if (!error) return;
  if (error.code === "P0001") throw new FormError(error.message);
  console.error("central:", error.code, error.message);
  throw new FormError("Não foi possível salvar. Tente de novo.");
}
