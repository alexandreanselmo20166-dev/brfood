/** Preços da assinatura por loja, em centavos. A cobrança ainda é feita fora do site. */
export const PLANS = [
  { name: "Mensal", months: 1, cents: 5990 },
  { name: "6 meses", months: 6, cents: 29990 },
  { name: "12 meses", months: 12, cents: 49990 },
] as const;

type Plan = (typeof PLANS)[number];

export const monthly = (plan: Plan) => Math.round(plan.cents / plan.months);
/** Quanto se economiza em relação a pagar mês a mês pelo mesmo tempo. */
export const savings = (plan: Plan) => PLANS[0].cents * plan.months - plan.cents;
