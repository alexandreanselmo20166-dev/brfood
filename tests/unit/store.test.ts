import { dishFor } from "../../app/lib/dish";
import { describe, expect, it } from "vitest";
import { addItem, cartLines, findProduct, parseCart, selectionError } from "../../app/lib/cart";
import { DEMO_STORE } from "../../app/lib/demo-menu";
import { fetchStore, type Product } from "../../app/lib/store";
import { textOn } from "../../app/lib/theme";

const pizza = findProduct(DEMO_STORE, "margherita") as Product;

describe("carrinho", () => {
  it("exige a escolha obrigatória", () => {
    expect(selectionError(pizza, [])).toContain("Tamanho");
    expect(selectionError(pizza, ["media"])).toBeNull();
  });
  it("junta itens iguais e soma os adicionais", () => {
    let items = addItem([], "margherita", ["queijo", "grande"]);
    items = addItem(items, "margherita", ["grande", "queijo"]);
    expect(cartLines(DEMO_STORE, items)).toMatchObject([{ quantity: 2, totalCents: 13200 }]);
  });
  it("descarta item esgotado, opção inexistente e dado corrompido", () => {
    expect(cartLines(DEMO_STORE, [{ productId: "portuguesa", optionIds: ["media"], quantity: 1 }])).toEqual([]);
    expect(cartLines(DEMO_STORE, [{ productId: "suco", optionIds: ["x"], quantity: 1 }])).toEqual([]);
    expect(parseCart("{oops")).toEqual([]);
    expect(parseCart('[{"productId":"suco","optionIds":[],"quantity":-1}]')).toEqual([]);
  });
});

describe("loja", () => {
  it("não consulta a API com endereço inválido", async () => {
    let calls = 0;
    const fetcher = (async () => { calls++; return Response.json([]); }) as typeof fetch;
    expect(await fetchStore("http://x", "k", "a&select=*", fetcher)).toBeNull();
    expect(calls).toBe(0);
  });
  it("escolhe texto legível sobre a cor da loja", () => {
    expect(textOn("#8a2b12")).toBe("#fbfcff");
    expect(textOn("#ffd21f")).toBe("#000000");
  });
});

describe("ilustração do produto", () => {
  it("usa o nome antes da categoria e aceita não saber", () => {
    expect(dishFor("Pizza de chocolate", "Sobremesas")).toBe("pizza");
    expect(dishFor("Do dia", "Marmitas")).toBe("marmita");
    expect(dishFor("Item 7", "Diversos")).toBeNull();
  });
});
