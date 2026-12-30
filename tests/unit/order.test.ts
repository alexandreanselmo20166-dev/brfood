import { describe, expect, it } from "vitest";
import { whatsappLink } from "../../app/lib/order";
import { placeOrder } from "../../app/lib/place-order.server";

const order = {
  number: 7, totalCents: 5400, payment: "cash" as const, name: "Ana", address: null, notes: "",
  lines: [{ productId: "p", optionIds: [], quantity: 2, name: "Pizza", extras: ["Queijo"], totalCents: 5400 }],
};

describe("pedido", () => {
  it("monta o link do WhatsApp com DDI e resumo", () => {
    const url = new URL(whatsappLink("(11) 99999-0000", order) as string);
    expect(url.pathname).toBe("/5511999990000");
    expect(url.searchParams.get("text")).toContain("2x Pizza (Queijo)");
    expect(whatsappLink("123", order)).toBeNull();
  });
  it("não mostra erro interno do banco ao cliente", async () => {
    const form = new FormData();
    form.set("pagamento", "cash");
    form.set("itens", "[]");
    const fetcher = (async () => Response.json({ code: "42P01", message: "tabela x" }, { status: 400 })) as typeof fetch;
    expect(await placeOrder("http://x", "k", "loja", form, fetcher)).toEqual({ ok: false, error: "Não foi possível enviar o pedido. Tente de novo." });
  });
});
