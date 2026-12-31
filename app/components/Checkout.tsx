import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import type { CartLine } from "../lib/cart";
import { formatBRL } from "../lib/demo-stores";
import { isPayment, PAYMENTS, whatsappLink, type Payment } from "../lib/order";
import type { OrderResult } from "../lib/place-order.server";
import type { StoreView } from "../lib/store";

type Sent = { number: number; totalCents: number; whatsapp: string | null; pix: boolean };
type Props = { store: StoreView; lines: CartLine[]; subtotal: number; onSent: () => void };

export function Checkout({ store, lines, subtotal, onSent }: Props) {
  const fetcher = useFetcher<OrderResult>();
  const areas = store.neighborhoods ?? [];
  const delivers = areas.length > 0 || store.fees.length > 0;
  const [delivery, setDelivery] = useState(delivers);
  const [area, setArea] = useState("");
  const [distance, setDistance] = useState(store.fees[0]?.maxMeters ?? 0);
  // Mesma chave em reenvios do mesmo carrinho: não cria pedido repetido.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState<FormData | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const fee = !delivery ? 0 : areas.length
    ? (areas.find((n) => n.name === area)?.cents ?? 0)
    : (store.fees.find((f) => f.maxMeters === distance)?.cents ?? 0);
  const total = subtotal + fee;
  const busy = fetcher.state !== "idle";

  useEffect(() => {
    const result = fetcher.data;
    if (!result?.ok || !draft) return;
    const field = (n: string) => String(draft.get(n) ?? "").trim();
    const payment = field("pagamento");
    const method: Payment = isPayment(payment) ? payment : "cash";
    setSent({
      number: result.number, totalCents: result.totalCents, pix: method === "pix",
      whatsapp: whatsappLink(store.phone, {
        number: result.number, lines, totalCents: result.totalCents, payment: method,
        name: field("nome"),
        address: field("recebimento") === "entrega" ? [field("endereco"), field("bairro")].filter(Boolean).join(", ") : null, notes: field("observacao"),
      }),
    });
    setDraft(null);
    setKey(crypto.randomUUID());
    onSent();
  }, [fetcher.data, draft, lines, onSent, store.phone]);

  if (sent) {
    return (
      <div className="card" role="status">
        <h3>Pedido nº {sent.number} enviado</h3>
        <p>Total de {formatBRL(sent.totalCents)}.</p>
        {sent.pix && store.pixKey && <p>Faça o Pix para a chave <strong>{store.pixKey}</strong> e mande o comprovante à loja.</p>}
        {sent.whatsapp && <a className="solid link" href={sent.whatsapp} target="_blank" rel="noreferrer">Avisar a loja pelo WhatsApp</a>}
      </div>
    );
  }
  if (lines.length === 0) return null;

  return (
    <fetcher.Form method="post" className="form card" onSubmit={(e) => setDraft(new FormData(e.currentTarget))}>
      <h3>Finalizar pedido</h3>
      <input type="hidden" name="itens" value={JSON.stringify(lines.map((l) => ({ productId: l.productId, optionIds: l.optionIds, quantity: l.quantity, removed: l.removed, note: l.note })))} />
      <input type="hidden" name="chave" value={key} />
      <input type="hidden" name="total" value={total} />
      <label>Como receber
        <select name="recebimento" value={delivery ? "entrega" : "retirada"} onChange={(e) => setDelivery(e.target.value === "entrega")}>
          {delivers && <option value="entrega">Entrega</option>}
          <option value="retirada">Retirar na loja</option>
        </select>
      </label>
      {delivery && (
        <>
          {areas.length > 0 ? (
            <label>Bairro
              <select name="bairro" required value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">Escolha o bairro</option>
                {areas.map((n) => <option key={n.name} value={n.name}>{n.name}, {formatBRL(n.cents)}</option>)}
              </select>
            </label>
          ) : (
            <label>Distância até a loja
              <select name="distancia" value={distance} onChange={(e) => setDistance(Number(e.target.value))}>
                {store.fees.map((f) => <option key={f.maxMeters} value={f.maxMeters}>Até {f.maxMeters / 1000} km, {formatBRL(f.cents)}</option>)}
              </select>
            </label>
          )}
          <label>Endereço<input name="endereco" required minLength={8} maxLength={300} autoComplete="street-address" placeholder={areas.length ? "Rua, número, complemento" : "Rua, número, bairro"} /></label>
        </>
      )}
      <label>Seu nome<input name="nome" required minLength={2} maxLength={80} autoComplete="name" /></label>
      <label>Telefone com DDD<input name="telefone" type="tel" required autoComplete="tel" inputMode="tel" /></label>
      <label>Pagamento
        <select name="pagamento" defaultValue="cash">
          {Object.entries(PAYMENTS).filter(([id]) => id !== "pix" || store.pixKey).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>Observação (troco, sem cebola)<input name="observacao" maxLength={300} /></label>
      <p className="total">Total <strong>{formatBRL(total)}</strong></p>
      <p className="note">Nome, telefone e endereço ficam no cadastro de clientes desta loja, para atender seus pedidos.</p>
      {fetcher.data && !fetcher.data.ok && <p className="error" role="alert">{fetcher.data.error}</p>}
      <button className="solid" disabled={busy || subtotal < store.minOrderCents}>{busy ? "Enviando" : "Enviar pedido"}</button>
    </fetcher.Form>
  );
}
