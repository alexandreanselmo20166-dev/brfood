export type Theme = "light" | "dark";

/** Lê o tema escolhido no cookie. Sem cookie, vale a preferência do aparelho. */
export function themeFromCookie(header: string | null): Theme | undefined {
  return /(?:^|;\s*)tema=(light|dark)(?:;|$)/.exec(header ?? "")?.[1] as Theme | undefined;
}

/** Cor de texto (clara ou escura) com mais contraste sobre a cor escolhida pela loja. */
export function textOn(hex: string): "#fbfcff" | "#000000" {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (1.011 / (luminance + 0.05)) >= (luminance + 0.05) / 0.05 ? "#fbfcff" : "#000000";
}
