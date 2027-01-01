import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const TITLE = "O delivery com o nome da sua loja";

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

test("leva à loja de exemplo e ao painel", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Entrar no painel" })).toHaveAttribute("href", "/entrar");
  await page.getByRole("link", { name: "Ver loja de exemplo" }).first().click();
  await expect(page).toHaveURL(/\/loja\/demonstracao$/);
});

test("os planos abrem pelo início, com os preços", async ({ page }) => {
  await page.goto("/");
  // O convite para os planos vem só depois da apresentação do produto.
  await expect(page.getByRole("link", { name: "Conheça nossos planos" })).toHaveCount(1);
  await page.getByRole("link", { name: "Conheça nossos planos" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nossos planos" })).toBeVisible();
  for (const price of ["59,90", "299,90", "499,90"]) await expect(page.getByText(price, { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Quero este plano" })).toHaveCount(3);
  await expect(page.getByRole("link", { name: "Chamar no WhatsApp" })).toHaveAttribute("href", /wa\.me\/5541984948261\?text=/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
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
