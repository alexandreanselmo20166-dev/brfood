import { Form, Link } from "react-router";
import { Plate } from "../components/Plate";
import { ThemeToggle } from "../components/ThemeToggle";
import { Tiles } from "../components/Tiles";
import { CATEGORIES, STORES, filterStores, formatBRL } from "../lib/demo-stores";
import type { Route } from "./+types/home";

export function meta(): Route.MetaDescriptors {
  return [
    { title: "Delivery perto de casa" },
    { name: "description", content: "Peça comida das lojas do seu bairro. Protótipo com lojas de demonstração." },
  ];
}

// Filtro no servidor: a busca funciona mesmo antes de o JavaScript carregar.
export function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").slice(0, 60);
  const category = params.get("categoria") ?? "";
  return { query, category, stores: filterStores(STORES, query, category) };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { query, category, stores } = loaderData;
  return (
    <>
      <a className="skip" href="#lojas">Pular para as lojas</a>
      <header className="hero" id="inicio">
        <div className="wrap">
          <div className="bar">
            <p>Entregar na Rua das Flores, 120</p>
            <ThemeToggle />
          </div>
          <div className="lead">
          <div>
          <h1>Bom apetite começa perto de casa</h1>
          <Form method="get" className="search" role="search" preventScrollReset>
            <label htmlFor="busca" className="sr-only">Buscar loja ou tipo de comida</label>
            <input key={query} id="busca" name="q" type="search" defaultValue={query} placeholder="Pizza, lanche, açaí" maxLength={60} />
            <button type="submit">Buscar</button>
          </Form>
          </div>
        <section className="again" aria-labelledby="de-novo">
          <div>
            <h2 id="de-novo">Seu último pedido</h2>
            <p>Margherita, Forno Exemplo</p>
          </div>
          <strong>{formatBRL(5400)}</strong>
        </section>
          </div>
        </div>
      </header>
      {/* A chave faz os azulejos se reencaixarem quando o filtro muda. */}
      <Tiles key={`${category}|${query}`} />

      <main className="wrap">
        <section id="lojas" aria-labelledby="titulo-lojas">
          <h2 id="titulo-lojas">Lojas perto de você</h2>
          <ul className="filters">
            {["", ...CATEGORIES].map((c) => (
              <li key={c}>
                <Link to={c ? `/?categoria=${encodeURIComponent(c)}` : "/"} aria-current={category === c ? "true" : undefined} preventScrollReset>
                  {c || "Todas"}
                </Link>
              </li>
            ))}
          </ul>
          <p className="sr-only" role="status">{stores.length === 1 ? "1 loja" : `${stores.length} lojas`}</p>
          {stores.length === 0 ? (
            <div className="empty">
              <p>Nenhuma loja com “{query || category}” por aqui. <Link to="/">Ver todas as lojas</Link></p>
            </div>
          ) : (
            <ul className="stores">
              {stores.map((s) => (
                <li key={s.name}>
                  <Plate dish={s.dish} />
                  <h3>{s.name}</h3>
                  <p>{s.minutes}</p>
                  <p>Entrega {formatBRL(s.feeCents)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <p><Link to="/loja/demonstracao">Ver uma loja de exemplo</Link></p>
        <p className="note">Protótipo: endereço, pedido, lojas e valores são de demonstração.</p>
        <p><Link to="/privacidade">Política de privacidade</Link></p>
      </main>

      <nav className="tabs" aria-label="Atalhos">
        <a href="#inicio">Início</a>
        <a href="#busca">Buscar</a>
        <a href="#lojas">Lojas</a>
      </nav>
    </>
  );
}
