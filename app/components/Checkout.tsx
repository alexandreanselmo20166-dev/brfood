import { useEffect, useState } from "react";
import { useFetcher, useNavigate } from "react-router";
import type { Account } from "../lib/account.server";
import { readAddress } from "../lib/address";
import { AddressFields } from "./AddressFields";
import type { CartLine } from "../lib/cart";
import { formatBRL } from "../lib/demo-stores";
import { isPayment, PAYMENTS, whatsappLink, type Payment } from "../lib/order";
import type { OrderResult } from "../lib/place-order.server";
import type { StoreView } from "../lib/store";

type Props = { onAccount?: () => void; account?: Account | null; store: StoreView; lines: CartLine[]; subtotal: number; onSent: () => void };

export function Checkout({ onAccount, account, store, lines, subtotal, onSent }: Props) {
  const fetcher = useFetcher<OrderResult>();
  const areas = store.neighborhoods;
  const delivers = areas.length > 0;
  const [delivery, setDelivery] = useState(delivers);
  const [area, setArea] = useState(areas.some((n) => n.name === account?.neighborhood) ? (account?.neighborhood ?? "") : "");
  // Mesma chave em reenvios do mesmo carrinho: não cria pedido repetido.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState<FormData | null>(null);
  const [payment, setPayment] = useState<Payment>("cash");
  const navigate = useNavigate();
  const fee = delivery ? (areas.find((n) => n.name === area)?.cents ?? 0) : 0;
  // Endereço salvo na conta com a página aberta: preenche sem reiniciar o formulário.
  useEffect(() => {
    const saved = account?.neighborhood;
    if (saved && areas.some((n) => n.name === saved)) setArea(saved);
  }, [account?.neighborhood]);
  const total = subtotal + fee;
  const busy = fetcher.state !== "idle";

  useEffect(() => {
    const result = fetcher.data;
    if (!result?.ok || !draft) return;
    const field = (n: string) => String(draft.get(n) ?? "").trim();
    const chosen = field("pagamento");
    const chave = field("chave");
    const whatsapp = whatsappLink(store.phone, {
      number: result.number, lines, totalCents: result.totalCents, payment: isPayment(chosen) ? chosen : "cash",
      name: field("nome"),
      address: field("recebimento") === "entrega" ? [readAddress(draft), field("bairro")].filter(Boolean).join(", ") : null, notes: field("observacao"),
    });
    setDraft(null);
    onSent();
    void navigate(`/loja/${store.slug}/pedido/${chave}`, { state: { whatsapp, qr: result.pix?.qr ?? null } });
  }, [fetcher.data, draft, lines, onSent, store.phone]);

  if (lines.length === 0) return null;
  // Sem conta não há pedido: o carrinho fica guardado enquanto o cliente entra.
  if (!account && onAccount) {
    return (
      <div className="form card">
        <h3>Entre para finalizar</h3>
        <p>É rápido: com a sua conta você acompanha o pedido e não preenche tudo de novo.</p>
        <a className="google" href={`/loja/${store.slug}/google`}>Continuar com Google</a>
        <button type="button" className="solid" onClick={onAccount}>Cadastrar ou entrar com telefone</button>
      </div>
    );
  }

  return (
    <fetcher.Form method="post" className="form card" onSubmit={(e) => setDraft(new FormData(e.currentTarget))}>
      <h3>Finalizar pedido</h3>
      <input type="hidden" name="itens" value={JSON.stringify(lines.map((l) => ({ productId: l.productId, optionIds: l.optionIds, quantity: l.quantity, removed: l.removed, note: l.note })))} />
      <input type="hidden" name="chave" value={key} />
      <input type="hidden" name="total" value={total} />
      <h4>Entrega</h4>
      <label>Como receber
        <select name="recebimento" value={delivery ? "entrega" : "retirada"} onChange={(e) => setDelivery(e.target.value === "entrega")}>
          {delivers && <option value="entrega">Entrega</option>}
          <option value="retirada">Retirar na loja</option>
        </select>
      </label>
      {delivery && (
        <>
          <label>Bairro
            <select name="bairro" required value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Escolha o bairro</option>
              {areas.map((n) => <option key={n.name} value={n.name}>{n.name}, {formatBRL(n.cents)}</option>)}
            </select>
          </label>
          <AddressFields key={account?.address ?? ""} value={account?.address} />
        </>
      )}
      <h4>Seus dados</h4>
      <label>Seu nome<input name="nome" defaultValue={account?.name} required minLength={2} maxLength={80} autoComplete="name" /></label>
      <label>Telefone com DDD<input name="telefone" defaultValue={account?.phone} type="tel" required autoComplete="tel" inputMode="tel" /></label>
      <h4>Pagamento</h4>
      <label>Forma de pagamento
        {/* Trocar a forma de pagamento vale um pedido novo: a chave muda junto. */}
        <select name="pagamento" value={payment} onChange={(e) => { if (isPayment(e.target.value)) setPayment(e.target.value); setKey(crypto.randomUUID()); }}>
          {Object.entries(PAYMENTS).filter(([id]) => id !== "pix" || store.pixKey || store.pixAuto).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      {payment === "pix" && store.pixAuto && !account?.email && (
        <label>E-mail (o Mercado Pago pede para gerar o Pix)<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      )}
      <label>Observação (troco, recado para a loja)<input name="observacao" maxLength={300} /></label>
      <p className="total">Total <strong>{formatBRL(total)}</strong></p>
      <p className="note">Nome, telefone e endereço ficam no cadastro de clientes desta loja, para atender seus pedidos.</p>
      {fetcher.data && !fetcher.data.ok && <p className="error" role="alert">{fetcher.data.error}</p>}
      <button className="solid" disabled={busy || subtotal < store.minOrderCents}>{busy ? "Enviando" : "Enviar pedido"}</button>
    </fetcher.Form>
  );
}
