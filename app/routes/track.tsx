import { useCallback, useEffect, useRef } from "react";
import { Link, useLocation, useRevalidator, type LinksFunction } from "react-router";
import { OrderNotify } from "../components/OrderNotify";
import { PixPayment } from "../components/PixPayment";
import { cloudflareContext } from "../lib/context";
import { formatBRL } from "../lib/demo-stores";
import { isFinal, isStopped, stepsFor } from "../lib/order-status";
import { isPayment, PAYMENTS } from "../lib/order";
import { textOn } from "../lib/theme";
import { payments } from "../lib/pix.server";
import storeStyles from "../styles/store.css?url";
import trackStyles from "../styles/track.css?url";
import type { Route } from "./+types/track";

export const links: LinksFunction = () => [{ rel: "stylesheet", href: storeStyles }, { rel: "stylesheet", href: trackStyles }];
export const meta: Route.MetaFunction = () => [{ title: "Acompanhar pedido" }, { name: "robots", content: "noindex" }];

type Tracked = {
  number: number; status: string; delivery: boolean; total_cents: number; payment_method: string; created_at: string;
  paid: boolean; refunded: boolean; pix_code: string | null; pix_key: string | null; reason: string | null;
  store: { name: string; color: string | null; font: string | null; phone: string | null };
  events: { status: string; at: string }[];
  items: { quantity: number; name: string; notes: string | null; options: string[] }[];
};

export async function loader({ params, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  if (!/^[0-9a-f-]{36}$/i.test(params.chave)) throw new Response("Pedido não encontrado.", { status: 404 });
  const read = async () => {
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/track_order`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_slug: params.slug, p_key: params.chave }),
    });
    if (!response.ok) throw new Response("Não foi possível consultar o pedido agora.", { status: 502 });
    return (await response.json()) as Tracked | null;
  };
  let order = await read();
  if (!order) throw new Response("Pedido não encontrado.", { status: 404 });
  // Esperando o Pix: confere no Mercado Pago, caso o aviso dele não tenha chegado.
  if (order.status === "aguardando_pagamento" && order.pix_code) {
    const { paid } = await payments<{ paid?: boolean }>(env.SUPABASE_URL, { acao: "situacao", numero: order.number, chave: params.chave });
    if (paid) order = (await read()) ?? order;
  }
  return { slug: params.slug, chave: params.chave, order, now: Date.now() };
}

export default function Track({ loaderData }: Route.ComponentProps) {
  const { slug, chave, order, now } = loaderData;
  // Vindos da tela de pedido: QR Code e a mensagem pronta do WhatsApp.
  const state = useLocation().state as { qr?: string | null; whatsapp?: string | null } | null;
  const { revalidate } = useRevalidator();
  const refresh = useCallback(() => void revalidate(), [revalidate]);
  const final = isFinal(order.status);
  useEffect(() => {
    if (final) return;
    const timer = setInterval(refresh, 8000);
    // Voltou para a aba: atualiza na hora.
    document.addEventListener("visibilitychange", refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [final, refresh]);
  // Vibra quando a etapa muda (celulares que permitem).
  const previous = useRef(order.status);
  useEffect(() => {
    if (previous.current !== order.status) navigator.vibrate?.([150, 80, 150]);
    previous.current = order.status;
  }, [order.status]);

  const waiting = order.status === "aguardando_pagamento";
  const expired = waiting && now - Date.parse(order.created_at) > 30 * 60_000;
  const stopped = isStopped(order.status) || expired;
  const steps = stepsFor(order.delivery);
  const at = steps.findIndex((s) => s.status === order.status);
  const current = steps[at];
  const clock = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  const color = order.store.color && /^#[0-9a-f]{6}$/i.test(order.store.color) ? order.store.color : "#d32a1e";
  const headline = expired ? "O Pix venceu" : waiting ? "Falta pagar o Pix" : order.status === "recusado" ? "A loja não pôde aceitar"
    : order.status === "cancelado" || order.status === "expirado" ? "Pedido cancelado" : (current?.doing ?? "Pedido em andamento");

  return (
    <main className="store-page track" data-font={order.store.font ?? "cartaz"} style={{ "--store": color, "--on-store": textOn(color) } as React.CSSProperties}>
      <header className="track-top" data-stopped={stopped || undefined}>
        <Link to={`/loja/${slug}`}>← {order.store.name}</Link>
        <p className="senha"><span>Pedido</span> <strong>{order.number}</strong></p>
        <div aria-live="polite">
          <p className="track-icon" aria-hidden="true">{stopped ? "✖️" : waiting ? "💸" : current?.icon}</p>
          <h1>{headline}</h1>
        </div>
        {!stopped && !waiting && !final && <p className="live">Esta tela se atualiza sozinha</p>}
      </header>

      <div className="track-body">
        {stopped && order.reason && <p className="reason"><span>Motivo</span> <strong>{order.reason}</strong></p>}
        {!final && !expired && <OrderNotify slug={slug} chave={chave} />}
        {stopped && (
          <p className="track-note">
            {expired ? "Faça o pedido de novo para gerar outro código." : order.refunded ? "O valor pago foi devolvido pelo Mercado Pago." : "Fale com a loja se tiver alguma dúvida."}
          </p>
        )}
        {waiting && !expired && order.pix_code && (
          <PixPayment slug={slug} number={order.number} chave={chave} code={order.pix_code} qr={state?.qr ?? null} onPaid={refresh} />
        )}
        {order.pix_key && <p className="track-note">Faça o Pix para a chave <strong>{order.pix_key}</strong> e mande o comprovante à loja.</p>}
        {!stopped && (
          <ol className="steps" aria-label="Etapas do pedido">
            {steps.map((step, i) => {
              const done = at >= 0 && (i < at || order.status === "entregue");
              const time = order.events.find((e) => e.status === step.status)?.at;
              return (
                <li key={step.status} data-state={done ? "done" : i === at ? "now" : "next"} aria-current={i === at ? "step" : undefined}>
                  <span className="dot" aria-hidden="true">{done ? "✓" : step.icon}</span>
                  <strong>{step.label}</strong>
                  {time && (done || i === at) && <time dateTime={time}>{clock.format(new Date(time))}</time>}
                </li>
              );
            })}
          </ol>
        )}
        <section className="stub" aria-label="Resumo do pedido">
          <h2>O que você pediu</h2>
          <ul>
            {order.items.map((item, i) => (
              <li key={i}><b>{item.quantity}x</b> <span>{item.name}{item.options.length > 0 && ` (${item.options.join(", ")})`}{item.notes && <em>{item.notes}</em>}</span></li>
            ))}
          </ul>
          <p className="total"><span>{order.paid ? "Pago pelo Pix" : isPayment(order.payment_method) ? PAYMENTS[order.payment_method] : order.payment_method}</span> <strong>{formatBRL(order.total_cents)}</strong></p>
        </section>
        {state?.whatsapp && !waiting && <a className="solid link" href={state.whatsapp} target="_blank" rel="noreferrer">Avisar a loja pelo WhatsApp</a>}
        <Link className="solid link" to={`/loja/${slug}`}>Voltar ao cardápio</Link>
      </div>
    </main>
  );
}
