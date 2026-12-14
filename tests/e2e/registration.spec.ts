import { expect, test } from "@playwright/test";
import { acceptTerms, fillAthleteRegistration, fillGuardian, isoYearsAgo, pickOption, textbox, uniqueCpf } from "./helpers";

const EVENT_SLUG = "copinha-alan-martins-2027";
const EVENT_NAME = "Copinha Alan Martins 2027";

test("lista de eventos abertos mostra o evento com valor e link de inscrição", async ({ page }) => {
  await page.goto("/inscricao");
  // Outros testes podem publicar eventos temporários em paralelo: mira o card da Copinha.
  const card = page.getByRole("listitem").filter({ hasText: EVENT_NAME });
  await expect(card).toBeVisible();
  await expect(card.getByText(/R\$\s*80,00/)).toBeVisible();
  await card.getByRole("link", { name: "Inscrever-se" }).click();
  await expect(page).toHaveURL(new RegExp(`/inscricao/${EVENT_SLUG}$`), { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Continuar" })).toBeVisible();
});

test("sem cadastro → cadastra → volta à inscrição → altera dados → revisa → confirma", async ({ page }) => {
  const cpf = uniqueCpf();
  const birthDate = isoYearsAgo(8); // 9 anos no ano do evento → Infantil (8/9 anos)

  await page.goto(`/inscricao/${EVENT_SLUG}`);
  await page.getByRole("link", { name: "Cadastre-se" }).click();
  await expect(page).toHaveURL(/\/cadastro\?next=/);
  await expect(page.getByText("você volta automaticamente para a inscrição")).toBeVisible();

  await fillAthleteRegistration(page, { cpf, birthDate, name: "Lucas Teste Inscrição" });
  await fillGuardian(page);
  await acceptTerms(page);
  await page.getByRole("button", { name: "Cadastrar e continuar inscrição" }).click();

  // De volta ao evento, já identificado e com os dados do cadastro preenchidos.
  await expect(page).toHaveURL(new RegExp(`/inscricao/${EVENT_SLUG}$`));
  await expect(textbox(page, "Nome completo")).toHaveValue("Lucas Teste Inscrição");
  await expect(page.getByText("Infantil (8/9 anos)")).toBeVisible();

  // Todos os dados podem ser alterados na inscrição.
  await textbox(page, "Academia / equipe").fill("Equipe Alterada na Inscrição");
  await pickOption(page, "Peso", "Até 24kg");
  await page.getByRole("checkbox", { name: /absoluto/ }).click();
  await expect(page.getByText(/R\$\s*120,00/)).toBeVisible();

  await page.getByRole("button", { name: "Revisar inscrição" }).click();
  await expect(page.getByRole("heading", { name: "Revise sua inscrição" })).toBeVisible();
  await expect(page.getByText("Equipe Alterada na Inscrição")).toBeVisible();
  await expect(page.getByText("Até 24kg")).toBeVisible();

  await page.getByRole("button", { name: "Confirmar inscrição" }).click();
  await expect(page).toHaveURL(new RegExp(`/inscricao/${EVENT_SLUG}/confirmacao$`), { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Inscrição realizada!" })).toBeVisible();
  await expect(page.getByText(/Inscrição nº \d+/)).toBeVisible();
  await expect(page.getByText("Pendente", { exact: true })).toBeVisible();
  // A tela de revisão (com o mesmo total) pode continuar montada e oculta pelo <Activity>.
  await expect(page.getByText(/R\$\s*120,00/).filter({ visible: true }).first()).toBeVisible();

  // Não permite segunda inscrição no mesmo evento.
  await page.goto(`/inscricao/${EVENT_SLUG}`);
  await expect(page.getByText("Você já está inscrito neste evento")).toBeVisible();

  // O cadastro foi atualizado com a equipe e o peso escolhidos na inscrição.
  await page.goto("/meus-dados");
  await expect(textbox(page, "Academia / equipe")).toHaveValue("Equipe Alterada na Inscrição");
  await expect(page.getByRole("combobox", { name: "Peso", exact: true })).toContainText("Até 24kg");
  await expect(page.getByText(EVENT_NAME).first()).toBeVisible();
});

test("faixa de peso só mostra opções do sexo e da categoria do atleta", async ({ page }) => {
  const cpf = uniqueCpf();
  await page.goto(`/cadastro?next=/inscricao/${EVENT_SLUG}`);
  await fillAthleteRegistration(page, { cpf, birthDate: isoYearsAgo(25), name: "Bruno Teste Adulto" });
  await acceptTerms(page);
  await page.getByRole("button", { name: "Cadastrar e continuar inscrição" }).click();
  await expect(page.getByText("Adulto (18/29 anos)")).toBeVisible();

  await page.getByRole("combobox", { name: "Peso", exact: true }).click();
  await expect(page.getByRole("option", { name: "Até 57,5kg" })).toBeVisible(); // masculino adulto
  await expect(page.getByRole("option", { name: "Até 48,5kg" })).toHaveCount(0); // feminino adulto
  await expect(page.getByRole("option", { name: "Até 24kg" })).toHaveCount(0); // infantil
  await page.keyboard.press("Escape");

  // Trocar o sexo recalcula as opções.
  await page.getByRole("radio", { name: "Feminino" }).click();
  await page.getByRole("combobox", { name: "Peso", exact: true }).click();
  await expect(page.getByRole("option", { name: "Até 48,5kg" })).toBeVisible();
});
