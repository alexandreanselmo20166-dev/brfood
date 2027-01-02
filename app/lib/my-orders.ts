// Pedidos feitos neste aparelho, guardados para o cliente voltar a eles.
export type MyOrder = { chave: string; number: number; at: number };
const key = (slug: string) => `pedidos:${slug}`;

export function myOrders(slug: string): MyOrder[] {
  try {
    const list = JSON.parse(localStorage.getItem(key(slug)) ?? "[]") as MyOrder[];
    return Array.isArray(list) ? list.filter((o) => typeof o?.chave === "string" && Number.isFinite(o.number)) : [];
  } catch {
    return [];
  }
}

export function rememberOrder(slug: string, order: MyOrder) {
  localStorage.setItem(key(slug), JSON.stringify([order, ...myOrders(slug).filter((o) => o.chave !== order.chave)].slice(0, 5)));
}
