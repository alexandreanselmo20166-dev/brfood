import { useCallback, useEffect, useState } from "react";
import { data, isRouteErrorResponse } from "react-router";
import { parseAddress, readAddress } from "../lib/address";
import { AccountDialog } from "../components/AccountDialog";
import { CategoryNav } from "../components/CategoryNav";
import { MyOrders } from "../components/MyOrders";
import { Checkout } from "../components/Checkout";
import { ProductArt } from "../components/ProductArt";
import { ProductDialog } from "../components/ProductDialog";
import { ThemeToggle } from "../components/ThemeToggle";
import { addItem, cartLines, itemKey, parseCart, startingPrice, type CartItem } from "../lib/cart";
import { cookie, readCookie, readToken, rpc, sessionCookie, signIn, type Account, type AccountResult } from "../lib/account.server";
import { cloudflareContext } from "../lib/context";
import { digits } from "../lib/order";
import { contrast } from "../lib/color";
import { DEMO_STORE } from "../lib/demo-menu";
import { formatBRL } from "../lib/demo-stores";
import { fetchStore, type Product, type StoreView } from "../lib/store";
import { payments } from "../lib/pix.server";
import { placeOrder, type OrderResult } from "../lib/place-order.server";
import { textOn } from "../lib/theme";
import "../styles/store.css";
import type { Route } from "./+types/store";

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  if (!loaderData) return [{ title: "Loja não encontrada" }];
  const { store } = loaderData;
  return [
    { title: `${store.name}: peça pelo delivery` },
    { name: "description", content: store.description || `Cardápio de ${store.name}.` },
  ];
}

export async function loader({ params, context, request }: Route.LoaderArgs) {
  if (params.slug === DEMO_STORE.slug) return { store: DEMO_STORE, demo: true, account: null, google: null };
  const { env } = context.get(cloudflareContext);
  const token = readToken(request, params.slug);
  const [store, account] = await Promise.all([
    fetchStore(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, params.slug),
    // Falha na conta não pode derrubar o cardápio.
    token
      ? rpc<Account | null>(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, "customer_me", { p_slug: params.slug, p_token: token }).catch(() => null)
      : null,
  ]);
  if (!store) throw data(null, { status: 404 });
  if (account && token) {
    account.email = (await rpc<string | null>(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, "customer_email", { p_slug: params.slug, p_token: token }).catch(() => null)) ?? "";
  }
  const asked = new URL(request.url).searchParams.get("google");
  const google: "erro" | "telefone" | null = account ? null : asked === "erro" ? "erro" : asked === "telefone" && readCookie(request, `google_${params.slug}`) ? "telefone" : null;
  // Com dados pessoais na página, nada de cache compartilhado.
  return data({ store, demo: false, account, google }, { headers: token ? { "Cache-Control": "private, no-store" } : {} });
}

export function headers({ loaderHeaders }: Route.HeadersArgs) {
  return loaderHeaders;
}

export async function action({ params, context, request }: Route.ActionArgs) {
  if (request.headers.get("Origin") !== new URL(request.url).origin) throw new Response("Origem não permitida", { status: 403 });
  if (params.slug === DEMO_STORE.slug) return { ok: false, error: "Esta é uma demonstração: o pedido não é enviado." } as OrderResult;
  const { env, ctx } = context.get(cloudflareContext);
  const [url, key, slug] = [env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, params.slug];
  const form = await request.formData();
  const token = readToken(request, slug);

  switch (form.get("intent")) {
    case "entrar":
    case "cadastrar": {
      const { token: created, ...result } = await signIn(url, key, slug, form);
      const email = String(form.get("email") ?? "");
      if (created && email) await rpc(url, key, "customer_email", { p_slug: slug, p_token: created, p_email: email }).catch(() => null);
      return data(result as AccountResult, { headers: created ? { "Set-Cookie": sessionCookie(slug, created) } : {} });
    }
    case "google-telefone": {
      const jwt = readCookie(request, `google_${slug}`);
      const again = { account: true, ok: false, error: "Entre com o Google novamente." } as AccountResult;
      if (!jwt) return data(again);
      const result = await rpc<{ ok: boolean; error?: string; token?: string }>(url, key, "customer_google",
        { p_slug: slug, p_phone: digits(String(form.get("telefone") ?? "")) }, jwt).catch(() => again);
      const headers = new Headers();
      if ("token" in result && result.token) {
        headers.append("Set-Cookie", sessionCookie(slug, result.token));
        headers.append("Set-Cookie", cookie(`google_${slug}`, "", 0));
      }
      return data({ account: true, ok: result.ok, error: result.error } as AccountResult, { headers });
    }
    case "endereco": {
      const address = readAddress(form);
      const neighborhood = String(form.get("bairro") ?? "").trim();
      const fail = (error: string) => data({ account: true, ok: false, error } as AccountResult);
      if (!token) return fail("Entre na sua conta novamente.");
      if (!neighborhood) return fail("Escolha o bairro.");
      if (!address) return fail("Informe a rua, o número e um ponto de referência.");
      try {
        // A chave aleatória não corresponde a pedido nenhum: só o endereço é gravado.
        await rpc(url, key, "customer_save", { p_slug: slug, p_token: token, p_name: "", p_address: address, p_neighborhood: neighborhood, p_key: crypto.randomUUID() });
      } catch {
        return fail("Não foi possível salvar. Tente de novo.");
      }
      return data({ account: true, ok: true } as AccountResult);
    }
    case "sair":
      if (token) await rpc(url, key, "customer_logout", { p_token: token }).catch(() => null);
      return data({ account: true, ok: true } as AccountResult, { headers: { "Set-Cookie": sessionCookie(slug, "") } });
  }

  // Só pede quem está na conta. O e-mail (do Pix automático) vem dela.
  const email = token
    ? await rpc<string | null>(url, key, "customer_email", { p_slug: slug, p_token: token, p_email: String(form.get("email") ?? "") }).catch(() => null)
    : null;
  if (email === null) return { ok: false, error: "Entre ou cadastre-se para fazer o pedido." } as OrderResult;

  const result = await placeOrder(url, key, slug, form);
  // Avisa a loja sem atrasar a resposta ao cliente; se falhar, o pedido continua valendo.
  if (result.ok) ctx.waitUntil(fetch(`${url}/functions/v1/avisar-pedido`, { method: "POST", signal: AbortSignal.timeout(10_000), body: JSON.stringify({ numero: result.number }) }).catch(() => null));
  if (result.ok && token) {
    const delivery = form.get("recebimento") === "entrega";
    await rpc(url, key, "customer_save", {
      p_slug: slug, p_token: token, p_name: String(form.get("nome") ?? ""),
      p_address: delivery ? (readAddress(form) ?? "") : "", p_neighborhood: delivery ? String(form.get("bairro") ?? "") : "", p_key: String(form.get("chave") ?? ""),
    }).catch(() => null); // o pedido já foi feito; o endereço salvo é só conveniência
  }
  // Loja com Pix automático: gera a cobrança na conta dela.
  if (result.ok && form.get("pagamento") === "pix") {
    const chave = String(form.get("chave") ?? "");
    const charge = await payments<{ auto?: boolean; code?: string; qr?: string | null }>(url, { acao: "cobrar", numero: result.number, chave, email });
    if (charge.code) return { ...result, pix: { code: charge.code, qr: charge.qr ?? null, chave } } satisfies OrderResult;
    if (charge.error) return { ok: false, error: `${charge.error} Ou escolha outra forma de pagamento.` } as OrderResult;
  }
  return result;
}

function useCart(store: StoreView) {
  const key = `carrinho:${store.slug}`;
  const [items, setItems] = useState<CartItem[] | null>(null);
  // Só no navegador: o servidor não conhece o carrinho do aparelho.
  useEffect(() => setItems(parseCart(localStorage.getItem(key))), [key]);
  const update = useCallback((next: CartItem[]) => {
    setItems(next);
    localStorage.setItem(key, JSON.stringify(next));
  }, [key]);
  return { ready: items !== null, items: items ?? [], update };
}

export default function Store({ loaderData }: Route.ComponentProps) {
  const { store, demo, account, google } = loaderData;
  const [accountOpen, setAccountOpen] = useState(!!google);
  const openAccount = useCallback(() => setAccountOpen(true), []);
  const { ready, items, update } = useCart(store);
  const [open, setOpen] = useState<Product | null>(null);
  const [ordered, setOrdered] = useState(false);
  const clear = useCallback(() => { setOrdered(true); update([]); }, [update]);
  const lines = cartLines(store, items);
  // A barra flutuante some quando o carrinho já está na tela, para não cobrir o formulário.
  const [cartVisible, setCartVisible] = useState(false);
  const hasCart = lines.length > 0;
  useEffect(() => {
    const cart = document.getElementById("carrinho");
    if (!cart) return;
    const observer = new IntersectionObserver(([entry]) => setCartVisible(!!entry?.isIntersecting));
    observer.observe(cart);
    return () => observer.disconnect();
  }, [hasCart]);
  const subtotal = lines.reduce((sum, l) => sum + l.totalCents, 0);
  const missing = Math.max(store.minOrderCents - subtotal, 0);
  const color = store.color && /^#[0-9a-f]{6}$/i.test(store.color) ? store.color : null;

  // Quantidade zero remove o item; o índice vem da lista exibida.
  function change(line: CartItem, delta: number) {
    update(
      lines
        .map((l) => ({ productId: l.productId, optionIds: l.optionIds, removed: l.removed, note: l.note, quantity: l.quantity + (l === line ? delta : 0) }))
        .filter((l) => l.quantity > 0 && l.quantity <= 99),
    );
  }

  const categoryOf = (id: string) => store.categories.find((c) => c.products.some((p) => p.id === id))?.name ?? "";
  const count = (productId: string) => lines.filter((l) => l.productId === productId).reduce((n, l) => n + l.quantity, 0);
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const areas = store.neighborhoods;
  // Quem está na conta precisa ter um endereço num bairro atendido (loja só com retirada não pede).
  const needsAddress = !!account && areas.length > 0 && (!parseAddress(account.address) || !areas.some((n) => n.name === account.neighborhood));
  const deliveryFrom = areas.length ? Math.min(...areas.map((n) => n.cents)) : null;

  return (
    <div className="store-page" data-font={store.font ?? "cartaz"} data-text={store.textColor ? "" : undefined} style={{
      // Preço na cor da loja só quando ela é legível sobre branco.
      ...(color && { "--store": color, "--on-store": textOn(color), "--price": contrast(color, "#ffffff") >= 4.5 ? color : "#16120f" }),
      ...(store.heroText && { "--hero-text": store.heroText }),
      ...(store.textColor && { "--text-custom": store.textColor }),
      "--title-scale": (store.titleScale ?? 100) / 100, "--text-scale": (store.textScale ?? 100) / 100,
    } as React.CSSProperties}>
      <header className={store.cover ? "store-hero with-cover" : "store-hero"}>
        {store.cover && <img className="mural" src={store.cover} alt="" fetchPriority="high" />}
        <div className="hero-panel">
          <div className="bar">
            <p className={store.paused ? "status closed" : "status"}>{store.paused ? "Fechada no momento" : "Recebendo pedidos"}</p>
            <div className="bar-actions">
              {!demo && (
                <button type="button" className="account-button" onClick={() => setAccountOpen(true)}
                  aria-label={account ? `Minha conta (${account.name.split(" ")[0]})` : "Entrar ou cadastrar"}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
                  </svg>
                  <span>{account ? account.name.split(" ")[0] : "Entrar"}</span>
                </button>
              )}
              <ThemeToggle />
            </div>
          </div>
          {store.logo && <img className="logo" src={store.logo} alt={`Logo de ${store.name}`} />}
          {/* O tamanho do nome se ajusta ao comprimento para caber sem quebrar no meio. */}
          <h1 style={{ "--chars": Math.max(...store.name.split(" ").map((w) => w.length), 5) } as React.CSSProperties}>{store.name}</h1>
          {store.description && <p className="tagline">{store.description}</p>}
          <dl className="facts">
            <div><dt>Preparo</dt><dd>{store.prepMinutes} min</dd></div>
            {deliveryFrom !== null && <div><dt>Entrega desde</dt><dd>{formatBRL(deliveryFrom)}</dd></div>}
            {store.minOrderCents > 0 && <div><dt>Pedido mínimo</dt><dd>{formatBRL(store.minOrderCents)}</dd></div>}
          </dl>
        </div>
      </header>
      <MyOrders slug={store.slug} orders={account?.orders} />

      {store.categories.length > 0 && <CategoryNav categories={store.categories} />}

      <main className="wrap store-main">
        <div>
          {store.categories.length === 0 && <p className="empty">O cardápio está sendo preparado. Volte daqui a pouco.</p>}
          {store.categories.map((category) => (
            <section key={category.id} id={`c-${category.id}`} aria-labelledby={`h-${category.id}`}>
              <h2 id={`h-${category.id}`}>{category.name}</h2>
              <ul className="menu">
                {category.products.map((product, index) => (
                  <li key={product.id} className={index === 0 && category === store.categories[0] ? "dish feature" : "dish"} data-sold-out={!product.available || undefined}>
                    <ProductArt name={product.name} category={category.name} image={product.image} />
                    <div className="dish-text">
                      <h3>{product.name}</h3>
                      <p>{product.description}</p>
                      <strong>{startingPrice(product) > product.priceCents && <small>a partir de </small>}{formatBRL(startingPrice(product))}</strong>
                    </div>
                    <button type="button" className="add" disabled={!ready || !product.available || store.paused} aria-label={`Escolher ${product.name}`} onClick={() => setOpen(product)}>
                      {!product.available ? "Esgotado" : count(product.id) > 0 ? <span key={count(product.id)} className="badge">{count(product.id)}</span> : <span aria-hidden="true">+</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {demo && <p className="note">Loja de demonstração: nomes, preços e pedidos são fictícios.</p>}
        </div>

        <aside className="cart" id="carrinho" aria-labelledby="titulo-carrinho" data-empty={!(lines.length > 0 || ordered) || undefined}>
          <h2 id="titulo-carrinho">Seu pedido</h2>
          {lines.length === 0 && !ordered && <p className="note">Toque no + de um produto para começar.</p>}
          <ul>
            {lines.map((line) => (
              <li key={itemKey(line)}>
                <div>
                  <h3>{line.name}</h3>
                  {line.extras.length > 0 && <p>{line.extras.join(", ")}</p>}
                  {line.changes && <p>{line.changes}</p>}
                  <p className="price">{formatBRL(line.totalCents)}</p>
                </div>
                <div className="qty">
                  <button type="button" aria-label={`Menos um: ${line.name}`} onClick={() => change(line, -1)}>−</button>
                  <span>{line.quantity}</span>
                  <button type="button" aria-label={`Mais um: ${line.name}`} onClick={() => change(line, 1)}>+</button>
                </div>
              </li>
            ))}
          </ul>
          {lines.length > 0 && <p className="total">Subtotal <strong>{formatBRL(subtotal)}</strong></p>}
          {lines.length > 0 && missing > 0 && (
            <div className="goal">
              <progress max={store.minOrderCents} value={subtotal} aria-label="Pedido mínimo" />
              <p>Faltam {formatBRL(missing)} para o pedido mínimo.</p>
            </div>
          )}
          {ready && <Checkout key={account?.phone ?? ""} store={store} account={account} lines={lines} subtotal={subtotal} onSent={clear} onAccount={demo ? undefined : openAccount} />}
        </aside>
      </main>

      {hasCart && !cartVisible && (
        <a className="cart-bar" href="#carrinho">
          <span key={itemCount} className="badge">{itemCount}</span>
          <span>Ver pedido</span>
          <strong>{formatBRL(subtotal)}</strong>
        </a>
      )}
      {(accountOpen || needsAddress) && <AccountDialog needsAddress={needsAddress} areas={areas.map((n) => n.name)} account={account} google={google} slug={store.slug} storeName={store.name} onClose={() => setAccountOpen(false)} />}
      {open && <ProductDialog key={open.id} product={open} category={categoryOf(open.id)} onClose={() => setOpen(null)} onAdd={(ids, removed, note) => update(addItem(items, open.id, ids, removed, note))} />}
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="wrap">
      <h1>{notFound ? "Loja não encontrada" : "Não deu para abrir a loja"}</h1>
      <p>{notFound ? "Confira o link que você recebeu." : "Tente recarregar a página em alguns instantes."}</p>
    </main>
  );
}
