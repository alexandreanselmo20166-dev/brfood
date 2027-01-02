import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { AddressFields } from "./AddressFields";
import { formatBRL } from "../lib/demo-stores";
import type { Account, AccountResult } from "../lib/account.server";

const STATUS: Record<string, string> = {
  recebido: "Enviado", aceito: "Aceito", em_preparo: "Em preparo", pronto: "Pronto",
  saiu_para_entrega: "Saiu para entrega", entregue: "Entregue", recusado: "Recusado", cancelado: "Cancelado",
};
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

type Props = { needsAddress: boolean; areas: string[]; account: Account | null; google: "erro" | "telefone" | null; slug: string; storeName: string; onClose: () => void };

export function AccountDialog({ needsAddress, areas, account, google, slug, storeName, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const fetcher = useFetcher<AccountResult>();
  const [signup, setSignup] = useState(true);
  const needsPhone = !account && google === "telefone";
  const [editing, setEditing] = useState(false);
  const askAddress = !!account && (needsAddress || editing);
  useEffect(() => ref.current?.showModal(), []);
  // Salvou o endereço: volta para a conta.
  useEffect(() => setEditing(false), [fetcher.data]);
  // Entrou, cadastrou ou saiu: a folha fecha e a página já mostra o novo estado.
  useEffect(() => {
    // Quem acabou de entrar sem endereço continua na folha para informar.
    if (fetcher.state === "idle" && fetcher.data?.ok && !needsAddress) ref.current?.close();
  }, [fetcher.state, fetcher.data, needsAddress]);

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="conta"
      // O endereço é obrigatório: para sair sem informar, só saindo da conta.
      onCancel={(event) => needsAddress && event.preventDefault()}
      onClose={() => (needsAddress ? ref.current?.showModal() : onClose())}>
      <div className="sheet-body account">
        <h2 id="conta">{askAddress ? "Seu endereço de entrega" : account ? `Olá, ${account.name}` : needsPhone ? "Falta seu telefone" : signup ? "Criar cadastro" : "Entrar"}</h2>
        {askAddress ? (
          <>
            <fetcher.Form method="post" className="form">
              <p>É para onde {storeName} leva os seus pedidos.</p>
              <label>Bairro
                <select name="bairro" required defaultValue={areas.includes(account.neighborhood ?? "") ? (account.neighborhood ?? "") : ""}>
                  <option value="">Escolha o bairro</option>
                  {areas.map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
              <AddressFields value={account.address} />
              {fetcher.data && !fetcher.data.ok && <p className="error" role="alert">{fetcher.data.error}</p>}
              <button className="solid" name="intent" value="endereco" disabled={fetcher.state !== "idle"}>Salvar endereço</button>
            </fetcher.Form>
            {needsAddress && (
              <fetcher.Form method="post" className="form">
                <button className="ghost" name="intent" value="sair">Sair da conta</button>
              </fetcher.Form>
            )}
          </>
        ) : account ? (
          <fetcher.Form method="post" className="form">
            <p>Seus dados já vêm preenchidos nos pedidos de {storeName}.</p>
            {account.address && <p>{[account.address, account.neighborhood].filter(Boolean).join(", ")}</p>}
            {areas.length > 0 && <button type="button" className="ghost" onClick={() => setEditing(true)}>Editar endereço</button>}
            <h3>Últimos pedidos</h3>
            {account.orders.length === 0 && <p>Os pedidos que você fizer com a conta aberta aparecem aqui.</p>}
            <ul className="past">
              {account.orders.map((order) => (
                <li key={order.number}>
                  <a href={`/loja/${slug}/pedido/${order.chave}`}><strong>Pedido nº {order.number}, {formatBRL(order.totalCents)}</strong></a>
                  <span>{date.format(new Date(order.createdAt))}, {STATUS[order.status] ?? order.status}</span>
                  <span>{order.items.join(", ")}</span>
                </li>
              ))}
            </ul>
            <button className="ghost" name="intent" value="sair">Sair da conta</button>
          </fetcher.Form>
        ) : needsPhone ? (
          <fetcher.Form method="post" className="form">
            <p>É por ele que {storeName} fala com você sobre o pedido. Só pedimos uma vez.</p>
            <label>Telefone com DDD<input name="telefone" type="tel" required autoComplete="tel" inputMode="tel" /></label>
            {fetcher.data && !fetcher.data.ok && <p className="error" role="alert">{fetcher.data.error}</p>}
            <button className="solid" name="intent" value="google-telefone" disabled={fetcher.state !== "idle"}>Concluir cadastro</button>
          </fetcher.Form>
        ) : (
          <fetcher.Form method="post" className="form">
            {google === "erro" && <p className="error" role="alert">Não deu para entrar com o Google. Tente de novo ou use telefone e senha.</p>}
            <a className="google" href={`/loja/${slug}/google`}>Continuar com Google</a>
            <p>Ao entrar ou se cadastrar, seus dados são usados conforme a <a href="/privacidade">política de privacidade</a>.</p>
            <p>Cadastro só para {storeName}. Nos próximos pedidos seus dados já vêm preenchidos.</p>
            {signup && <label>Seu nome<input name="nome" required minLength={2} maxLength={80} autoComplete="name" /></label>}
            <label>Telefone com DDD<input name="telefone" type="tel" required autoComplete="tel" inputMode="tel" /></label>
            {signup && <label>E-mail<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>}
            <label>Senha (8 ou mais)<input name="senha" type="password" required minLength={8} maxLength={72} autoComplete={signup ? "new-password" : "current-password"} /></label>
            {fetcher.data && !fetcher.data.ok && <p className="error" role="alert">{fetcher.data.error}</p>}
            <button className="solid" name="intent" value={signup ? "cadastrar" : "entrar"} disabled={fetcher.state !== "idle"}>
              {signup ? "Criar cadastro" : "Entrar"}
            </button>
            <button type="button" className="ghost" onClick={() => setSignup(!signup)}>{signup ? "Já tenho cadastro" : "Quero me cadastrar"}</button>
          </fetcher.Form>
        )}
        {!needsAddress && <button type="button" className="ghost close" onClick={() => ref.current?.close()}>Fechar</button>}
      </div>
    </dialog>
  );
}
