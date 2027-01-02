import { Link } from "react-router";
import type { Route } from "./+types/privacy";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Política de privacidade" }, { name: "description", content: "Quais dados o delivery guarda, para quê e como apagar." }];
}

/** Descreve o que o sistema realmente faz. Ao mudar o que é coletado, atualizar aqui. */
export default function Privacy() {
  return (
    <main className="wrap legal">
      <p><Link to="/">Voltar ao início</Link></p>
      <h1>Política de privacidade</h1>
      <p>Atualizada em 1º de janeiro de 2027.</p>

      <h2>Quem cuida dos seus dados</h2>
      <p>Este site é usado por lojas de alimentação para receber pedidos. Cada loja tem o próprio cadastro de clientes: o que você informa a uma loja não aparece para as outras. A loja é a responsável pelos dados dos clientes dela, e o site os guarda para ela.</p>

      <h2>O que guardamos</h2>
      <ul>
        <li>No pedido: nome, telefone, endereço de entrega, bairro, itens, observações e forma de pagamento escolhida.</li>
        <li>Na conta: nome, telefone, endereço e os últimos pedidos. A senha é guardada embaralhada, de um jeito que não permite lê-la.</li>
        <li>No cadastro de loja: nome da loja, seu nome, e-mail, WhatsApp e cidade, usados para analisar o pedido e entrar em contato, além da senha que você criar, guardada embaralhada.</li>
        <li>Para pedir, é preciso ter conta na loja: guardamos nome, telefone, e-mail e endereço.</li>
        <li>Se você ligar o aviso do pedido, guardamos o endereço de notificação do seu aparelho, só para avisar sobre esse pedido.</li>
        <li>No Pix automático: o seu e-mail e o valor do pedido vão para o Mercado Pago, que processa o pagamento na conta da loja.</li>
        <li>Se você entrar com o Google: recebemos seu nome, e-mail e foto de perfil. Não recebemos sua senha do Google, nem acesso a e-mails, contatos ou arquivos.</li>
      </ul>
      <p>Não recebemos dados de cartão: o pagamento é feito direto com a loja.</p>

      <h2>Para que usamos</h2>
      <p>Para fazer e entregar o seu pedido, falar com você sobre ele e preencher seus dados na próxima compra. Não vendemos dados nem os usamos para anúncios.</p>

      <h2>Quem mais recebe</h2>
      <ul>
        <li>A loja onde você pede.</li>
        <li>As empresas que hospedam o site e o banco de dados (Cloudflare e Supabase; o banco fica em São Paulo).</li>
        <li>Google, se você escolher entrar com ele.</li>
        <li>WhatsApp, se você tocar no botão para avisar a loja.</li>
      </ul>

      <h2>Cookies e seu aparelho</h2>
      <p>Usamos cookies para manter você na conta (até 90 dias) e lembrar o tema claro ou escuro. A sacola fica guardada no seu próprio aparelho. Não há cookies de publicidade.</p>

      <h2>Seus direitos</h2>
      <p>Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir para ver, corrigir ou apagar seus dados. O endereço você mesmo edita em “Minha conta”. Para o resto, fale com a loja onde fez o cadastro. Os registros de pedidos já feitos podem ser mantidos quando a lei exigir.</p>
    </main>
  );
}
