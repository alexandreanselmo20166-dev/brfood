import { parseAddress } from "../lib/address";

export function AddressFields({ value }: { value?: string | null }) {
  const saved = parseAddress(value);
  return (
    <>
      {/* Endereço antigo, em texto solto, entra no campo da rua para a pessoa completar. */}
      <label>Rua<input name="rua" required maxLength={120} autoComplete="address-line1" defaultValue={saved?.street ?? value ?? ""} /></label>
      <label>Número<input name="numero" required maxLength={10} placeholder="123 ou s/n" defaultValue={saved?.number} /></label>
      <label>Complemento (opcional)<input name="complemento" maxLength={60} autoComplete="address-line2" placeholder="Casa 2, apto 31, bloco B" defaultValue={saved?.complement} /></label>
      <label>Ponto de referência<input name="referencia" required maxLength={90} placeholder="Perto da padaria, portão azul" defaultValue={saved?.reference} /></label>
    </>
  );
}
