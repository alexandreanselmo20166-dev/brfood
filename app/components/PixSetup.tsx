import { Form, useSearchParams } from "react-router";

/** Cada loja liga a própria conta do Mercado Pago; o dinheiro não passa pela plataforma. */
export function PixSetup({ connected }: { connected: boolean }) {
  const [query] = useSearchParams();
  const back = query.get("mp");
  return (
    <section className="pix-setup" aria-labelledby="pix-titulo">
      <h2 id="pix-titulo">Pix automático</h2>
      {back === "erro" && <p className="error" role="alert">Não foi possível conectar. Tente de novo.</p>}
      {connected ? (
        <>
          <p><strong>Conectado ao Mercado Pago.</strong> O pedido com Pix só chega depois de pago, e o valor cai direto na sua conta. Se você recusar um pedido pago, o valor é devolvido ao cliente.</p>
          <Form method="post" preventScrollReset onSubmit={(e) => { if (!confirm("Desconectar o Mercado Pago? O Pix volta a ser conferido à mão.")) e.preventDefault(); }}>
            <button className="link-button" name="intent" value="desconectar-mp">Desconectar</button>
          </Form>
        </>
      ) : (
        <>
          <p>Receba o Pix sem conferir extrato. Você entra com a sua conta do Mercado Pago, e o dinheiro cai direto nela. O Mercado Pago cobra uma taxa por venda; confira o valor na sua conta.</p>
          <Form method="post" reloadDocument><button className="pill strong" name="intent" value="conectar-mp">Conectar Mercado Pago</button></Form>
        </>
      )}
    </section>
  );
}
