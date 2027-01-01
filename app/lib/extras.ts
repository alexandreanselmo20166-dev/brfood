import { FormError, parseMoney } from "./forms";

export type Row = { name: string; cents: number };

/** Linhas "nome + valor" do formulário. Linhas em branco são ignoradas. */
function readRows(form: FormData, field: "adicional" | "tamanho", label: string, emptyPrice: number | null): Row[] {
  const prices = form.getAll(`${field}_preco`).map(String);
  const rows = form.getAll(`${field}_nome`).map(String).flatMap((raw, i) => {
    const name = raw.trim();
    const price = (prices[i] ?? "").trim();
    if (!name && !price) return [];
    if (!name) throw new FormError(`Dê um nome a cada ${label}.`);
    if (name.length > 60) throw new FormError(`O nome do ${label} aceita até 60 caracteres.`);
    const cents = price ? parseMoney(price) : emptyPrice;
    if (cents === null) throw new FormError(`Escreva o valor de “${name}” como 3,50.`);
    return [{ name, cents }];
  });
  if (rows.length > 20) throw new FormError(`São até 20 de cada ${label} por produto.`);
  return rows;
}

/** Adicional sem valor é grátis. */
export const readExtras = (form: FormData) => readRows(form, "adicional", "adicional", 0);

/** Todo tamanho precisa de preço: é o valor final do produto naquele tamanho. */
export function readSizes(form: FormData): Row[] {
  const sizes = readRows(form, "tamanho", "tamanho", null);
  if (sizes.some((s) => s.cents === 0)) throw new FormError("Cada tamanho precisa de um valor maior que zero.");
  return sizes;
}

/** "cebola, tomate" vira lista, sem repetidos. */
export function readIngredients(form: FormData): string[] {
  const names = String(form.get("ingredientes") ?? "").split(/[,;\n]/).map((n) => n.trim()).filter(Boolean);
  const unique = [...new Set(names)];
  if (unique.length > 30) throw new FormError("São até 30 ingredientes por produto.");
  if (unique.some((n) => n.length > 40)) throw new FormError("Cada ingrediente aceita até 40 caracteres. Separe com vírgula.");
  return unique;
}
