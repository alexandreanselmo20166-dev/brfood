/** Tipos e regras de exibição da Central do administrador. */
export type Overview = { orders_today: number; sales_today: number; stores_active: number; customers: number; days: { day: string; orders: number }[] };
export type AdminStore = {
  id: string; slug: string; name: string; status: "draft" | "pending" | "approved" | "rejected" | "suspended";
  paid_until: string | null; orders_30d: number; sales_30d: number; customers: number; owners: string[];
};
export type Person = {
  email: string; has_account: boolean; last_sign_in: string | null; admin: boolean; authorized: boolean;
  stores: { id: string; name: string; role: "owner" | "staff" }[];
};
export type Chip = { label: string; tone: "good" | "warn" | "bad" | "info" | "off" };

/** "Hoje" no Brasil, como AAAA-MM-DD. */
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);

export function storeChip(store: Pick<AdminStore, "status" | "paid_until">, day = today()): Chip {
  if (store.status === "suspended") return { label: "Suspensa", tone: "bad" };
  if (store.status !== "approved") return { label: "Não publicada", tone: "warn" };
  if (store.paid_until && store.paid_until < day) return { label: "Atrasada", tone: "bad" };
  return { label: "No ar", tone: "good" };
}

export function personChip(person: Person): Chip {
  if (person.admin) return { label: "Admin", tone: "info" };
  if (!person.has_account) return { label: "Sem conta", tone: "warn" };
  if (person.stores.length) return { label: "Lojista", tone: "good" };
  return person.authorized ? { label: "Autorizado", tone: "off" } : { label: "Sem acesso", tone: "bad" };
}

export const brDate = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

export type StoreRequest = {
  id: string; store_name: string; contact_name: string; email: string; whatsapp: string; city: string;
  status: "pendente" | "aprovado" | "recusado"; created_at: string; user_id: string | null;
};
