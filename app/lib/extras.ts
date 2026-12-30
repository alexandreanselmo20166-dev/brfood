import { FormError, parseMoney } from "./forms";

/** Linhas "adicional + valor" do formulário. Linhas em branco são ignoradas; valor vazio é grátis. */
export function readExtras(form: FormData): { name: string; cents: number }[] {
  const prices = form.getAll("adicional_preco").map(String);
  const extras = form.getAll("adicional_nome").map(String).flatMap((raw, i) => {
    const name = raw.trim();
    const price = (prices[i] ?? "").trim();
    if (!name && !price) return [];
    if (!name) throw new FormError("Dê um nome a cada adicional.");
    if (name.length > 60) throw new FormError("O nome do adicional aceita até 60 caracteres.");
    const cents = price ? parseMoney(price) : 0;
    if (cents === null) throw new FormError(`Escreva o valor de “${name}” como 3,50.`);
    return [{ name, cents }];
  });
  if (extras.length > 20) throw new FormError("São até 20 adicionais por produto.");
  return extras;
}
