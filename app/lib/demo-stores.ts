/** Tipos e formatação compartilhados. */
export type Dish = "pizza" | "burger" | "salada" | "acai" | "bebida" | "doce" | "marmita";

export const formatBRL = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
