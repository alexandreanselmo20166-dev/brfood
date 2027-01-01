import { Form, useNavigation } from "react-router";
import { brDate, today } from "../lib/central";
import { formatBRL } from "../lib/demo-stores";
import { FormError, money, text } from "../lib/forms";
import { check, dbContext, formAction, userContext } from "../lib/panel.server";
import { monthRange } from "../lib/report";
import { loadOwned, report } from "../lib/store-admin.server";
import type { Route } from "./+types/store-balance";

export async function loader({ params, request, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store, isOwner } = await loadOwned(db, context.get(userContext).id, params.slug);
  const asked = new URL(request.url).searchParams.get("mes") ?? "";
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(asked) ? asked : today().slice(0, 7);
  const range = monthRange(month);
  const [numbers, expenses] = await Promise.all([
    report(db, store.id, range),
    db.from("store_expenses").select("id,day,description,amount_cents").eq("store_id", store.id)
      .gte("day", range.from).lte("day", range.to).order("day", { ascending: false }).limit(500),
  ]);
  if (expenses.error) throw expenses.error;
  return { month, isOwner, numbers, expenses: expenses.data };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const db = context.get(dbContext);
  const { store } = await loadOwned(db, context.get(userContext).id, params.slug);
  const form = await request.formData();
  return formAction(async () => {
    if (form.get("intent") === "apagar") {
      return check(await db.from("store_expenses").delete().eq("store_id", store.id).eq("id", String(form.get("id"))).select("id"));
    }
    const day = String(form.get("dia") ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new FormError("Informe a data.");
    const description = text(form, "descricao", "Descrição", 120);
    if (description.length < 2) throw new FormError("Descreva a despesa.");
    const amount = money(form, "valor", "Valor");
    if (amount < 1) throw new FormError("O valor precisa ser maior que zero.");
    check(await db.from("store_expenses").insert({ store_id: store.id, day, description, amount_cents: amount }));
  });
}

export default function StoreBalance({ loaderData, actionData }: Route.ComponentProps) {
  const { month, isOwner, numbers, expenses } = loaderData;
  const busy = useNavigation().state !== "idle";
  const result = numbers.total - numbers.expenses;
  const day = today().startsWith(month) ? today() : `${month}-01`;
  return (
    <>
      <h1>Balanço do mês</h1>
      <Form method="get" className="inline month">
        <label>Mês<input type="month" name="mes" key={month} defaultValue={month} required /></label>
        <button className="btn">Ver</button>
      </Form>
      <section className="box pad balance" aria-label="Resultado">
        <dl>
          <div><dt>Vendas de produtos</dt><dd>{formatBRL(numbers.total - numbers.fees)}</dd></div>
          <div><dt>Taxas de entrega</dt><dd>{formatBRL(numbers.fees)}</dd></div>
          <div><dt>Despesas lançadas</dt><dd>− {formatBRL(numbers.expenses)}</dd></div>
          <div className="result" data-negative={result < 0 || undefined}><dt>Resultado</dt><dd>{result < 0 ? "− " : ""}{formatBRL(Math.abs(result))}</dd></div>
        </dl>
        <p className="hint">Calculado pelos pedidos registrados no site. Não confere o que de fato entrou no caixa ou no Pix.</p>
      </section>
      <section className="box" aria-labelledby="despesas">
        <h2 id="despesas">Despesas</h2>
        {expenses.length === 0 && <p className="empty-row">Nenhuma despesa lançada neste mês.</p>}
        <ul className="list">
          {expenses.map((e) => (
            <li key={e.id} className="row">
              <span className="who"><strong>{e.description}</strong><small>{brDate(e.day)}</small></span>
              <span>{formatBRL(e.amount_cents)}</span>
              {isOwner && (
                <Form method="post" preventScrollReset onSubmit={(event) => { if (!confirm(`Apagar a despesa “${e.description}”?`)) event.preventDefault(); }}>
                  <input type="hidden" name="id" value={e.id} />
                  <button className="btn danger" name="intent" value="apagar" aria-label={`Apagar ${e.description}`}>×</button>
                </Form>
              )}
            </li>
          ))}
        </ul>
      </section>
      {actionData?.error && <p className="alert" role="alert">{actionData.error}</p>}
      {isOwner && (
        <Form method="post" preventScrollReset className="inline box pad" key={expenses.length}>
          <label>O que foi<input name="descricao" required minLength={2} maxLength={120} placeholder="Ingredientes, gás, embalagem" /></label>
          <label>Valor (R$)<input name="valor" required inputMode="decimal" placeholder="49,90" /></label>
          <label>Data<input type="date" name="dia" required defaultValue={day} /></label>
          <button className="btn primary" name="intent" value="lancar" disabled={busy}>Lançar despesa</button>
        </Form>
      )}
    </>
  );
}
