/** Só a produção é indexada; preview e desenvolvimento ficam fora dos buscadores. */
export function robotsTxt(appEnv: string): string {
  return `User-agent: *\n${appEnv === "production" ? "Allow: /" : "Disallow: /"}\n`;
}
