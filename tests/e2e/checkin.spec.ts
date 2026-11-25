import { expect, test } from "@playwright/test";

const EVENT_SLUG = "copinha-alan-martins-2027";
const EVENT_NAME = "Copinha Alan Martins 2027";
const NAV_TIMEOUT = { timeout: 15_000 };

test("checagem: escolhe evento → pergunta a lista (4 opções) antes de mostrar atletas", async ({ page }) => {
  await page.goto("/checagem");
  await page.getByRole("link", { name: new RegExp(EVENT_NAME) }).click();
  await expect(page).toHaveURL(new RegExp(`/checagem/${EVENT_SLUG}$`), NAV_TIMEOUT);

  // Nenhum atleta antes da escolha.
  await expect(page.getByRole("heading", { name: "Qual checagem você quer ver?" })).toBeVisible();
  for (const label of ["Masculino", "Feminino", "Absoluto Masculino", "Absoluto Feminino"]) {
    await expect(page.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText("CONFIRMADO")).toHaveCount(0);

  await page.getByRole("link", { name: "Masculino", exact: true }).click();
  await expect(page).toHaveURL(/lista=masculino/, NAV_TIMEOUT);
  await expect(page.getByText(/atletas em/)).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 }).first()).toContainText(/Faixa/i);
});

test("checagem: mostra pagos (CONFIRMADO) e pendentes (sem marcação), sem dados sensíveis", async ({ page }) => {
  await page.goto(`/checagem/${EVENT_SLUG}?lista=masculino`);
  await expect(page.getByText("CONFIRMADO", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText(/pendente/i)).toHaveCount(1); // apenas a legenda

  const html = await page.content();
  expect(html).not.toContain("@exemplo.com.br");
  expect(html).not.toMatch(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/);
});

test("checagem: busca sem acento reflete na URL e filtra a lista", async ({ page }) => {
  await page.goto(`/checagem/${EVENT_SLUG}?lista=masculino`);
  const total = await page.locator("strong").first().textContent();

  // Seed usa sobrenomes como "Araújo": buscar "araujo" (sem acento) deve encontrar.
  await page.getByRole("searchbox", { name: "Buscar atleta" }).fill("araujo");
  await expect(page).toHaveURL(/q=araujo/, NAV_TIMEOUT);
  const filtered = await page.locator("strong").first().textContent();
  expect(Number(filtered)).toBeLessThan(Number(total));

  const names = await page.locator("tbody td:nth-child(2), ol li p.font-medium").allTextContents();
  for (const name of names.filter(Boolean)) {
    expect(name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()).toContain("araujo");
  }

  // Link compartilhável: abrir a URL direto mantém o filtro.
  await page.goto(page.url());
  await expect(page.getByRole("searchbox", { name: "Buscar atleta" })).toHaveValue("araujo");
});

test("checagem: abas alternam entre as 4 listas; absoluto agrupa sem peso", async ({ page }) => {
  await page.goto(`/checagem/${EVENT_SLUG}?lista=masculino`);
  const tabs = page.getByRole("navigation", { name: "Lista" });

  await tabs.getByRole("link", { name: "Feminino", exact: true }).click();
  await expect(page).toHaveURL(/lista=feminino/, NAV_TIMEOUT);

  for (const [label, param] of [
    ["Absoluto Masculino", "absoluto-masculino"],
    ["Absoluto Feminino", "absoluto-feminino"],
  ] as const) {
    await tabs.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`lista=${param}`), NAV_TIMEOUT);
    await expect(page.getByRole("combobox", { name: "Peso" })).toHaveCount(0);
    const headings = page.getByRole("heading", { level: 3 });
    const count = await headings.count();
    for (let i = 0; i < count; i++) {
      await expect(headings.nth(i)).toContainText(/Absoluto/i);
    }
  }
});
