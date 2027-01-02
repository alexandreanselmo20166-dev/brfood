// Etapas do pedido, na visão do cliente e da loja.
export type Step = { status: string; label: string; doing: string; icon: string };

const STEPS: Step[] = [
  { status: "recebido", label: "Enviado", doing: "Esperando a loja aprovar", icon: "🧾" },
  { status: "aceito", label: "Aprovado", doing: "A loja aprovou o seu pedido", icon: "👍" },
  { status: "em_preparo", label: "Em preparo", doing: "Estamos preparando", icon: "🍳" },
  { status: "pronto", label: "Pronto", doing: "Pedido pronto", icon: "🛍️" },
  { status: "saiu_para_entrega", label: "A caminho", doing: "Saiu para entrega", icon: "🛵" },
  { status: "entregue", label: "Entregue", doing: "Pedido entregue. Bom apetite!", icon: "🎉" },
];
const PICKUP: Partial<Record<string, Partial<Step>>> = {
  pronto: { doing: "Pode vir retirar" },
  entregue: { label: "Retirado", doing: "Pedido retirado. Bom apetite!" },
};

/** Quem retira na loja não passa pela etapa de entrega. */
export function stepsFor(delivery: boolean): Step[] {
  if (delivery) return STEPS;
  return STEPS.filter((s) => s.status !== "saiu_para_entrega").map((s) => ({ ...s, ...PICKUP[s.status] }));
}
export const isStopped = (status: string) => status === "recusado" || status === "cancelado" || status === "expirado";
export const isFinal = (status: string) => status === "entregue" || isStopped(status);

/** Motivos que a loja escolhe ao recusar ou cancelar; o cliente lê o mesmo texto. */
export const CANCEL_REASONS = [
  "Um item do pedido está em falta",
  "A loja está fechando",
  "Muitos pedidos no momento",
  "Não entregamos nesse endereço",
  "Não conseguimos falar com você",
  "Pagamento não confirmado",
  "Você pediu o cancelamento",
];
export const OTHER_REASON = "Outro motivo";
