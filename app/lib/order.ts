import type { CartLine } from "./cart";
import { formatBRL } from "./demo-stores";

export const PAYMENTS = { cash: "Dinheiro na entrega", card: "Cartão na entrega", pix: "Pix para a loja" } as const;
export type Payment = keyof typeof PAYMENTS;
export const isPayment = (value: string): value is Payment => Object.hasOwn(PAYMENTS, value);

export const digits = (value: string) => value.replace(/\D/g, "");

type Summary = {
  number: number; lines: CartLine[]; totalCents: number; payment: Payment;
  name: string; address: string | null; notes: string;
};

/** Link que abre o WhatsApp da loja com o resumo pronto. null se a loja não cadastrou número válido. */
export function whatsappLink(phone: string | null, order: Summary): string | null {
  let number = digits(phone ?? "");
  if (number.length === 10 || number.length === 11) number = `55${number}`;
  if (number.length < 12 || number.length > 13) return null;
  const message = [
    `Pedido nº ${order.number}`,
    ...order.lines.map((l) => `${l.quantity}x ${l.name}${l.extras.length ? ` (${l.extras.join(", ")})` : ""}${l.changes ? ` - ${l.changes}` : ""}`),
    `Total: ${formatBRL(order.totalCents)}`,
    `Pagamento: ${PAYMENTS[order.payment]}`,
    `Nome: ${order.name}`,
    order.address ? `Entrega: ${order.address}` : "Vou retirar na loja",
    order.notes && `Obs.: ${order.notes}`,
  ].filter(Boolean).join("\n");
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
