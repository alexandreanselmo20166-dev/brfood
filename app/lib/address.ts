/** Endereço em partes. É guardado como um texto só, neste formato, e lido de volta para editar. */
export type Address = { street: string; number: string; complement: string; reference: string };

export function formatAddress({ street, number, complement, reference }: Address): string {
  return `${street}, nº ${number}${complement ? `, ${complement}` : ""}. Ref.: ${reference}`;
}

/** null = endereço antigo ou incompleto, que precisa ser preenchido de novo. */
export function parseAddress(text: string | null | undefined): Address | null {
  const found = /^(.+?), nº ([^,]+?)(?:, (.+?))?\. Ref\.: (.+)$/.exec(text ?? "");
  if (!found) return null;
  const [, street = "", number = "", complement = "", reference = ""] = found;
  return { street, number, complement, reference };
}

/** Lê os campos do formulário. null se faltar rua, número ou ponto de referência. */
export function readAddress(form: FormData): string | null {
  const field = (name: string, max: number) => String(form.get(name) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  // Sem vírgula no número e sem "Ref.:" no complemento, para a leitura de volta não se confundir.
  const address = {
    street: field("rua", 120), number: field("numero", 10).replace(/,/g, ""),
    complement: field("complemento", 60).replace(/Ref\.:/gi, ""), reference: field("referencia", 90),
  };
  return address.street && address.number && address.reference ? formatAddress(address) : null;
}
