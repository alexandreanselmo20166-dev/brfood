import { describe, expect, it } from "vitest";
import { addItem, changesText, parseCart } from "../../app/lib/cart";

describe("retiradas e observação", () => {
  it("separa itens com pedidos diferentes e junta os iguais", () => {
    let items = addItem([], "p", [], ["Tomate", "Cebola"], " bem passado ");
    items = addItem(items, "p", [], ["Cebola", "Tomate"], "bem passado");
    items = addItem(items, "p", []);
    expect(items.map((i) => i.quantity)).toEqual([2, 1]);
  });
  it("escreve na ordem do cadastro", () => {
    expect(changesText(["Cebola", "Tomate"], ["Tomate", "Cebola"], "à parte")).toBe("Sem Cebola, Tomate. à parte");
    expect(changesText(["Cebola"])).toBe("");
  });
  it("descarta carrinho adulterado", () => {
    expect(parseCart('[{"productId":"p","optionIds":[],"quantity":1,"removed":"x"}]')).toEqual([]);
  });
});
