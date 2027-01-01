import { useEffect, useState } from "react";
import { Form, useNavigation } from "react-router";
import { ok, read } from "../lib/central.server";
import { brDate, type StoreRequest } from "../lib/central";
import { dbContext, formAction } from "../lib/panel.server";
import type { Route } from "./+types/central-requests";

export async function loader({ context }: Route.LoaderArgs) {
  return { requests: await read<StoreRequest[]>(context.get(dbContext), "admin_requests") };
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const db = context.get(dbContext);
  return formAction(async () =>
    ok(await db.rpc("admin_decide_request", { p_id: String(form.get("id") ?? ""), p_approve: form.get("intent") === "aprovar" })));
}

const STATUS = { pendente: ["warn", "Aguardando"], aprovado: ["good", "Aprovado"], recusado: ["off", "Recusado"] } as const;
const message = (r: StoreRequest, origin: string) =>
  `Olá, ${r.contact_name}! O cadastro da loja ${r.store_name} foi aprovado. Entre em ${origin}/entrar com o e-mail ${r.email} e a senha que você criou (ou com o botão "Entrar com Google").`;

export default function CentralRequests({ loaderData, actionData }: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  // O cartão respondido continua aberto, com o botão de avisar a loja à mão.
  const [answered, setAnswered] = useState<string | null>(null);
  return (
    <>
      <h1>Cadastros de lojas</h1>
      {actionData?.error && <p className="alert" role="alert">{actionData.error}</p>}
      {loaderData.requests.length === 0 && <p className="empty-row">Nenhum cadastro ainda.</p>}
      <ul className="list box">
        {loaderData.requests.map((r) => {
          const [tone, label] = STATUS[r.status];
          const phone = r.whatsapp.length <= 11 ? `55${r.whatsapp}` : r.whatsapp;
          return (
            <li key={r.id}>
              <details open={r.status === "pendente" || r.id === answered}>
                <summary className="row">
                  <span className="who"><strong>{r.store_name}</strong><small>{r.city} · {brDate(r.created_at.slice(0, 10))}</small></span>
                  <span className="chip" data-tone={tone}>{label}</span>
                </summary>
                <div className="detail">
                  <p>{r.contact_name}<br />{r.email}<br />WhatsApp {r.whatsapp}</p>
                  {r.status === "pendente" && (
                    <Form method="post" preventScrollReset className="inline" onSubmit={(e) => {
                      const approve = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "aprovar";
                      if (!confirm(approve ? `Aprovar ${r.store_name}? ${r.email} poderá entrar no painel.` : `Recusar o cadastro de ${r.store_name}?`)) e.preventDefault();
                      else setAnswered(r.id);
                    }}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="btn primary" name="intent" value="aprovar" disabled={busy}>Aprovar</button>
                      <button className="btn danger" name="intent" value="recusar" disabled={busy}>Recusar</button>
                    </Form>
                  )}
                  {r.status === "aprovado" && <p className="links"><a href={`https://wa.me/${phone}?text=${encodeURIComponent(message(r, origin))}`} target="_blank" rel="noreferrer">Avisar no WhatsApp</a></p>}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
