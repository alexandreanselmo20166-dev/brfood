import { describe, expect, it } from "vitest";
import { cartLines, findProduct, startingPrice } from "../../app/lib/cart";
import { DEMO_STORE } from "../../app/lib/demo-menu";
import { parseMoney, slugify } from "../../app/lib/forms";
import type { Product } from "../../app/lib/store";

describe("meio a meio", () => {
  const pizza = findProduct(DEMO_STORE, "meio-a-meio") as Product;
  const total = (optionIds: string[]) => cartLines(DEMO_STORE, [{ productId: pizza.id, optionIds, quantity: 1 }])[0]?.totalCents;
  it("cobra o sabor mais caro", () => {
    expect(total(["s-mussarela", "s-frango"])).toBe(5400);
    expect(startingPrice(pizza)).toBe(4500);
  });
});

describe("campos do painel", () => {
  it("lê dinheiro em formato brasileiro", () => {
    expect(["49,90", "1.200,00", "5", "R$ 3,5"].map(parseMoney)).toEqual([4990, 120000, 500, 350]);
    expect(["", "-1", "1,234", "abc"].map(parseMoney)).toEqual([null, null, null, null]);
  });
  it("cria o endereço do link a partir do nome", () => {
    expect(slugify("  Açaí & Cia. do Zé! ")).toBe("acai-cia-do-ze");
  });
});
