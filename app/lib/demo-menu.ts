import type { OptionGroup, StoreView } from "./store";

const extras: OptionGroup = {
  id: "extras", name: "Adicionais", min: 0, max: 2, rule: "sum",
  options: [{ id: "queijo", name: "Queijo extra", priceCents: 500 }, { id: "molho", name: "Molho da casa", priceCents: 200 }],
};
const size: OptionGroup = {
  id: "tamanho", name: "Tamanho", min: 1, max: 1, rule: "sum",
  options: [{ id: "media", name: "Média", priceCents: 0 }, { id: "grande", name: "Grande", priceCents: 1200 }],
};
const flavors: OptionGroup = {
  id: "sabores", name: "Sabores", min: 1, max: 2, rule: "max",
  options: [
    { id: "s-mussarela", name: "Mussarela", priceCents: 4500 },
    { id: "s-frango", name: "Frango com catupiry", priceCents: 5400 },
  ],
};
const item = (id: string, name: string, description: string, priceCents: number, groups: OptionGroup[] = [], available = true) =>
  ({ id, name, description, priceCents, groups, available });

/** Loja fictícia em /loja/demonstracao, para mostrar o produto a quem vai contratar. */
export const DEMO_STORE: StoreView = {
  slug: "demonstracao", name: "Forno Exemplo", description: "Pizzaria de demonstração", color: "#8a2b12",
  paused: false, phone: null, pixKey: null, minOrderCents: 3000, prepMinutes: 40,
  neighborhoods: [{ name: "Centro", cents: 500 }, { name: "Jardim das Flores", cents: 900 }],
  categories: [
    { id: "pizzas", name: "Pizzas", products: [
      item("meio-a-meio", "Pizza meio a meio", "Escolha até dois sabores", 0, [flavors]),
      item("margherita", "Margherita", "Molho, mozarela e manjericão", 4900, [size, extras]),
      item("calabresa", "Calabresa", "Calabresa e cebola", 5200, [size, extras]),
      item("portuguesa", "Portuguesa", "Presunto, ovo, ervilha e cebola", 5600, [size], false),
    ] },
    { id: "doces", name: "Sobremesas", products: [
      item("pudim", "Pudim da casa", "Calda de caramelo, fatia generosa", 1400),
      item("brigadeiro", "Torta de brigadeiro", "Chocolate meio amargo", 1600),
    ] },
    { id: "bebidas", name: "Bebidas", products: [
      item("suco", "Suco de laranja", "500 ml", 1200),
      item("agua", "Água sem gás", "500 ml", 500),
    ] },
  ],
};
