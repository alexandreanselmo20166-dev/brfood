/** Lojas fictícias do protótipo. Saem na Fase 4, quando a página ler o banco. */
export type Dish = "pizza" | "burger" | "salada" | "acai" | "bebida" | "doce" | "marmita";

export type DemoStore = { name: string; category: string; dish: Dish; minutes: string; feeCents: number };

export const CATEGORIES = ["Pizza", "Lanches", "Saudável", "Açaí"] as const;

export const STORES: readonly DemoStore[] = [
  { name: "Forno Exemplo", category: "Pizza", dish: "pizza", minutes: "35 a 45 min", feeCents: 500 },
  { name: "Chapa Modelo", category: "Lanches", dish: "burger", minutes: "25 a 35 min", feeCents: 500 },
  { name: "Horta Fictícia", category: "Saudável", dish: "salada", minutes: "30 a 40 min", feeCents: 700 },
  { name: "Açaí Amostra", category: "Açaí", dish: "acai", minutes: "20 a 30 min", feeCents: 400 },
];

const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/** Busca sem diferenciar acento nem maiúscula, combinada com a categoria. */
export function filterStores(stores: readonly DemoStore[], query: string, category: string): DemoStore[] {
  const q = normalize(query);
  return stores.filter(
    (s) => (!category || s.category === category) && (!q || normalize(`${s.name} ${s.category}`).includes(q)),
  );
}

export const formatBRL = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
