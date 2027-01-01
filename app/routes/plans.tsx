import { Link } from "react-router";
import { ThemeToggle } from "../components/ThemeToggle";
import { formatBRL } from "../lib/demo-stores";
import { CONTACT_WHATSAPP, PLANS, contactLink, monthly, savings } from "../lib/plans";
import "../styles/home.css";
import type { Route } from "./+types/plans";

export function meta(): Route.MetaDescriptors {
  return [
    { title: "Planos e contato" },
    { name: "description", content: "Preços da assinatura por loja e como contratar o seu delivery." },
  ];
}

export default function Plans() {
  return (
    <div className="site">
      <header className="sign short">
        <div className="wrap">
          <div className="sign-bar">
            <Link to="/" className="sign-link">Voltar ao início</Link>
            <ThemeToggle />
          </div>
          <div className="sign-copy">
            <h1>Nossos planos</h1>
            <p>Um preço por loja. O dinheiro dos pedidos vai direto para você.</p>
          </div>
        </div>
      </header>
      <main className="wrap site-main">
        <ul className="plans" aria-label="Planos">
          {PLANS.map((plan) => (
            <li key={plan.months} className={plan.months === 12 ? "best" : undefined}>
              <h2>{plan.name}</h2>
              <p className="price">{formatBRL(plan.cents)}</p>
              <p>{plan.months === 1 ? "Cobrado a cada mês" : `Equivale a ${formatBRL(monthly(plan))} por mês`}</p>
              {savings(plan) > 0 && <p className="save">Economia de {formatBRL(savings(plan))}</p>}
              {CONTACT_WHATSAPP && <a className="cta" href={contactLink(plan.name)} target="_blank" rel="noreferrer">Quero este plano</a>}
            </li>
          ))}
        </ul>
        <p><Link to="/cadastro" className="sign-link">Quer começar? Cadastre a sua loja</Link></p>
        <section className="closing" aria-labelledby="contato">
          <h2 id="contato">Fale com a gente</h2>
          {CONTACT_WHATSAPP ? (
            <>
              <p>Tire suas dúvidas e peça o acesso da sua loja pelo WhatsApp.</p>
              <a className="cta" href={contactLink()} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>
            </>
          ) : <p>O contato para contratar será publicado em breve.</p>}
        </section>
      </main>
      <footer className="site-foot">
        <div className="wrap"><Link to="/privacidade">Política de privacidade</Link></div>
      </footer>
    </div>
  );
}
