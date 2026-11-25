import { expect, test } from "@playwright/test";
import { formatCpf } from "../../src/lib/cpf";
import { acceptTerms, fillAthleteRegistration, fillGuardian, isoYearsAgo, pickOption, textbox, uniqueCpf } from "./helpers";

test("cadastro de adulto → meus dados → edição de todos os dados → sair", async ({ page }) => {
  const cpf = uniqueCpf();
  await page.goto("/cadastro");
  await fillAthleteRegistration(page, { cpf, birthDate: isoYearsAgo(25), name: "Carlos Teste Adulto" });

  // Responsável legal não aparece para adultos.
  await expect(textbox(page, "Nome do responsável")).toHaveCount(0);

  await acceptTerms(page);
  await page.getByRole("button", { name: "Concluir cadastro" }).click();

  await expect(page).toHaveURL(/\/meus-dados/);
  await expect(page.getByText("Cadastro concluído!")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Olá, Carlos" })).toBeVisible();
  // CPF nunca aparece completo e não é editável.
  await expect(page.getByText(formatCpf(cpf))).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "CPF" })).toBeDisabled();
  await expect(page.getByText("Será definido na sua primeira inscrição")).toBeVisible();

  await textbox(page, "Nome completo").fill("Carlos Editado Adulto");
  await textbox(page, "Cidade").fill("Campinas");
  await pickOption(page, "Estado", "RJ — Rio de Janeiro");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Dados atualizados.")).toBeVisible();

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.getByRole("button", { name: "Continuar" })).toBeVisible();

  // Identifica de novo: alterações persistidas.
  await textbox(page, "CPF").fill(cpf);
  await textbox(page, "Data de nascimento").fill(isoYearsAgo(25));
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(textbox(page, "Nome completo")).toHaveValue("Carlos Editado Adulto");
  await expect(textbox(page, "Cidade")).toHaveValue("Campinas");
});

test("menor de idade exige responsável legal; CPF duplicado sugere acesso", async ({ page }) => {
  const cpf = uniqueCpf();
  await page.goto("/cadastro");
  await fillAthleteRegistration(page, { cpf, birthDate: isoYearsAgo(8), name: "Pedro Teste Mirim" });
  await acceptTerms(page);
  await page.getByRole("button", { name: "Concluir cadastro" }).click();
  await expect(page.getByText("Informe o nome completo do responsável legal.")).toBeVisible();
  await expect(page.getByText("CPF do responsável inválido.")).toBeVisible();

  await fillGuardian(page);
  await page.getByRole("button", { name: "Concluir cadastro" }).click();
  await expect(page).toHaveURL(/\/meus-dados/);

  // Mesmo CPF de novo → bloqueado com sugestão de acesso.
  await page.getByRole("button", { name: "Sair" }).click();
  await page.goto("/cadastro");
  await fillAthleteRegistration(page, { cpf, birthDate: isoYearsAgo(8), name: "Pedro Teste Mirim" });
  await fillGuardian(page);
  await acceptTerms(page);
  await page.getByRole("button", { name: "Concluir cadastro" }).click();
  await expect(page.getByText("Este CPF já possui cadastro").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Acesse aqui" })).toBeVisible();
});

test("faixas adultas não aparecem para crianças", async ({ page }) => {
  await page.goto("/cadastro");
  await textbox(page, "Data de nascimento").fill(isoYearsAgo(8));
  await page.getByRole("combobox", { name: "Faixa", exact: true }).click();
  await expect(page.getByRole("option", { name: "Cinza", exact: true })).toBeVisible();
  await expect(page.getByRole("option", { name: "Azul" })).toHaveCount(0);
});

test("identificação com dados que não conferem mostra mensagem genérica", async ({ page }) => {
  await page.goto("/meus-dados");
  await textbox(page, "CPF").fill(uniqueCpf());
  await textbox(page, "Data de nascimento").fill("2000-01-01");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Não foi possível identificar o atleta.", { exact: false })).toBeVisible();
});
