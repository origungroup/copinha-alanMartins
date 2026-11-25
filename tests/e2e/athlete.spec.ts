import { expect, test, type Page } from "@playwright/test";
import { buildCpf, formatCpf } from "../../src/lib/cpf";

/** CPF válido e único por execução (evita conflito entre testes/projetos). */
function uniqueCpf(): string {
  const base = String(Math.floor(100_000_000 + Math.random() * 899_999_999));
  return buildCpf(base);
}

function isoYearsAgo(years: number): string {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  date.setUTCMonth(0, 15);
  return date.toISOString().slice(0, 10);
}

async function pickOption(page: Page, label: string, option: string | RegExp) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function fillRegistration(page: Page, opts: { cpf: string; birthDate: string; name: string }) {
  await page.goto("/cadastro");
  await page.getByRole("textbox", { name: "CPF", exact: true }).fill(opts.cpf);
  await page.getByRole("textbox", { name: "Data de nascimento", exact: true }).fill(opts.birthDate);
  await page.getByRole("textbox", { name: "Nome completo", exact: true }).fill(opts.name);
  await page.getByRole("radio", { name: "Masculino" }).click();
  await page.getByRole("textbox", { name: "E-mail", exact: true }).fill("teste.e2e@exemplo.com.br");
  await page.getByRole("textbox", { name: "Telefone (com DDD)", exact: true }).fill("11987654321");
  await page.getByRole("textbox", { name: "Cidade", exact: true }).fill("São Paulo");
  await pickOption(page, "Estado", "SP — São Paulo");
  await page.getByRole("textbox", { name: "Academia / equipe", exact: true }).fill("Equipe Teste");
  await pickOption(page, "Faixa", "Branca");
}

test("cadastro de adulto → meus dados → edição → sair", async ({ page }) => {
  const cpf = uniqueCpf();
  await fillRegistration(page, { cpf, birthDate: isoYearsAgo(25), name: "Carlos Teste Adulto" });

  // Responsável legal não aparece para adultos.
  await expect(page.getByRole("textbox", { name: "Nome do responsável", exact: true })).toHaveCount(0);

  await page.getByRole("checkbox", { name: /Li e aceito/ }).click();
  await page.getByRole("button", { name: "Concluir cadastro" }).click();

  await expect(page).toHaveURL(/\/meus-dados/);
  await expect(page.getByText("Cadastro concluído!")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Olá, Carlos" })).toBeVisible();
  // CPF nunca aparece completo.
  await expect(page.getByText(formatCpf(cpf))).toHaveCount(0);
  await expect(page.getByText("Será definido na sua primeira inscrição")).toBeVisible();

  await page.getByRole("textbox", { name: "Nome completo", exact: true }).fill("Carlos Editado Adulto");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Dados atualizados.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Olá, Carlos" })).toBeVisible();

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.getByRole("button", { name: "Continuar" })).toBeVisible();

  // Identifica de novo com os dados corretos.
  await page.getByRole("textbox", { name: "CPF", exact: true }).fill(cpf);
  await page.getByRole("textbox", { name: "Data de nascimento", exact: true }).fill(isoYearsAgo(25));
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("textbox", { name: "Nome completo", exact: true })).toHaveValue("Carlos Editado Adulto");
});

test("menor de idade exige responsável legal; CPF duplicado sugere acesso", async ({ page }) => {
  const cpf = uniqueCpf();
  await fillRegistration(page, { cpf, birthDate: isoYearsAgo(8), name: "Pedro Teste Mirim" });
  await page.getByRole("checkbox", { name: /Li e aceito/ }).click();
  await page.getByRole("button", { name: "Concluir cadastro" }).click();
  await expect(page.getByText("Informe o nome completo do responsável legal.")).toBeVisible();
  await expect(page.getByText("CPF do responsável inválido.")).toBeVisible();

  await page.getByRole("textbox", { name: "Nome do responsável", exact: true }).fill("Maria Teste Responsável");
  await page.getByRole("textbox", { name: "CPF do responsável", exact: true }).fill(uniqueCpf());
  await page.getByRole("button", { name: "Concluir cadastro" }).click();
  await expect(page).toHaveURL(/\/meus-dados/);

  // Mesmo CPF de novo → bloqueado com sugestão de acesso.
  await page.getByRole("button", { name: "Sair" }).click();
  await fillRegistration(page, { cpf, birthDate: isoYearsAgo(8), name: "Pedro Teste Mirim" });
  await page.getByRole("textbox", { name: "Nome do responsável", exact: true }).fill("Maria Teste Responsável");
  await page.getByRole("textbox", { name: "CPF do responsável", exact: true }).fill(uniqueCpf());
  await page.getByRole("checkbox", { name: /Li e aceito/ }).click();
  await page.getByRole("button", { name: "Concluir cadastro" }).click();
  await expect(page.getByText("Este CPF já possui cadastro").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Acesse aqui" })).toBeVisible();
});

test("faixas adultas não aparecem para crianças", async ({ page }) => {
  await page.goto("/cadastro");
  await page.getByRole("textbox", { name: "Data de nascimento", exact: true }).fill(isoYearsAgo(8));
  await page.getByRole("combobox", { name: "Faixa", exact: true }).click();
  await expect(page.getByRole("option", { name: "Cinza", exact: true })).toBeVisible();
  await expect(page.getByRole("option", { name: "Azul" })).toHaveCount(0);
});

test("identificação com dados que não conferem mostra mensagem genérica", async ({ page }) => {
  await page.goto("/meus-dados");
  await page.getByRole("textbox", { name: "CPF", exact: true }).fill(uniqueCpf());
  await page.getByRole("textbox", { name: "Data de nascimento", exact: true }).fill("2000-01-01");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Não foi possível identificar o atleta.", { exact: false })).toBeVisible();
});
