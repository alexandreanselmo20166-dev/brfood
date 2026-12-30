import type { OptionGroup, Product, StoreView } from "./store";

/** O carrinho guarda só ids e quantidade; nomes e preços vêm sempre do cardápio atual. */
export type CartItem = { productId: string; optionIds: string[]; quantity: number };
export type CartLine = CartItem & { name: string; extras: string[]; totalCents: number };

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

export function addItem(items: CartItem[], productId: string, optionIds: string[]): CartItem[] {
  const ids = [...optionIds].sort();
  const same = (i: CartItem) => i.productId === productId && i.optionIds.join() === ids.join();
  return items.some(same)
    ? items.map((i) => (same(i) ? { ...i, quantity: Math.min(i.quantity + 1, 99) } : i))
    : [...items, { productId, optionIds: ids, quantity: 1 }];
}

/** Itens que sumiram do cardápio, ou cujas opções mudaram, ficam de fora. */
export function cartLines(store: StoreView, items: CartItem[]): CartLine[] {
  return items.flatMap((item) => {
    const product = findProduct(store, item.productId);
    if (!product?.available || selectionError(product, item.optionIds)) return [];
    const options = product.groups.flatMap((g) => g.options).filter((o) => item.optionIds.includes(o.id));
    if (options.length !== item.optionIds.length) return [];
    const unit = unitPrice(product, item.optionIds);
    return [{ ...item, name: product.name, extras: options.map((o) => o.name), totalCents: unit * item.quantity }];
  });
}

/** Lê o que foi salvo no aparelho sem confiar no formato. */
export function parseCart(raw: string | null): CartItem[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return [];
    return (data as CartItem[]).filter(
      (i) => typeof i?.productId === "string" && Array.isArray(i.optionIds) && Number.isInteger(i.quantity) && i.quantity > 0 && i.quantity <= 99,
    );
  } catch {
    return [];
  }
}
