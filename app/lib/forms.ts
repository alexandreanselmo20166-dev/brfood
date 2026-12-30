/** Leitura e validação dos campos do painel. O banco repete as regras como última barreira. */
export class FormError extends Error {}

export function text(form: FormData, name: string, label: string, max: number, required = true): string {
  const value = String(form.get(name) ?? "").trim();
  if (required && !value) throw new FormError(`Preencha o campo “${label}”.`);
  if (value.length > max) throw new FormError(`“${label}” aceita até ${max} caracteres.`);
  return value;
}

export function integer(form: FormData, name: string, label: string, min: number, max: number): number {
  const raw = String(form.get(name) ?? "").trim();
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) throw new FormError(`“${label}” vai de ${min} a ${max}.`);
  return value;
}

/** "49,90", "1.200,00" ou "5" viram centavos, sem conta com número quebrado. */
export function parseMoney(raw: string): number | null {
  const match = /^(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:[,.](\d{1,2}))?$/.exec(raw.trim());
  if (!match) return null;
  const cents = Number((match[1] ?? "").replaceAll(".", "")) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents <= 10_000_000 ? cents : null;
}

export function money(form: FormData, name: string, label: string): number {
  const cents = parseMoney(String(form.get(name) ?? ""));
  if (cents === null) throw new FormError(`Escreva “${label}” como 49,90.`);
  return cents;
}

export const moneyInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export function slugify(name: string): string {
  return name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
}
