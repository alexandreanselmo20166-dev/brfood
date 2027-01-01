import { createPortal } from "react-dom";
import { formatBRL } from "../lib/demo-stores";

export type ReceiptOrder = {
  number: number; date: string; payment: string; subtotalCents: number; feeCents: number; totalCents: number;
  name: string; phone: string; address: string | null; notes: string | null;
  items: { id: string; quantity: number; name: string; options: string[]; notes: string | null }[];
};

/** Cupom para bobina térmica. Fica invisível na tela: só aparece na impressão. */
export function Receipt({ store, order, paper }: { store: string; order: ReceiptOrder; paper: "58" | "80" }) {
  return createPortal(
    <div className="receipt" data-paper={paper}>
      <p className="receipt-title">{store}</p>
      <p className="receipt-title">Pedido nº {order.number}</p>
      <p>{order.date}</p>
      <hr />
      {order.items.map((item) => (
        <div key={item.id}>
          <p><b>{item.quantity}x {item.name}</b></p>
          {item.options.map((option, i) => <p key={i} className="receipt-option">{option}</p>)}
          {item.notes && <p><b>* {item.notes}</b></p>}
        </div>
      ))}
      <hr />
      <p className="receipt-line"><span>Produtos</span><span>{formatBRL(order.subtotalCents)}</span></p>
      <p className="receipt-line"><span>Entrega</span><span>{formatBRL(order.feeCents)}</span></p>
      <p className="receipt-line receipt-total"><span>Total</span><span>{formatBRL(order.totalCents)}</span></p>
      <p>{order.payment}</p>
      <hr />
      <p><b>{order.name}</b></p>
      <p>{order.phone}</p>
      <p>{order.address ?? "Vai retirar na loja"}</p>
      {order.notes && <p><b>Obs.: {order.notes}</b></p>}
      <hr />
      <p className="receipt-title">Não é documento fiscal</p>
    </div>,
    document.body,
  );
}
