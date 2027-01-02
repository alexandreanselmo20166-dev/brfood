import { Form } from "react-router";
import type { ReactNode } from "react";
import { CANCEL_REASONS, OTHER_REASON, stepsFor, isStopped } from "../lib/order-status";

type Props = {
  number: number; status: string; label: string; time: string; delivery: boolean; id: string;
  actions: [string, string][]; onPrint?: () => void; children: ReactNode;
};

/** Comanda da loja: a cor e a barra de etapas dizem a situação de longe. */
export function OrderCard({ number, status, label, time, delivery, id, actions, onPrint, children }: Props) {
  const steps = stepsFor(delivery);
  const at = steps.findIndex((s) => s.status === status);
  return (
    <section className="comanda" data-status={status} aria-label={`Pedido ${number}`}>
      <header>
        <h3><span className="visually-hidden">Pedido nº </span><span aria-hidden="true">#</span>{number}</h3>
        <p><strong><span aria-hidden="true">{steps[at]?.icon ?? (isStopped(status) ? "✖️" : "💸")} </span>{label}</strong><time>{time}</time></p>
      </header>
      {at >= 0 && (
        <div className="progress" aria-hidden="true">
          {steps.map((s, i) => <span key={s.status} data-on={i <= at ? "" : undefined} />)}
        </div>
      )}
      <div className="comanda-body">
        {children}
        {actions.filter(([to]) => !isStopped(to)).length > 0 && (
          <Form method="post" className="comanda-actions" preventScrollReset>
            <input type="hidden" name="id" value={id} />
            {actions.filter(([to]) => !isStopped(to)).map(([to, text]) => <button key={to} className="advance" name="para" value={to}>{text}</button>)}
          </Form>
        )}
        {actions.filter(([to]) => isStopped(to)).map(([to, text]) => (
          <details key={to} className="stop">
            <summary>{text} pedido</summary>
            <Form method="post" preventScrollReset>
              <input type="hidden" name="id" value={id} />
              <fieldset>
                <legend>Por quê? O cliente vai ver.</legend>
                {[...CANCEL_REASONS, OTHER_REASON].map((reason) => (
                  <label key={reason}><input type="radio" name="motivo" value={reason} required /> {reason}</label>
                ))}
                <label className="other">Se for outro, escreva<input name="outro" maxLength={200} /></label>
              </fieldset>
              <button className="confirm" name="para" value={to}>Confirmar: {text.toLowerCase()}</button>
            </Form>
          </details>
        ))}
        {onPrint && <button type="button" className="link-button" onClick={onPrint}>Imprimir cupom</button>}
      </div>
    </section>
  );
}
