import { useEffect, useState } from "react";

type Props = { slug: string; number: number; chave: string; code: string; qr: string | null; onPaid: () => void };

/** QR Code e "copia e cola". A tela confirma sozinha quando o pagamento cai. */
export function PixPayment({ slug, number, chave, code, qr, onPaid }: Props) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => {
      void fetch(`/loja/${slug}/pix?numero=${number}&chave=${chave}`)
        .then((r) => r.json() as Promise<{ paid: boolean }>)
        .then((r) => { if (r.paid) onPaid(); })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [slug, number, chave, onPaid]);
  return (
    <div className="pix">
      <p><strong>Pague o Pix para o pedido ir para a loja.</strong> O código vale por 30 minutos. Não feche esta página até confirmar.</p>
      {qr && <img className="pix-qr" src={`data:image/png;base64,${qr}`} alt="QR Code do Pix" width={220} height={220} />}
      <label>Pix copia e cola<textarea readOnly rows={3} value={code} onFocus={(e) => e.currentTarget.select()} /></label>
      <button type="button" className="solid" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true))}>
        {copied ? "Código copiado" : "Copiar código"}
      </button>
      <p className="note">Aguardando o pagamento.</p>
    </div>
  );
}
