import { expect, test, type Page } from "@playwright/test";
import { dateToLocalInput } from "../../src/lib/datetime";
import { textbox } from "./helpers";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@copinha.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "admin-dev-123";
const NAV = { timeout: 15_000 };
const DAY = 24 * 60 * 60 * 1000;

function uid(): string {
  return Math.random().toString(36).slice(2, 8);
}

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("E-mail").fill(ADMIN_EMAIL);
  await page.getByLabel("Senha").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/admin$/, NAV);
}

/** PDF mínimo válido (assinatura %PDF-). */
const MINIMAL_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);

test.beforeEach(async ({ page }) => {
  await login(page);
});

test("cria evento → categorias e pesos → edital → publica → aparece no site → despublica e exclui", async ({ page }) => {
  test.setTimeout(90_000);
  const id = uid();
  const name = `Evento E2E ${id}`;
  const slug = `e2e-${id}`;
  const now = Date.now();

  // 1. Criar evento (rascunho)
  await page.goto("/admin/eventos/novo");
  await textbox(page, "Nome").fill(name);
  await expect(textbox(page, "Endereço da página")).toHaveValue(`evento-e2e-${id}`); // gerado do nome
  await textbox(page, "Endereço da página").fill(slug);
  await textbox(page, "Local").fill("Ginásio de Testes");
  await page.getByLabel("Data e hora do evento").fill(dateToLocalInput(new Date(now + 40 * DAY)));
  await page.getByLabel("Abertura").fill(dateToLocalInput(new Date(now - DAY)));
  await page.getByLabel("Fechamento").fill(dateToLocalInput(new Date(now + 30 * DAY)));
  await textbox(page, "Valor da inscrição (R$)").fill("90,00");
  await textbox(page, "Chave Pix").fill("pix-e2e@exemplo.com.br");
  await textbox(page, "Nome do recebedor").fill("COPINHA E2E");
  await textbox(page, "Cidade do recebedor").fill("SAO PAULO");
  await page.getByRole("button", { name: "Criar evento" }).click();

  await expect(page).toHaveURL(/\/admin\/eventos\/[^/]+\?criado=1/, NAV);
  await expect(page.getByText("Para publicar, falta:")).toBeVisible();
  await expect(page.getByText("Cadastre ao menos uma categoria de idade.")).toBeVisible();
  const eventUrl = page.url().split("?")[0] ?? "";

  // 2. Categoria de idade + geração de pesos
  await page.getByRole("link", { name: "Categorias e pesos" }).click();
  await expect(page).toHaveURL(/\/categorias$/, NAV);
  await page.getByRole("button", { name: "Nova categoria de idade" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Nome" }).fill("Mirim (6/7 anos)");
  await dialog.getByLabel("Idade mín.").fill("6");
  await dialog.getByLabel("Idade máx.").fill("7");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Categoria salva.")).toBeVisible();
  await expect(page.getByText("6 a 7 anos")).toBeVisible();

  for (const sex of ["Masculino", "Feminino"]) {
    const section = page.getByRole("region", { name: `Pesos ${sex}` });
    await section.getByRole("button", { name: "Gerar" }).click();
    await page.getByRole("dialog").getByLabel("Limites de peso (kg)").fill("21, 24, 27");
    await page.getByRole("dialog").getByRole("button", { name: "Gerar faixas" }).click();
    await expect(section.getByText("Até 21kg")).toBeVisible(NAV);
    await expect(section.getByText("Acima de 27kg")).toBeVisible();
  }

  // 3. Edital (PDF)
  await page.goto(eventUrl);
  await page.getByLabel("Arquivo do edital (PDF)").setInputFiles({
    name: "edital.pdf",
    mimeType: "application/pdf",
    buffer: MINIMAL_PDF,
  });
  await page.getByRole("button", { name: "Enviar edital" }).click();
  await expect(page.getByRole("link", { name: "Ver edital atual" })).toBeVisible(NAV);

  // Arquivo que não é PDF é recusado.
  await page.getByLabel("Trocar edital (PDF)").setInputFiles({
    name: "falso.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("isto não é um pdf"),
  });
  await page.getByRole("button", { name: "Enviar edital" }).click();
  await expect(page.getByText("O arquivo não é um PDF válido.")).toBeVisible(NAV);

  // 4. Publicar
  await expect(page.getByText("Para publicar, falta:")).toHaveCount(0);
  await page.getByRole("button", { name: "Publicar" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Publicar" }).click();
  await expect(page.getByText("Evento publicado e inscrições abertas.")).toBeVisible(NAV);

  // 5. Aparece na lista pública com edital e valor
  await page.goto("/inscricao");
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toBeVisible();
  await expect(card.getByText(/R\$\s*90,00/)).toBeVisible();
  await expect(card.getByRole("link", { name: "Edital" })).toBeVisible();

  // 6. Despublicar e excluir (sem inscritos)
  await page.goto(eventUrl);
  await page.getByRole("button", { name: "Despublicar" }).click();
  await expect(page.getByRole("button", { name: "Excluir rascunho" })).toBeVisible(NAV);
  await page.getByRole("button", { name: "Excluir rascunho" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page).toHaveURL(/\/admin\/eventos$/, NAV);
  // getByRole ignora a rota anterior mantida oculta pelo <Activity>.
  await expect(page.getByRole("link", { name })).toHaveCount(0);
});

test("evento com inscritos não pode ser despublicado nem excluído", async ({ page }) => {
  await page.goto("/admin/eventos");
  await page.getByRole("link", { name: "Copinha Alan Martins 2027" }).filter({ visible: true }).first().click();
  await expect(page.getByRole("button", { name: "Desabilitar inscrições" })).toBeVisible(NAV);
  await expect(page.getByRole("button", { name: "Despublicar" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Excluir rascunho" })).toHaveCount(0);
  // Endereço público travado após publicação.
  await expect(textbox(page, "Endereço da página")).toBeDisabled();
});

test("faixas: cria uma nova faixa e desativa", async ({ page }) => {
  const name = `E2E Faixa ${uid()}`;
  await page.goto("/admin/categorias");
  await page.getByRole("button", { name: "Nova faixa" }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Nome" }).fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Faixa salva.")).toBeVisible(NAV);

  const row = page.getByRole("listitem").filter({ hasText: name });
  await row.getByRole("button", { name: "Editar" }).click();
  await page.getByRole("dialog").getByRole("switch").click();
  await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
  await expect(row.getByText("inativa")).toBeVisible(NAV);
});

test("atletas: busca e edição completa pelo admin", async ({ page }) => {
  await page.goto("/admin/atletas");
  // Busca pelo primeiro nome do primeiro atleta listado (independe dos dados sorteados no seed).
  const firstName = (await page.getByRole("main").locator("tbody a, ul a").filter({ visible: true }).first().textContent())?.split(" ")[0] ?? "";
  await page.getByRole("searchbox", { name: "Buscar atleta" }).fill(firstName);
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(new RegExp(`q=${encodeURIComponent(firstName)}`), NAV);
  await page.getByRole("link", { name: new RegExp(firstName) }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/atletas\/[^/]+$/, NAV);

  // CPF é editável pelo admin.
  await expect(textbox(page, "CPF")).toBeEnabled();
  await textbox(page, "Cidade").fill(`Cidade E2E ${uid()}`);
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Atleta atualizado.")).toBeVisible(NAV);
});

test("usuários: cria administrador e desativa; não pode desativar a si mesmo", async ({ page }) => {
  const id = uid();
  await page.goto("/admin/usuarios");
  const self = page.getByRole("listitem").filter({ hasText: ADMIN_EMAIL });
  await expect(self.getByRole("button", { name: "Desativar" })).toHaveCount(0);

  await page.getByRole("button", { name: "Novo administrador" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Nome" }).fill(`Admin E2E ${id}`);
  await dialog.getByRole("textbox", { name: "E-mail" }).fill(`e2e-${id}@exemplo.com.br`);
  await dialog.getByLabel("Senha inicial").fill("senha-forte-e2e");
  await dialog.getByRole("button", { name: "Criar administrador" }).click();
  await expect(page.getByText("Administrador criado.")).toBeVisible(NAV);

  const row = page.getByRole("listitem").filter({ hasText: `e2e-${id}@exemplo.com.br` });
  await row.getByRole("button", { name: "Desativar" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Desativar" }).click();
  await expect(row.getByText("inativo")).toBeVisible(NAV);
});
