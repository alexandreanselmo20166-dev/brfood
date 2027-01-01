import { Link } from "react-router";
import { ThemeToggle } from "../components/ThemeToggle";
import "../styles/home.css";
import type { Route } from "./+types/home";

export function meta(): Route.MetaDescriptors {
  return [
    { title: "Delivery com o nome da sua loja" },
    { name: "description", content: "Cardápio online com link próprio para lojas de comida: o cliente pede, o pedido chega no seu painel e o dinheiro vai direto para você." },
  ];
}

// Só o que o sistema já faz. Não prometer aqui o que ainda não existe.
const STEPS = [
  ["Monte o cardápio", "Fotos, preços, tamanhos e adicionais, do jeito que a sua loja vende."],
  ["Divulgue o seu link", "Mande no WhatsApp, coloque na bio ou imprima no balcão."],
  ["Receba o pedido", "Ele aparece no painel com o endereço, a forma de pagamento e as observações."],
] as const;

const FEATURES = [
  ["Cara própria", "Sua cor, seu logo e sua foto de capa."],
  ["Taxa por bairro", "Você escolhe onde entrega e quanto cobra."],
  ["Do jeito do cliente", "Ele escolhe o tamanho, soma adicionais e tira ingredientes."],
  ["Seus clientes", "Cada loja tem o próprio cadastro, separado das outras."],
  ["Vendas e balanço", "Faturamento, mais vendidos e o que sobrou depois das despesas."],
  ["Pagamento direto", "Pix para a sua chave, ou dinheiro e cartão na entrega."],
] as const;

export default function Home() {
  return (
    <div className="site">
      <header className="sign">
        <div className="wrap">
          <div className="sign-bar">
            <p>Para lojas de comida</p>
            <ThemeToggle />
          </div>
          <div className="sign-body">
            <div className="sign-copy">
              <h1>O delivery com o nome da sua loja</h1>
              <p>Um cardápio online com link próprio. O cliente pede, o pedido chega no seu painel e o dinheiro vai direto para você.</p>
              <p className="sign-actions">
                <Link to="/loja/demonstracao" className="cta">Ver demonstração</Link>
                <Link to="/entrar" className="cta outline">Entrar no painel</Link>
                              </p>
            </div>
            <figure className="slip">
              <figcaption>Assim o pedido chega no painel</figcaption>
              <ul>
                <li><span>1x Açaí 500 ml (com granola)</span></li>
                <li><span>1x X-salada</span><strong>Sem cebola</strong></li>
              </ul>
              <p><span>Entrega no Centro</span></p>
              <p className="slip-total"><span>Total no Pix</span><b>R$ 41,00</b></p>
            </figure>
          </div>
        </div>
      </header>

      <main className="wrap site-main">
        <section aria-labelledby="como">
          <h2 id="como">Como funciona</h2>
          <ol className="steps">
            {STEPS.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}
          </ol>
        </section>
        <section aria-labelledby="painel">
          <h2 id="painel">O que vem junto</h2>
          <dl className="board">
            {FEATURES.map(([title, body]) => <div key={title}><dt>{title}</dt><dd>{body}</dd></div>)}
          </dl>
        </section>
        <section className="closing" aria-labelledby="veja">
          <h2 id="veja">Veja como o seu cliente vai pedir</h2>
          <p>Experimente à vontade: a demonstração não envia pedido de verdade.</p>
          <p className="sign-actions">
            <Link to="/loja/demonstracao" className="cta outline">Ver demonstração</Link>
            <Link to="/planos" className="cta">Conheça nossos planos</Link>
            <Link to="/cadastro" className="cta outline">Cadastrar minha loja</Link>
          </p>
        </section>
      </main>

      <footer className="site-foot">
        <div className="wrap"><Link to="/privacidade">Política de privacidade</Link></div>
      </footer>
    </div>
  );
}
