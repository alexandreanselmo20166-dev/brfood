import { useCallback, useEffect, useState } from "react";
import { data, isRouteErrorResponse } from "react-router";
import { Checkout } from "../components/Checkout";
import { ProductDialog } from "../components/ProductDialog";
import { ThemeToggle } from "../components/ThemeToggle";
import { addItem, cartLines, parseCart, startingPrice, type CartItem } from "../lib/cart";
import { cloudflareContext } from "../lib/context";
import { DEMO_STORE } from "../lib/demo-menu";
import { formatBRL } from "../lib/demo-stores";
import { fetchStore, type Product, type StoreView } from "../lib/store";
import { placeOrder, type OrderResult } from "../lib/place-order.server";
import { textOn } from "../lib/theme";
import type { Route } from "./+types/store";

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  if (!loaderData) return [{ title: "Loja não encontrada" }];
  const { store } = loaderData;
  return [
    { title: `${store.name}: peça pelo delivery` },
    { name: "description", content: store.description || `Cardápio de ${store.name}.` },
  ];
}

export async function loader({ params, context }: Route.LoaderArgs) {
  if (params.slug === DEMO_STORE.slug) return { store: DEMO_STORE, demo: true };
  const { env } = context.get(cloudflareContext);
  const store = await fetchStore(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, params.slug);
  if (!store) throw data(null, { status: 404 });
  return { store, demo: false };
}

export async function action({ params, context, request }: Route.ActionArgs): Promise<OrderResult> {
  if (request.headers.get("Origin") !== new URL(request.url).origin) throw new Response("Origem não permitida", { status: 403 });
  if (params.slug === DEMO_STORE.slug) return { ok: false, error: "Esta é uma demonstração: o pedido não é enviado." };
  const { env } = context.get(cloudflareContext);
  return placeOrder(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, params.slug, await request.formData());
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
  const { store, demo } = loaderData;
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
        .map((l) => ({ productId: l.productId, optionIds: l.optionIds, quantity: l.quantity + (l === line ? delta : 0) }))
        .filter((l) => l.quantity > 0 && l.quantity <= 99),
    );
  }

  return (
    <div className="store-page" style={color ? ({ "--store": color, "--on-store": textOn(color) } as React.CSSProperties) : undefined}>
      <header className="store-head">
        <div className="wrap">
          <div className="bar">
            <p>{store.paused ? "Fechada no momento" : `Preparo em cerca de ${store.prepMinutes} min`}</p>
            <ThemeToggle />
          </div>
          <h1>{store.name}</h1>
          <p>{store.description}</p>
          <p className="facts">
            {store.fees[0] && <span>Entrega a partir de {formatBRL(store.fees[0].cents)}</span>}
            {store.minOrderCents > 0 && <span>Pedido mínimo {formatBRL(store.minOrderCents)}</span>}
          </p>
        </div>
      </header>

      <main className="wrap">
        {store.categories.length === 0 && <p>Esta loja ainda não publicou o cardápio.</p>}
        {store.categories.map((category) => (
          <section key={category.id} aria-labelledby={`c-${category.id}`}>
            <h2 id={`c-${category.id}`}>{category.name}</h2>
            <ul className="menu">
              {category.products.map((product) => (
                <li key={product.id}>
                  <div>
                    <h3>{product.name}</h3>
                    <p>{product.description}</p>
                    <strong>{startingPrice(product) > product.priceCents && "a partir de "}{formatBRL(startingPrice(product))}</strong>
                  </div>
                  <button
                    type="button"
                    className="solid"
                    disabled={!ready || !product.available || store.paused}
                    aria-label={`Escolher ${product.name}`}
                    onClick={() => (product.groups.length ? setOpen(product) : update(addItem(items, product.id, [])))}
                  >
                    {product.available ? "Escolher" : "Esgotado"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {(lines.length > 0 || ordered) && (
          <section className="cart" id="carrinho" aria-labelledby="titulo-carrinho">
            <h2 id="titulo-carrinho">Seu pedido</h2>
            <ul>
              {lines.map((line) => (
                <li key={`${line.productId}:${line.optionIds.join()}`}>
                  <div>
                    <h3>{line.name}</h3>
                    {line.extras.length > 0 && <p>{line.extras.join(", ")}</p>}
                    <p>{formatBRL(line.totalCents)}</p>
                  </div>
                  <div className="qty">
                    <button type="button" className="ghost" aria-label={`Menos um: ${line.name}`} onClick={() => change(line, -1)}>−</button>
                    <span>{line.quantity}</span>
                    <button type="button" className="ghost" aria-label={`Mais um: ${line.name}`} onClick={() => change(line, 1)}>+</button>
                  </div>
                </li>
              ))}
            </ul>
            {lines.length > 0 && <p className="total">Subtotal <strong>{formatBRL(subtotal)}</strong></p>}
            {lines.length > 0 && missing > 0 && <p>Faltam {formatBRL(missing)} para o pedido mínimo.</p>}
            {ready && <Checkout store={store} lines={lines} subtotal={subtotal} onSent={clear} />}
          </section>
        )}
        {demo && <p className="note">Loja de demonstração: nomes, preços e pedidos são fictícios.</p>}
      </main>

      {hasCart && !cartVisible && (
        <a className="cart-bar" href="#carrinho">
          <span>Ver pedido</span>
          <span>{formatBRL(subtotal)}</span>
        </a>
      )}
      {open && <ProductDialog key={open.id} product={open} onClose={() => setOpen(null)} onAdd={(ids) => update(addItem(items, open.id, ids))} />}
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
