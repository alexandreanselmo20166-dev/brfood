import { readExtras, readSizes } from "../../app/lib/extras";
import { imageType } from "../../app/lib/images.server";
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

describe("adicionais e imagens", () => {
  const form = (rows: [string, string][]) => {
    const f = new FormData();
    for (const [n, p] of rows) { f.append("adicional_nome", n); f.append("adicional_preco", p); }
    return f;
  };
  it("ignora linhas em branco, trata valor vazio como grátis e recusa valor sem nome", () => {
    expect(readExtras(form([["Bacon", "4,50"], ["", ""], ["Sachê", ""]]))).toEqual([{ name: "Bacon", cents: 450 }, { name: "Sachê", cents: 0 }]);
    expect(() => readExtras(form([["", "2,00"]]))).toThrow("nome");
  });
  it("reconhece a imagem pelo conteúdo", () => {
    expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    expect(imageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("tamanhos", () => {
  const size = (name: string, price: string) => { const f = new FormData(); f.append("tamanho_nome", name); f.append("tamanho_preco", price); return f; };
  it("exige um valor para cada tamanho", () => {
    expect(readSizes(size("500 ml", "18,00"))).toEqual([{ name: "500 ml", cents: 1800 }]);
    expect(readSizes(size("", ""))).toEqual([]);
    expect(() => readSizes(size("300 ml", ""))).toThrow();
    expect(() => readSizes(size("300 ml", "0"))).toThrow("maior que zero");
  });
});
