import { useState } from "react";
import { Form, useNavigation } from "react-router";
import { ok, read } from "../lib/central.server";
import { brDate, personChip, today, type Person } from "../lib/central";
import { dbContext, formAction } from "../lib/panel.server";
import type { Route } from "./+types/central-people";

export async function loader({ context }: Route.LoaderArgs) {
  return { people: await read<Person[]>(context.get(dbContext), "admin_people") };
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const db = context.get(dbContext);
  return formAction(async () =>
    ok(await db.rpc("admin_set_access", { p_email: String(form.get("email") ?? ""), p_allowed: form.get("intent") !== "revogar" })));
}

const FILTERS = { todos: "Todos", admin: "Administradores", lojista: "Lojistas", pendente: "Pendentes" };
type Filter = keyof typeof FILTERS;
const matches = (p: Person, f: Filter) =>
  f === "todos" || (f === "admin" ? p.admin : f === "lojista" ? !p.admin && p.stores.length > 0 : !p.admin && p.stores.length === 0);

export default function CentralPeople({ loaderData, actionData }: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const term = search.trim().toLowerCase();
  const shown = loaderData.people.filter((p) => matches(p, filter) && (!term || `${p.email} ${p.stores.map((s) => s.name).join(" ")}`.toLowerCase().includes(term)));
  return (
    <>
      <h1>Pessoas e acessos</h1>
      <input className="search-field" type="search" aria-label="Buscar por e-mail ou loja" placeholder="Buscar por e-mail ou loja" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="filters" role="group" aria-label="Mostrar">
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{FILTERS[f]}</button>
        ))}
      </div>
      {actionData?.error && <p className="alert" role="alert">{actionData.error}</p>}
      {shown.length === 0 && <p className="empty-row">Ninguém com esse filtro.</p>}
      <ul className="list box">
        {shown.map((p) => {
          const chip = personChip(p);
          const where = p.stores.map((s) => `${s.role === "owner" ? "Dono" : "Atendente"} · ${s.name}`).join(", ");
          return (
            <li key={p.email}>
              <details>
                <summary className="row">
                  <span className="avatar" aria-hidden="true">{p.email.slice(0, 2).toUpperCase()}</span>
                  <span className="who"><strong>{p.email}</strong><small>{p.admin ? "Todas as lojas" : where || "Sem loja"}</small></span>
                  <span className="chip" data-tone={chip.tone}>{chip.label}</span>
                </summary>
                <div className="detail">
                  <p>{!p.has_account ? "Autorizado, mas o usuário ainda não foi criado no Supabase." : p.last_sign_in ? `Último acesso em ${brDate(today(new Date(p.last_sign_in)))}.` : "Nunca entrou."}</p>
                  {!p.admin && (
                    <Form method="post" preventScrollReset onSubmit={(e) => { if (!confirm(`Remover o acesso de ${p.email}? A pessoa sai das lojas dela.`)) e.preventDefault(); }}>
                      <input type="hidden" name="email" value={p.email} />
                      <button className="btn danger" name="intent" value="revogar" disabled={busy}>Remover acesso</button>
                    </Form>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <Form method="post" preventScrollReset className="inline box pad">
        <label>Autorizar um lojista novo<input type="email" name="email" required maxLength={200} placeholder="email@do-lojista.com" /></label>
        <button className="btn primary" name="intent" value="autorizar" disabled={busy}>Autorizar</button>
        <p>Depois crie o usuário com esse e-mail no Supabase, em Authentication › Users.</p>
      </Form>
    </>
  );
}
