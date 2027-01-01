import type { OptionGroup, Product, StoreView } from "./store";

/** O carrinho guarda só ids e quantidade; nomes e preços vêm sempre do cardápio atual. */
export type CartItem = { productId: string; optionIds: string[]; quantity: number; removed?: string[]; note?: string };
export type CartLine = CartItem & { name: string; extras: string[]; totalCents: number; changes?: string };

export const findProduct = (store: StoreView, id: string): Product | undefined =>
  store.categories.flatMap((c) => c.products).find((p) => p.id === id);

/** Quanto um grupo soma: tudo, só o mais caro ou a média das escolhas (meio a meio). */
export function groupPrice(group: OptionGroup, optionIds: string[]): number {
  const prices = group.options.filter((o) => optionIds.includes(o.id)).map((o) => o.priceCents);
  if (prices.length === 0) return 0;
  if (group.rule === "max") return Math.max(...prices);
  const sum = prices.reduce((a, b) => a + b, 0);
  return group.rule === "avg" ? Math.round(sum / prices.length) : sum;
}

export const unitPrice = (product: Product, optionIds: string[]) =>
  product.priceCents + product.groups.reduce((total, g) => total + groupPrice(g, optionIds), 0);

/** Menor preço possível, para mostrar "a partir de" quando há escolha obrigatória paga. */
export function startingPrice(product: Product): number {
  const required = product.groups.flatMap((g) =>
    [...g.options].sort((a, b) => a.priceCents - b.priceCents).slice(0, g.min).map((o) => o.id),
  );
  return unitPrice(product, required);
}

/** Mensagem do primeiro grupo com escolha fora dos limites, ou null se estiver tudo certo. */
export function selectionError(product: Product, optionIds: string[]): string | null {
  for (const group of product.groups) {
    const count = group.options.filter((o) => optionIds.includes(o.id)).length;
    if (count < group.min) return `Escolha pelo menos ${group.min} em “${group.name}”.`;
    if (count > group.max) return `Escolha no máximo ${group.max} em “${group.name}”.`;
  }
  return null;
}

/** Identifica itens iguais: mesmo produto, escolhas, retiradas e observação. */
export const itemKey = (i: CartItem) => JSON.stringify([i.productId, i.optionIds, i.removed ?? [], i.note ?? ""]);

export function addItem(items: CartItem[], productId: string, optionIds: string[], removed: string[] = [], note = ""): CartItem[] {
  const item: CartItem = {
    productId, optionIds: [...optionIds].sort(), quantity: 1,
    ...(removed.length && { removed: [...removed].sort() }), ...(note.trim() && { note: note.trim() }),
  };
  const key = itemKey(item);
  return items.some((i) => itemKey(i) === key)
    ? items.map((i) => (itemKey(i) === key ? { ...i, quantity: Math.min(i.quantity + 1, 99) } : i))
    : [...items, item];
}

/** "Sem cebola, tomate. Bem passado" — o mesmo texto que o banco grava no pedido. */
export function changesText(ingredients: string[], removed: string[] = [], note = ""): string {
  const without = ingredients.filter((i) => removed.includes(i));
  return [without.length ? `Sem ${without.join(", ")}` : "", note].filter(Boolean).join(". ");
}

/** Itens que sumiram do cardápio, ou cujas opções mudaram, ficam de fora. */
export function cartLines(store: StoreView, items: CartItem[]): CartLine[] {
  return items.flatMap((item) => {
    const product = findProduct(store, item.productId);
    if (!product?.available || selectionError(product, item.optionIds)) return [];
    const options = product.groups.flatMap((g) => g.options).filter((o) => item.optionIds.includes(o.id));
    if (options.length !== item.optionIds.length) return [];
    const unit = unitPrice(product, item.optionIds);
    const changes = changesText(product.ingredients ?? [], item.removed, item.note);
    // Ingrediente que saiu do cadastro não pode ir no pedido.
    const removed = item.removed?.filter((i) => product.ingredients?.includes(i));
    return [{ ...item, ...(removed && { removed }), name: product.name, extras: options.map((o) => o.name), ...(changes && { changes }), totalCents: unit * item.quantity }];
  });
}

/** Lê o que foi salvo no aparelho sem confiar no formato. */
export function parseCart(raw: string | null): CartItem[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return [];
    return (data as CartItem[]).filter(
      (i) => typeof i?.productId === "string" && Array.isArray(i.optionIds) && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= 99 &&
        (i.removed === undefined || (Array.isArray(i.removed) && i.removed.every((x) => typeof x === "string"))) &&
        (i.note === undefined || (typeof i.note === "string" && i.note.length <= 140)),
    );
  } catch {
    return [];
  }
}
