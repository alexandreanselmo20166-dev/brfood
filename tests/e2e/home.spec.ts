import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const TITLE = "Bom apetite começa perto de casa";

test("home é renderizada no servidor, em pt-BR e com cabeçalhos de segurança", async ({ page, request }) => {
  const response = await request.get("/");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(await response.text()).toContain(TITLE);

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITLE);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  expect(errors).toEqual([]);
});

test("filtra por categoria e por busca, com estado vazio", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Pizza", exact: true }).click();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(["Forno Exemplo"]);
  await page.getByRole("searchbox").fill("sushi");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByText("Nenhuma loja com “sushi”")).toBeVisible();
});

test("o tema escolhido vale já na resposta do servidor", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("button", { name: "Trocar tema" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const response = await page.reload();
  expect(await response?.text()).toContain('data-theme="dark"');
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`sem violações de acessibilidade detectáveis (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations).toEqual([]);
  });
}

test("rota inexistente responde 404", async ({ page }) => {
  const response = await page.goto("/nao-existe");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Página não encontrada");
});

test("cabe na largura de um celular pequeno, sem rolagem lateral", async ({ page }) => {
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("a política de privacidade abre pelo início e é acessível", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Política de privacidade" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Política de privacidade" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
