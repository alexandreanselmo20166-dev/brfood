import { today } from "./central";

export type Report = {
  orders: number; total: number; fees: number; deliveries: number; expenses: number; new_customers: number;
  days: { day: string; total: number }[];
  payments: { method: string; orders: number; total: number }[];
  products: { name: string; quantity: number }[];
};

export const PERIODS = { hoje: "Hoje", "7dias": "7 dias", mes: "Este mês", anterior: "Mês passado" } as const;
export type Period = keyof typeof PERIODS;
export type Range = { from: string; to: string };

const iso = (date: Date) => date.toISOString().slice(0, 10);
const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const shift = (day: string, days: number) => iso(new Date(utc(day).getTime() + days * 86_400_000));

/** Primeiro e último dia de um mês "AAAA-MM". */
export function monthRange(month: string): Range {
  const [year = 0, number = 1] = month.split("-").map(Number);
  return { from: `${month}-01`, to: iso(new Date(Date.UTC(year, number, 0))) };
}

/** O período pedido e o anterior do mesmo tamanho, para comparar. */
export function periodRange(period: Period, day = today()): { current: Range; previous: Range } {
  if (period === "mes") {
    const last = monthRange(shift(`${day.slice(0, 7)}-01`, -1).slice(0, 7));
    // Mês em andamento compara com os mesmos dias do mês anterior.
    const sameDay = `${last.from.slice(0, 7)}-${day.slice(8)}`;
    return { current: { from: `${day.slice(0, 7)}-01`, to: day }, previous: { from: last.from, to: sameDay < last.to ? sameDay : last.to } };
  }
  if (period === "anterior") {
    const current = monthRange(shift(`${day.slice(0, 7)}-01`, -1).slice(0, 7));
    return { current, previous: monthRange(shift(current.from, -1).slice(0, 7)) };
  }
  const size = period === "hoje" ? 1 : 7;
  const from = shift(day, 1 - size);
  return { current: { from, to: day }, previous: { from: shift(from, -size), to: shift(from, -1) } };
}

/** "+12%" em relação ao período anterior; null quando não há base de comparação. */
export function change(now: number, before: number): string | null {
  if (!before) return null;
  const percent = Math.round(((now - before) / before) * 100);
  return `${percent > 0 ? "+" : ""}${percent}%`;
}
