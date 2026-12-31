import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Precisa do Supabase local: rode "npm run test:e2e:painel".
const email = process.env.PANEL_EMAIL ?? "";
const password = process.env.PANEL_PASSWORD ?? "";
test.skip(!email, "sem Supabase local");

async function accessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}

test("lojista cria a loja e o cardápio, e o cliente vê pelo link", async ({ page, browser, request }) => {
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/entrar$/);
  await accessible(page);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("errada-123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert")).toContainText("não conferem");
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();

  const name = `Marmitaria Teste ${Date.now()}`;
  await page.getByLabel("Nome da loja").fill(name);
  await page.getByRole("button", { name: "Criar loja" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const panelUrl = page.url();
  const link = `/loja/${panelUrl.split("/").pop()}`;
  expect((await request.get(link)).status()).toBe(404); // rascunho não é público

  // Logo e capa da loja, enviados pelo painel.
  const picture = { name: "foto.png", mimeType: "image/png", buffer: await page.screenshot() };
  for (const [field, button] of [["Logo da loja", "Salvar logo"], ["Capa (fundo do topo)", "Salvar capa"]] as const) {
    await page.getByLabel(field).setInputFiles(picture);
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("button", { name: button.replace("Salvar", "Remover") })).toBeVisible();
  }

  await page.getByLabel("Nova categoria").fill("Marmitas");
  await page.getByRole("button", { name: "Criar categoria" }).click();
  await page.getByLabel("Nome do produto").fill("Marmita do dia");
  await page.getByLabel("Preço", { exact: true }).fill("abc");
  await page.getByRole("button", { name: "Adicionar produto" }).click();
  await expect(page.getByRole("alert")).toContainText("49,90");
  await page.getByLabel("Preço", { exact: true }).fill("0");
  await page.getByLabel("Foto do produto (opcional)").setInputFiles(picture);
  await page.getByLabel("Adicional 1", { exact: true }).fill("Ovo frito");
  await page.getByLabel("Valor do adicional 1").fill("3,00");
  await page.getByRole("button", { name: "Adicionar produto" }).click();
  await accessible(page);

  // A miniatura não pode cobrir o nome do produto.
  const art = await page.locator(".products .art").boundingBox();
  const title = await page.locator(".products .cover").boundingBox();
  expect((art?.x ?? 0) + (art?.width ?? 0)).toBeLessThanOrEqual(title?.x ?? 0);
  await page.getByRole("link", { name: "Marmita do dia" }).click();
  await page.getByLabel("Tamanho 1", { exact: true }).fill("Média");
  await page.getByLabel("Valor do tamanho 1").fill("22,50");
  await page.getByRole("button", { name: "Salvar tamanhos" }).click();
  await expect(page.getByLabel("Média", { exact: true })).toHaveValue("22,50");
  await expect(page.getByLabel("Tamanho 1", { exact: true })).toHaveValue("");
  await page.goto(panelUrl);
  await page.getByRole("button", { name: "Publicar loja" }).click();
  await expect(page.getByRole("button", { name: "Copiar link" })).toBeVisible();

  const customer = await (await browser.newContext()).newPage();
  await customer.goto(link);
  await expect(customer.getByText("a partir de R$ 22,50")).toBeVisible();

  await page.getByLabel("WhatsApp que recebe os pedidos").fill("11 99999-0000");
  await page.getByRole("button", { name: "Salvar dados" }).click();
  await page.getByLabel("Até quantos km").fill("2");
  await page.getByLabel("Taxa").fill("5,00");
  await page.getByRole("button", { name: "Salvar taxa" }).click();
  await expect(page.getByText("Até 2 km: R$ 5,00")).toBeVisible();

  await customer.reload();
  for (const image of [customer.getByAltText(/^Logo de/), customer.locator("img.mural"), customer.locator("img.art-photo")]) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  }
  await customer.getByRole("button", { name: "Escolher Marmita do dia" }).click();
  await customer.getByLabel("Média").check();
  await customer.getByLabel(/Ovo frito/).check();
  await customer.getByRole("button", { name: /^Adicionar/ }).click();
  await customer.getByLabel("Endereço").fill("Rua das Flores, 10, Centro");
  await customer.getByLabel("Seu nome").fill("Cliente Teste");
  await customer.getByLabel("Telefone com DDD").fill(`11 9${String(Date.now()).slice(-8)}`);
  await accessible(customer);
  await customer.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(customer.getByRole("status").filter({ hasText: "enviado" })).toContainText("30,50");
  await expect(customer.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", /wa\.me\/5511999990000\?text=/);

  // Produto vendido por tamanho: cada um com o seu preço final.
  await page.getByText("+ Adicionar produto em Marmitas").click();
  await page.getByLabel("Nome do produto").fill("Açaí especial");
  await page.getByLabel("Tamanho 1", { exact: true }).fill("300 ml");
  await page.getByLabel("Valor do tamanho 1").fill("14,00");
  await page.getByLabel("Tamanho 2", { exact: true }).fill("500 ml");
  await page.getByLabel("Valor do tamanho 2").fill("19,00");
  await page.getByRole("button", { name: "Adicionar produto" }).click();
  await page.getByRole("link", { name: "Açaí especial" }).click();
  await page.getByLabel("500 ml", { exact: true }).fill("21,00");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST"),
    page.getByRole("button", { name: "Salvar valor: 500 ml" }).click(),
  ]);
  await expect(page.getByLabel("500 ml", { exact: true })).toHaveValue("21,00");

  await customer.reload();
  await customer.getByRole("button", { name: "Escolher Açaí especial" }).click();
  await expect(customer.getByRole("dialog")).not.toContainText("+ R$ 21,00");
  await customer.getByLabel("500 ml").check();
  await expect(customer.getByRole("button", { name: /^Adicionar/ })).toContainText("21,00");
  await customer.getByRole("button", { name: "Voltar" }).click();

  // Excluir os tamanhos devolve um preço ao produto, que não passa a sair de graça.
  await page.getByLabel("500 ml", { exact: true }).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Excluir 500 ml" }).click();
  await expect(page.getByLabel("500 ml", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Excluir 300 ml" }).click();
  await expect(page.getByLabel("Preço", { exact: true })).toHaveValue("14,00");
  await page.goto(panelUrl);

  // Cores e letras: arrasta na paleta, ajusta o tamanho e confere na página do cliente.
  const area = page.getByRole("slider", { name: "Tom de Cor da loja" });
  await area.scrollIntoViewIfNeeded();
  const box = (await area.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  const code = page.getByRole("group", { name: "Cor da loja" }).getByLabel("Código");
  const before = await code.inputValue();
  await page.mouse.click(box.x + box.width * 0.9, box.y + box.height * 0.6);
  await expect(code).not.toHaveValue(before);
  await code.fill("#5b1f6e");
  await page.getByLabel("Escolher a cor das letras do topo").check();
  await page.getByRole("group", { name: "Cor das letras do topo" }).getByLabel("Código").fill("#ffc21a");
  await page.getByLabel("Escolher a cor das letras do cardápio").check();
  await page.getByLabel(/Tamanho dos títulos/).fill("120");
  await page.getByLabel(/Tamanho dos textos/).fill("110");
  await accessible(page);
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST"),
    page.getByRole("button", { name: "Salvar cores e letras" }).click(),
  ]);
  await area.scrollIntoViewIfNeeded();
  await expect(page.getByRole('slider', { name: 'Matiz de Cor da loja' })).toHaveCSS('background-image', /linear-gradient/);
  await customer.reload();
  await expect(customer.locator(".store-hero")).toHaveCSS("color", "rgb(255, 194, 26)");
  await expect(customer.locator(".store-hero")).toHaveCSS("background-color", "rgb(91, 31, 110)");
  const size = () => customer.locator(".dish h3").first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(await size()).toBeGreaterThan(36); // destaque a 100% fica em torno de 32px


  await page.getByRole("link", { name: "Ver pedidos" }).click();
  await expect(page.getByText("1x Marmita do dia (Média, Ovo frito)")).toBeVisible();
  await accessible(page);
  await page.getByRole("button", { name: "Aceitar" }).click();
  await expect(page.getByRole("heading", { name: /: Aceito$/ })).toBeVisible();
  await page.goto(panelUrl);

  await page.getByRole("button", { name: "Marcar como esgotado: Marmita do dia" }).click();
  await expect(page.getByRole("button", { name: "Voltar a vender: Marmita do dia" })).toBeVisible();
  await customer.reload();
  await expect(customer.getByRole("button", { name: "Escolher Marmita do dia" })).toBeDisabled();

  // Formulário vindo de outro site é recusado.
  const forged = await page.request.post(panelUrl, { form: { intent: "publicar" }, headers: { Origin: "https://outro.example" } });
  expect(forged.status()).toBeGreaterThanOrEqual(400);

  await page.goto("/painel");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
});
