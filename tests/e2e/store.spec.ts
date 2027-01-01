import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("cliente monta o pedido e ele continua após recarregar", async ({ page }) => {
  await page.goto("/loja/demonstracao");
  await page.getByRole("button", { name: "Escolher Margherita" }).click();
  await page.getByRole("button", { name: /^Adicionar/ }).click();
  await expect(page.getByRole("alert")).toContainText("Tamanho");
  await page.getByLabel("Grande").check();
  await page.getByRole("button", { name: /^Adicionar/ }).click();
  await page.getByRole("button", { name: "Mais um: Margherita" }).click();
  await page.reload();
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.getByRole("link", { name: /Ver pedido/ })).toContainText("122,00");
  await page.locator("#carrinho").scrollIntoViewIfNeeded();
  await expect(page.getByRole("link", { name: /Ver pedido/ })).toHaveCount(0);
});

test("a loja abre clara e o botão de tema escurece", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/loja/demonstracao");
  const shop = page.locator(".store-page");
  await expect(shop).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Trocar tema" }).click();
  await expect(shop).toHaveCSS("background-color", "rgb(20, 17, 16)");
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`página da loja sem violações de acessibilidade detectáveis (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/loja/demonstracao");
    if (colorScheme === "dark") await page.getByRole("button", { name: "Trocar tema" }).click();
    const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
    await page.getByRole("button", { name: "Escolher Margherita" }).click();
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  });
}
