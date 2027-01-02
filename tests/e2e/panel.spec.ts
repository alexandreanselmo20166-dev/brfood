import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Precisa do Supabase local: rode "npm run test:e2e:painel".
const email = process.env.PANEL_EMAIL ?? "";
const password = process.env.PANEL_PASSWORD ?? "";
test.skip(!email, "sem Supabase local");

async function accessible(page: Page) {
  // Espera as animações de entrada: no meio delas o texto ainda está transparente.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}

test("quem tem conta sem aprovação não abre o painel", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(process.env.PANEL_OUTSIDER ?? "");
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert")).toContainText("ainda não foi aprovado");
  await accessible(page);
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/entrar/);
});

test("lojista cria a loja e o cardápio, e o cliente vê pelo link", async ({ page, browser, request }) => {
  test.setTimeout(90_000);
  await page.route("https://servicodados.ibge.gov.br/**", (route) => route.fulfill({ json: [{ nome: "Itu" }] }));
  await page.route("https://overpass-api.de/**", (route) => route.fulfill({ json: { elements: ["Centro", "Vila Nova", "São Luiz"].map((name) => ({ tags: { name } })) } }));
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
  const sheet = page.getByRole("dialog");
  await page.getByRole("button", { name: "Nova loja" }).click();
  await sheet.getByLabel("Nome da loja").fill(name);
  await sheet.getByRole("button", { name: "Criar loja" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const panelUrl = page.url();
  const link = `/loja/${panelUrl.split("/").pop()}`;
  expect((await request.get(link)).status()).toBe(404); // rascunho não é público

  // Logo e capa: toca na imagem, escolhe o arquivo e salva.
  const picture = { name: "foto.png", mimeType: "image/png", buffer: await page.screenshot() };
  for (const [open, field, button] of [["Colocar logo", "Logo da loja", "Salvar logo"], ["Trocar capa", "Capa (fundo do topo)", "Salvar capa"]] as const) {
    await page.getByRole("button", { name: open }).click();
    await sheet.getByLabel(field).setInputFiles(picture);
    // Recorte: zoom, posição, formato (na logo) e prévia de como fica.
    const crop = sheet.getByRole("img", { name: /Recorte da imagem/ });
    await expect(crop).toBeVisible();
    await sheet.getByLabel("Zoom").fill("2");
    await crop.press("ArrowLeft");
    if (button === "Salvar logo") {
      await sheet.getByLabel("Redondo").check();
      await expect(crop).toHaveAttribute("data-shape", "redondo");
    }
    await expect(sheet.getByRole("img", { name: button === "Salvar logo" ? "Prévia da logo" : "Prévia no celular" })).toBeVisible();
    await accessible(page);
    await sheet.getByRole("button", { name: button }).click();
    await expect(sheet).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "Trocar logo" })).toBeVisible();
  await expect(page.locator(".logo-slot img")).toHaveAttribute("src", /\.webp\?forma=redondo$/);

  await page.getByRole("button", { name: "Nova categoria" }).click();
  await sheet.getByLabel("Nome da categoria").fill("Marmitas");
  await sheet.getByRole("button", { name: "Criar categoria" }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "Novo produto em Marmitas" }).click();
  await sheet.getByLabel("Nome do produto").fill("Marmita do dia");
  await sheet.getByLabel("Ingredientes que o cliente pode tirar").fill("Cebola, Salada");
  await sheet.getByLabel("Preço", { exact: true }).fill("abc");
  await sheet.getByRole("button", { name: "Adicionar produto" }).click();
  await expect(sheet.getByRole("alert")).toContainText("49,90"); // com erro, a folha continua aberta
  await sheet.getByLabel("Preço", { exact: true }).fill("0");
  await sheet.getByLabel("Foto do produto (opcional)").setInputFiles(picture);
  await sheet.getByRole("button", { name: "Tem adicionais" }).click();
  await sheet.getByLabel("Adicional 1", { exact: true }).fill("Ovo frito");
  await sheet.getByLabel("Valor do adicional 1").fill("3,00");
  await accessible(page);
  await sheet.getByRole("button", { name: "Adicionar produto" }).click();
  await expect(sheet).toHaveCount(0);
  await accessible(page);

  await page.getByRole("link", { name: "Marmita do dia" }).click();
  await page.getByRole("button", { name: "Novo tamanho" }).click();
  await sheet.getByLabel("Tamanho 1", { exact: true }).fill("Média");
  await sheet.getByLabel("Valor do tamanho 1").fill("22,50");
  await sheet.getByRole("button", { name: "Salvar tamanhos" }).click();
  await expect(page.getByRole("button", { name: /Média.*22,50/ })).toBeVisible();
  await accessible(page);
  await page.goto(panelUrl);
  await page.getByRole("button", { name: "Publicar loja" }).click();
  await expect(page.getByRole("button", { name: "Copiar link" })).toBeVisible();

  const customer = await (await browser.newContext()).newPage();
  await customer.goto(link);
  await expect(customer.getByText("a partir de R$ 22,50")).toBeVisible();

  await page.getByRole("button", { name: /^WhatsApp/ }).click();
  await sheet.getByLabel("WhatsApp que recebe os pedidos").fill("11 99999-0000");
  await sheet.getByRole("button", { name: "Salvar dados" }).click();
  await expect(sheet).toHaveCount(0);
  // Taxa por bairro: informa a cidade, busca, marca e dá um preço.
  await page.getByRole("button", { name: "Adicionar bairros" }).click();
  await sheet.getByRole("button", { name: "Informar a cidade" }).click();
  await sheet.getByLabel("Estado").selectOption("SP");
  await sheet.getByLabel("Cidade").fill("Itu");
  await sheet.getByRole("button", { name: "Salvar dados" }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: "Adicionar bairros" }).click();
  await sheet.getByLabel("Filtrar bairros").fill("sao");
  await expect(sheet.getByLabel("Centro")).toBeHidden();
  await sheet.getByLabel("Filtrar bairros").fill("");
  await sheet.getByLabel("Centro").check();
  await sheet.getByLabel("São Luiz").check();
  await sheet.getByLabel("Taxa para os bairros escolhidos").fill("5,00");
  await accessible(page);
  await sheet.getByRole("button", { name: "Salvar 2 bairros" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("button", { name: /São Luiz.*5,00/ })).toBeVisible();

  // Pausar e voltar a receber pedidos com um toque.
  const receiving = page.getByRole("switch", { name: "Receber pedidos" });
  await receiving.click();
  await expect(receiving).toHaveAttribute("aria-checked", "false");
  await receiving.click();
  await expect(receiving).toHaveAttribute("aria-checked", "true");

  await customer.reload();
  // A capa é o fundo do topo inteiro, e não uma faixa à parte.
  const [hero, mural] = await Promise.all([customer.locator("header.store-hero").boundingBox(), customer.locator("img.mural").boundingBox()]);
  expect(mural?.height).toBeCloseTo(hero?.height ?? 0, 0);
  for (const image of [customer.getByAltText(/^Logo de/), customer.locator("img.mural"), customer.locator("img.art-photo")]) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  }
  await customer.getByRole("button", { name: "Escolher Marmita do dia" }).click();
  await customer.getByLabel("Média").check();
  await customer.getByLabel(/Ovo frito/).check();
  await customer.getByRole("button", { name: /^Adicionar/ }).click();
  await expect(customer.getByLabel("Distância até a loja")).toHaveCount(0);
  // Sem conta não dá para pedir: o fechamento leva ao cadastro ou ao Google.
  await expect(customer.getByRole("button", { name: "Enviar pedido" })).toHaveCount(0);
  await expect(customer.locator("#carrinho").getByRole("link", { name: "Continuar com Google" })).toBeVisible();
  await accessible(customer);
  await customer.getByRole("button", { name: "Cadastrar ou entrar com telefone" }).click();
  const first = customer.getByRole("dialog");
  await first.getByLabel("Seu nome").fill("Cliente Teste");
  await first.getByLabel("Telefone com DDD").fill(`11 9${String(Date.now()).slice(-8)}`);
  await first.getByLabel("E-mail").fill("cliente@teste.local");
  await first.getByLabel(/^Senha/).fill("segredo-123");
  await first.getByRole("button", { name: "Criar cadastro" }).click();
  await first.getByLabel("Bairro").selectOption("Centro");
  await first.getByLabel("Rua").fill("Rua das Flores");
  await first.getByLabel("Número").fill("10");
  await first.getByLabel("Ponto de referência").fill("Ao lado da praça");
  await first.getByRole("button", { name: "Salvar endereço" }).click();
  await expect(first).toHaveCount(0);
  await expect(customer.getByLabel("Seu nome")).toHaveValue("Cliente Teste");
  await accessible(customer);
  await customer.getByRole("button", { name: "Enviar pedido" }).click();
  // Depois de pedir, o cliente cai na tela de acompanhamento.
  await expect(customer.getByRole("heading", { name: "Esperando a loja aprovar" })).toBeVisible();
  await expect(customer.getByRole("region", { name: "Resumo do pedido" })).toContainText("30,50");
  await expect(customer.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", /wa\.me\/5511999990000\?text=/);
  await accessible(customer);
  await customer.getByRole("link", { name: "Voltar ao cardápio" }).click();
  await expect(customer.getByRole("navigation", { name: "Seus pedidos" })).toContainText("Pedido nº");

  // Produto vendido por tamanho: cada um com o seu preço final.
  await page.getByRole("button", { name: "Novo produto em Marmitas" }).click();
  await sheet.getByLabel("Nome do produto").fill("Açaí especial");
  await sheet.getByRole("button", { name: "Tem tamanhos" }).click();
  await sheet.getByLabel("Tamanho 1", { exact: true }).fill("300 ml");
  await sheet.getByLabel("Valor do tamanho 1").fill("14,00");
  await sheet.getByLabel("Tamanho 2", { exact: true }).fill("500 ml");
  await sheet.getByLabel("Valor do tamanho 2").fill("19,00");
  await sheet.getByRole("button", { name: "Adicionar produto" }).click();
  await expect(sheet).toHaveCount(0);
  await page.getByRole("link", { name: "Açaí especial" }).click();
  await page.getByRole("button", { name: /500 ml/ }).click();
  await sheet.getByLabel("Valor", { exact: true }).fill("21,00");
  await sheet.getByRole("button", { name: "Salvar valor" }).click();
  await expect(page.getByRole("button", { name: /500 ml.*21,00/ })).toBeVisible();

  await customer.reload();
  await customer.getByRole("button", { name: "Escolher Açaí especial" }).click();
  await expect(customer.getByRole("dialog")).not.toContainText("+ R$ 21,00");
  await customer.getByLabel("500 ml").check();
  await expect(customer.getByRole("button", { name: /^Adicionar/ })).toContainText("21,00");
  await customer.getByRole("button", { name: "Voltar" }).click();

  // Excluir os tamanhos devolve um preço ao produto, que não passa a sair de graça.
  for (const size of ["500 ml", "300 ml"]) {
    await page.getByRole("button", { name: new RegExp(size) }).click();
    await sheet.getByRole("button", { name: `Excluir ${size}` }).click();
    await expect(page.getByRole("button", { name: new RegExp(size) })).toHaveCount(0);
  }
  await expect(page.getByText("R$ 14,00")).toBeVisible();
  await page.goto(panelUrl);

  // Cores e letras: arrasta na paleta, ajusta o tamanho e confere na página do cliente.
  await page.getByRole("button", { name: "Cores e letras" }).click();
  const area = page.getByRole("slider", { name: "Tom de Cor da loja" });
  await area.scrollIntoViewIfNeeded();
  const box = (await area.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  const code = page.getByRole("group", { name: "Cor da loja" }).getByLabel("Código");
  const before = await code.inputValue();
  await page.mouse.click(box.x + box.width * 0.9, box.y + box.height * 0.6);
  await expect(code).not.toHaveValue(before);
  await code.fill("#5b1f6e");
  await page.getByRole("radio", { name: /Manuscrita/ }).check();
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
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".store-hero")).toHaveCSS("background-color", "rgb(91, 31, 110)");
  await customer.reload();
  await expect(customer.locator(".store-hero")).toHaveCSS("color", "rgb(255, 194, 26)");
  await expect(customer.locator(".store-hero h1")).toHaveCSS("font-family", /Pacifico/);
  await expect(customer.locator(".store-hero h1")).toHaveCSS("text-transform", "none");
  await expect(customer.locator(".store-hero")).toHaveCSS("background-color", "rgb(91, 31, 110)");
  const size = () => customer.locator(".dish h3").first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(await size()).toBeGreaterThan(24); // destaque a 100% tem 22px


  await customer.reload();
  await customer.getByRole("button", { name: "Minha conta (Cliente)" }).click();
  await customer.getByRole("dialog").getByRole("button", { name: "Sair da conta" }).click();
  await expect(customer.getByRole("button", { name: "Entrar ou cadastrar", exact: true })).toBeVisible();
  // Conta do cliente nesta loja: cria, sai e entra de novo.
  const phone = `11 8${String(Date.now()).slice(-8)}`;
  const account = customer.getByRole("dialog");
  await customer.getByRole("button", { name: "Entrar ou cadastrar", exact: true }).click();
  // O botão do Google leva ao Supabase, com o retorno para esta loja.
  const href = await account.getByRole("link", { name: "Continuar com Google" }).getAttribute("href");
  const start = await customer.request.get(href ?? "", { maxRedirects: 0 });
  expect(start.status()).toBe(302);
  expect(start.headers().location).toContain("/auth/v1/authorize?provider=google");
  await account.getByLabel("Seu nome").fill("Cliente Bairro");
  await account.getByLabel("Telefone com DDD").fill(phone);
  await account.getByLabel("E-mail").fill("bairro@teste.local");
  await account.getByLabel(/^Senha/).fill("segredo-123");
  await accessible(customer);
  await account.getByRole("button", { name: "Criar cadastro" }).click();
  // Logo depois de entrar, o endereço é obrigatório.
  await expect(account.getByRole("heading", { name: "Seu endereço de entrega" })).toBeVisible();
  await expect(account.getByRole("button", { name: "Fechar" })).toHaveCount(0);
  await customer.keyboard.press("Escape");
  await expect(account).toBeVisible();
  await account.getByLabel("Bairro").selectOption("Centro");
  await account.getByLabel("Rua").fill("Rua do Cadastro");
  await account.getByLabel("Número").fill("1");
  await account.getByLabel("Ponto de referência").fill("Portão azul");
  await accessible(customer);
  await account.getByRole("button", { name: "Salvar endereço" }).click();
  await expect(account).toHaveCount(0);
  await expect(customer.getByRole("button", { name: "Minha conta (Cliente)" })).toBeVisible();
  await customer.getByRole("button", { name: "Minha conta (Cliente)" }).click();
  await expect(account).toContainText("Rua do Cadastro, nº 1. Ref.: Portão azul, Centro");
  await account.getByRole("button", { name: "Sair da conta" }).click();
  await customer.getByRole("button", { name: "Entrar ou cadastrar", exact: true }).click();
  await account.getByRole("button", { name: "Já tenho cadastro" }).click();
  await account.getByLabel("Telefone com DDD").fill(phone);
  await account.getByLabel(/^Senha/).fill("errada-123");
  await account.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(account.getByRole("alert")).toContainText("não conferem");
  await account.getByLabel(/^Senha/).fill("segredo-123");
  await account.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(account).toHaveCount(0);
  await expect(customer.getByRole("button", { name: "Minha conta (Cliente)" })).toBeVisible();

  await customer.getByRole("button", { name: "Escolher Marmita do dia" }).click();
  await customer.getByLabel("Média").check();
  // Nada vem marcado: o cliente marca só o que quer tirar.
  await expect(customer.getByLabel("Sem cebola")).not.toBeChecked();
  await customer.getByLabel("Sem cebola").check();
  await customer.getByLabel("Alguma observação?").fill("sem pressa");
  await accessible(customer);
  await customer.getByRole("button", { name: /^Adicionar/ }).click();
  await expect(customer.locator("#carrinho")).toContainText("Sem Cebola. sem pressa");
  await customer.getByLabel("Bairro").selectOption("São Luiz");
  await customer.getByLabel("Rua").fill("Rua das Acácias");
  await customer.getByLabel("Número").fill("20");
  await customer.getByLabel("Ponto de referência").fill("Perto da escola");
  await expect(customer.getByLabel("Seu nome")).toHaveValue("Cliente Bairro");
  await accessible(customer);
  await customer.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(customer.getByRole("heading", { name: "Esperando a loja aprovar" })).toBeVisible();
  // O endereço do pedido fica guardado na conta.
  await customer.getByRole("link", { name: "Voltar ao cardápio" }).click();
  await expect(customer.getByRole("navigation", { name: "Seus pedidos" })).toContainText("Pedido nº");
  await customer.reload();
  await customer.getByRole("button", { name: "Minha conta (Cliente)" }).click();
  await expect(account).toContainText("Rua das Acácias, nº 20. Ref.: Perto da escola, São Luiz");
  await expect(account.getByText(/Marmita do dia \(Sem Cebola/)).toBeVisible();
  await accessible(customer);
  await account.getByRole("button", { name: "Fechar" }).click();

  // O aviso de pedido novo aparece em qualquer tela da loja.
  await page.context().grantPermissions(["notifications"]);
  await page.reload();
  await page.getByRole("button", { name: "Ligar avisos de pedido" }).click();
  await expect(page.getByRole("button", { name: "Avisos de pedido ligados" })).toHaveAttribute("aria-pressed", "true");
  const notice = page.getByRole("alert").filter({ hasText: /novo/i });
  await expect(notice).toBeVisible();
  await accessible(page);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.active?.scriptURL ?? ""))).toContain("/sw.js");
  await notice.getByRole("button", { name: "Silenciar" }).click();
  await expect(notice).toBeHidden();
  await page.getByRole("link", { name: "Ver pedidos" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Marmita do dia" }).filter({ hasText: "Média, Ovo frito" })).toBeVisible();
  await accessible(page);
  await expect(page.getByText("Rua das Acácias, nº 20. Ref.: Perto da escola, São Luiz")).toBeVisible();
  await expect(page.getByText("Sem Cebola. sem pressa")).toBeVisible();
  // Aceitar abre a impressão do cupom daquele pedido.
  await page.evaluate(() => { const w = window as unknown as { prints: number }; w.prints = 0; window.print = () => { w.prints += 1; }; });
  const prints = () => page.evaluate(() => (window as unknown as { prints: number }).prints);
  await page.getByRole("button", { name: /aceitar e imprimir/i }).first().click();
  await expect(page.locator(".comanda header").getByText("Aceito")).toBeVisible();
  await expect.poll(prints).toBe(1);
  const receipt = page.locator(".receipt");
  await expect(receipt).toContainText("Marmita do dia");
  await expect(receipt).toContainText("Não é documento fiscal");
  await page.getByRole("button", { name: "Imprimir cupom" }).click();
  await expect.poll(prints).toBe(2);
  // O cliente vê a aprovação sem fazer nada.
  // Os últimos pedidos ficam no topo da loja, com a situação.
  await customer.reload();
  const mine = customer.getByRole("navigation", { name: "Seus pedidos" });
  await expect(mine.locator(".active")).toContainText("Aprovado");
  await mine.locator("summary").click();
  await accessible(customer);
  await mine.locator(".active").getByRole("link").click();
  await expect(customer.getByRole("heading", { name: "A loja aprovou o seu pedido" })).toBeVisible();
  await expect(customer.locator('[aria-current="step"]')).toContainText("Aprovado");
  await accessible(customer);
  // Cancelar exige um motivo, que o cliente vê na hora.
  const accepted = page.getByRole("region", { name: "Pedido 2" });
  await accepted.getByText("Cancelar pedido").click();
  await accepted.getByLabel("Um item do pedido está em falta").check();
  await accessible(page);
  await accepted.getByRole("button", { name: "Confirmar: cancelar" }).click();
  await expect(page.getByRole("region", { name: "Pedido 2" })).toContainText("Motivo: Um item do pedido está em falta");
  await expect(customer.getByRole("heading", { name: "Pedido cancelado" })).toBeVisible({ timeout: 15_000 });
  await expect(customer.getByText("Um item do pedido está em falta")).toBeVisible();
  await accessible(customer);
  await customer.getByRole("link", { name: "Voltar ao cardápio" }).click();

  // Impressora USB direta, com um aparelho simulado no navegador.
  await page.getByRole("link", { name: "Configurar impressora" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Impressora" })).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { sent: number };
    w.sent = 0;
    const device = {
      productName: "Térmica de teste", configuration: { interfaces: [{ interfaceNumber: 0, alternate: { endpoints: [{ direction: "out", type: "bulk", endpointNumber: 1 }] } }] },
      open: async () => {}, selectConfiguration: async () => {}, claimInterface: async () => {},
      transferOut: async (_: number, data: Uint8Array) => { w.sent += data.length; },
    };
    Object.defineProperty(navigator, "usb", { configurable: true, value: { requestDevice: async () => device, getDevices: async () => [device] } });
  });
  await page.getByText("Imprimir sem abrir a janela (Windows)").click();
  await expect(page.getByText("--kiosk-printing")).toBeVisible();
  await accessible(page);
  await page.getByLabel("USB direto").check();
  await page.getByRole("button", { name: "Conectar impressora" }).click();
  await expect(page.getByRole("status")).toHaveText("Conectada: Térmica de teste");
  await page.getByRole("button", { name: "Imprimir teste" }).click();
  await expect(page.getByRole("status")).toContainText("Teste enviado");
  expect(await page.evaluate(() => (window as unknown as { sent: number }).sent)).toBeGreaterThan(200);
  await accessible(page);
  await page.getByLabel("Impressora do aparelho").check();
  await page.getByRole("link", { name: "Voltar aos pedidos" }).click();

  // Cadastro de clientes da loja.
  await page.getByRole("link", { name: "Ver clientes" }).click();
  await expect(page.getByRole("heading", { name: "Cliente Bairro" })).toBeVisible();
  await page.getByRole("heading", { name: "Cliente Bairro" }).click();
  await expect(page.getByText("Rua das Acácias, nº 20. Ref.: Perto da escola, São Luiz")).toBeVisible();
  await accessible(page);
  // Vendas e balanço do lojista.
  await page.getByRole("link", { name: "Vendas", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Vendas", level: 1 })).toBeVisible();
  await expect(page.getByText("Marmita do dia")).toBeVisible();
  await accessible(page);
  await page.getByRole("link", { name: "Balanço" }).click();
  await page.getByLabel("O que foi").fill("Embalagens");
  await page.getByLabel("Valor (R$)").fill("12,50");
  await page.getByRole("button", { name: "Lançar despesa" }).click();
  await expect(page.getByRole("button", { name: "Apagar Embalagens" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Resultado" })).toContainText("12,50");
  await accessible(page);
  await page.goto(panelUrl);

  await page.getByRole("button", { name: "Marcar como esgotado: Marmita do dia" }).click();
  await expect(page.getByRole("button", { name: "Voltar a vender: Marmita do dia" })).toBeVisible();
  await customer.reload();
  await expect(customer.getByRole("button", { name: "Escolher Marmita do dia" })).toBeDisabled();

  // Formulário vindo de outro site é recusado.
  const forged = await page.request.post(panelUrl, { form: { intent: "publicar" }, headers: { Origin: "https://outro.example" } });
  expect(forged.status()).toBeGreaterThanOrEqual(400);

  // Central do administrador: resumo, loja e acessos.
  await page.goto("/central");
  await expect(page.getByRole("heading", { name: "Resumo de hoje" })).toBeVisible();
  await accessible(page);
  await page.getByRole("link", { name: "Lojas", exact: true }).click();
  await page.locator("summary").first().click();
  await page.getByLabel("Paga até").first().fill("2030-01-31");
  await page.getByRole("button", { name: "Salvar data" }).first().click();
  await expect(page.getByText("31/01/2030")).toBeVisible();
  await accessible(page);
  await page.getByRole("link", { name: "Pessoas", exact: true }).click();
  await page.getByLabel("Autorizar um lojista novo").fill("novo-lojista@teste.local");
  await page.getByRole("button", { name: "Autorizar" }).click();
  await expect(page.getByText("novo-lojista@teste.local")).toBeVisible();
  await accessible(page);
  // Loja interessada pede o cadastro; o administrador aprova.
  const interested = `Loja Interessada ${Date.now()}`;
  await customer.goto("/cadastro");
  await customer.getByLabel("Nome da loja").fill(interested);
  await customer.getByLabel("Seu nome").fill("Maria");
  const interestedEmail = `interessada${Date.now()}@teste.local`;
  await customer.getByLabel("E-mail").fill(interestedEmail);
  await customer.getByLabel("Crie uma senha").fill("senha-da-loja-1");
  await customer.getByLabel("Repita a senha").fill("senha-da-loja-1");
  await customer.getByLabel("WhatsApp com DDD").fill("41 99999-0000");
  await customer.getByLabel("Cidade", { exact: true }).fill("Curitiba");
  await customer.getByRole("checkbox").check();
  await accessible(customer);
  await customer.getByRole("button", { name: "Enviar cadastro" }).click();
  await expect(customer.getByRole("heading", { name: "Cadastro enviado" })).toBeVisible();
  // Antes da aprovação, a senha certa não entra; depois, entra.
  const signIn = async () => {
    await customer.goto("/entrar");
    await customer.getByLabel("E-mail").fill(interestedEmail);
    await customer.getByLabel("Senha").fill("senha-da-loja-1");
    await customer.getByRole("button", { name: "Entrar", exact: true }).click();
  };
  await signIn();
  await expect(customer.getByRole("alert")).toContainText("aguarda aprovação");
  await page.getByRole("link", { name: "Cadastros", exact: true }).click();
  await expect(page.getByText(interested).first()).toBeVisible();
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Aprovar" }).click();
  await expect(page.getByRole("link", { name: "Avisar no WhatsApp" })).toBeVisible();
  await accessible(page);
  await signIn();
  await expect(customer).toHaveURL(/\/painel$/);
  await customer.getByRole("button", { name: "Sair" }).click();
  await expect(customer).toHaveURL(/\/entrar$/);
  // Quem não entrou não chega à Central.
  expect((await customer.request.get("/central")).url()).toContain("/entrar");

  await page.goto("/painel");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
});
