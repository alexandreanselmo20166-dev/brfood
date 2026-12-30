export type Theme = "light" | "dark";

/** Lê o tema escolhido no cookie. Sem cookie, vale a preferência do aparelho. */
export function themeFromCookie(header: string | null): Theme | undefined {
  return /(?:^|;\s*)tema=(light|dark)(?:;|$)/.exec(header ?? "")?.[1] as Theme | undefined;
}
