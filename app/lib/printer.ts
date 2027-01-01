import { formatBRL } from "./demo-stores";

/** Configuração da impressora. É de cada aparelho, por isso fica guardada nele e não no banco. */
export type PrinterSettings = { mode: "sistema" | "usb" | "bluetooth"; paper: "58" | "80"; auto: boolean; copies: 1 | 2 };
export const DEFAULT_PRINTER: PrinterSettings = { mode: "sistema", paper: "80", auto: true, copies: 1 };
const KEY = "impressora";

export function parsePrinter(raw: string | null): PrinterSettings {
  try {
    const saved = JSON.parse(raw ?? "{}") as Partial<PrinterSettings>;
    return {
      mode: saved.mode === "usb" || saved.mode === "bluetooth" ? saved.mode : "sistema",
      paper: saved.paper === "58" ? "58" : "80",
      auto: saved.auto !== false,
      copies: saved.copies === 2 ? 2 : 1,
    };
  } catch {
    return DEFAULT_PRINTER;
  }
}
export const loadPrinter = () => parsePrinter(localStorage.getItem(KEY));
export const savePrinter = (settings: PrinterSettings) => localStorage.setItem(KEY, JSON.stringify(settings));

export type ReceiptOrder = {
  number: number; date: string; payment: string; subtotalCents: number; feeCents: number; totalCents: number;
  name: string; phone: string; address: string | null; notes: string | null;
  items: { id: string; quantity: number; name: string; options: string[]; notes: string | null }[];
};

export const TEST_ORDER: ReceiptOrder = {
  number: 0, date: "Teste de impressão", payment: "Pix para a loja", subtotalCents: 2500, feeCents: 500, totalCents: 3000,
  name: "Cliente de teste", phone: "(00) 00000-0000", address: "Rua do Teste, nº 10. Acentuação: ção, é, ã", notes: null,
  items: [{ id: "t", quantity: 1, name: "Açaí 500 ml", options: ["Granola"], notes: "Sem banana" }],
};

// As páginas de acentos variam entre impressoras térmicas: sem acento sai certo em todas.
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\u00a0/g, " ").replace(/º/g, "o").replace(/[^\x20-\x7e\n]/g, "");

function wrap(text: string, width: number): string[] {
  const lines = [""];
  for (const word of plain(text).split(/\s+/).filter(Boolean)) {
    let rest = word;
    const last = lines.length - 1;
    if (lines[last] && `${lines[last]} ${rest}`.length <= width) { lines[last] += ` ${rest}`; continue; }
    if (lines[last]) lines.push("");
    while (rest.length > width) { lines[lines.length - 1] = rest.slice(0, width); lines.push(""); rest = rest.slice(width); }
    lines[lines.length - 1] = rest;
  }
  return lines;
}

/** Cupom em comandos ESC/POS, o idioma da maioria das impressoras térmicas. */
export function escpos(store: string, order: ReceiptOrder, paper: "58" | "80"): Uint8Array {
  const width = paper === "58" ? 32 : 48;
  const out: number[] = [];
  const raw = (...bytes: number[]) => { out.push(...bytes); };
  const line = (text = "") => { for (const char of `${text}\n`) out.push(char.charCodeAt(0)); };
  const text = (value: string, indent = "") => wrap(value, width - indent.length).forEach((part) => line(indent + part));
  const row = (left: string, right: string) => line(plain(left).padEnd(width - plain(right).length) + plain(right));
  const bold = (on: boolean) => raw(0x1b, 0x45, on ? 1 : 0);
  const center = (on: boolean) => raw(0x1b, 0x61, on ? 1 : 0);
  const rule = () => line("-".repeat(width));

  raw(0x1b, 0x40); // reinicia a impressora
  center(true); bold(true); text(store); text(order.number ? `Pedido no ${order.number}` : "TESTE"); bold(false); text(order.date); center(false);
  rule();
  for (const item of order.items) {
    bold(true); text(`${item.quantity}x ${item.name}`); bold(false);
    item.options.forEach((option) => text(option, "  "));
    if (item.notes) { bold(true); text(`* ${item.notes}`); bold(false); }
  }
  rule();
  row("Produtos", formatBRL(order.subtotalCents));
  row("Entrega", formatBRL(order.feeCents));
  bold(true); row("TOTAL", formatBRL(order.totalCents)); bold(false);
  text(order.payment);
  rule();
  bold(true); text(order.name); bold(false);
  text(order.phone);
  text(order.address ?? "Vai retirar na loja");
  if (order.notes) { bold(true); text(`Obs.: ${order.notes}`); bold(false); }
  rule();
  center(true); text("Nao e documento fiscal"); center(false);
  line(); line(); line();
  raw(0x1d, 0x56, 0x42, 0x00); // corta o papel, se a impressora tiver guilhotina
  return new Uint8Array(out);
}
