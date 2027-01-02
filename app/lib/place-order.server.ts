import { readAddress } from "./address";
import { digits, isPayment } from "./order";
import type { CartItem } from "./cart";

export type Pix = { code: string; qr: string | null; chave: string };
export type OrderResult = { ok: true; number: number; totalCents: number; pix?: Pix } | { ok: false; error: string };

/** Repassa o formulário à função do banco, que valida e recalcula tudo. */
export async function placeOrder(url: string, key: string, slug: string, form: FormData, fetcher: typeof fetch = fetch): Promise<OrderResult> {
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const fail = (error: string): OrderResult => ({ ok: false, error });
  const payment = field("pagamento");
  if (!isPayment(payment)) return fail("Escolha como pagar.");
  let items: CartItem[];
  try {
    items = JSON.parse(field("itens")) as CartItem[];
  } catch {
    return fail("Não deu para ler o carrinho. Atualize a página.");
  }
  const delivery = field("recebimento") === "entrega";
  if (delivery && !readAddress(form)) return fail("Informe a rua, o número e um ponto de referência.");
  const response = await fetcher(`${url}/rest/v1/rpc/place_order`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      p_slug: slug, p_items: items, p_delivery: delivery, p_distance_m: 0,
      p_payment: payment, p_name: field("nome"), p_phone: digits(field("telefone")), p_address: delivery ? (readAddress(form) ?? "") : "",
      p_notes: field("observacao"), p_neighborhood: delivery ? field("bairro") || undefined : undefined, p_key: field("chave"), p_expected_total: Number(field("total")) || 0,
    }),
  });
  const body = (await response.json()) as { number?: number; total_cents?: number; code?: string; message?: string };
  if (response.ok && body.number !== undefined && body.total_cents !== undefined) {
    return { ok: true, number: body.number, totalCents: body.total_cents };
  }
  // P0001 são as mensagens escritas por nós na função; o resto não vai para a tela.
  if (body.code === "P0001" && body.message) return fail(body.message);
  console.error("pedido:", response.status, body.code);
  return fail("Não foi possível enviar o pedido. Tente de novo.");
}
