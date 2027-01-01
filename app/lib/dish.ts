import type { Dish } from "./demo-stores";

// Ordem importa: "pizza de chocolate" é pizza; "milk shake de açaí" é bebida.
const RULES: [Dish, RegExp][] = [
  ["pizza", /pizza|margherita|calabresa|mussarela|portuguesa|esfiha/],
  ["bebida", /suco|agua|refri|coca|cerveja|shake|vitamina|cafe|cha gelado|bebida|drink/],
  ["burger", /burger|burguer|x-|lanche|sanduiche|hot ?dog|pastel/],
  ["acai", /acai|sorvete|gelato|cupuacu/],
  ["salada", /salada|bowl|veg|poke|natural/],
  ["doce", /doce|bolo|pudim|brigadeiro|torta|brownie|sobremesa|chocolate|cookie/],
  ["marmita", /marmita|prato|refeicao|feijoada|almoco|jantar|executivo|porcao/],
];

/** Escolhe a ilustração de um produto sem foto pelo nome e, se preciso, pela categoria. */
export function dishFor(name: string, category: string): Dish | null {
  for (const text of [name, category]) {
    const plain = text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const match = RULES.find(([, rule]) => rule.test(plain));
    if (match) return match[0];
  }
  return null;
}
